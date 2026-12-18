import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, RefreshCcw, Trash2 } from 'lucide-react'
import { db, type GenericRecord } from '../data/db'
import './Modules.css'

export interface TrashHeaderAction {
  label: string
  onClick: () => void
}

interface KoszProps {
  onHeaderActionChange: (action: TrashHeaderAction | null) => void
}

export default function Kosz({ onHeaderActionChange }: KoszProps) {
  const trash = useLiveQuery(() => db.trash.toArray())
  const [openedGroupId, setOpenedGroupId] = useState<string | null>(null)
  const [emptyDialogOpen, setEmptyDialogOpen] = useState(false)
  const [emptyBusy, setEmptyBusy] = useState(false)
  const [emptyError, setEmptyError] = useState('')

  const openEmptyDialog = useCallback(() => {
    setEmptyError('')
    setEmptyDialogOpen(true)
  }, [])

  useEffect(() => {
    onHeaderActionChange({ label: 'Opróżnij kosz', onClick: openEmptyDialog })
    return () => onHeaderActionChange(null)
  }, [onHeaderActionChange, openEmptyDialog])

  const groupedFlashcards = new Map<string, { name: string; records: GenericRecord[] }>()
  for (const record of trash ?? []) {
    if (!record.deletedGroupId || !record.deletedGroupName) continue
    const group = groupedFlashcards.get(record.deletedGroupId) ?? {
      name: record.deletedGroupName,
      records: [],
    }
    group.records.push(record)
    groupedFlashcards.set(record.deletedGroupId, group)
  }
  const openedGroup = openedGroupId ? groupedFlashcards.get(openedGroupId) : undefined
  const visibleRecords = openedGroup
    ? openedGroup.records
    : (trash ?? []).filter((record) => !record.deletedGroupId || !record.deletedGroupName)

  useEffect(() => {
    const removeExpired = async () => {
      const records = await db.trash.toArray()
      const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000
      await Promise.all(
        records
          .filter((record) => record.deletedAt && new Date(record.deletedAt).getTime() < cutoff)
          .map((record) => db.trash.delete(record.id)),
      )
    }
    void removeExpired()
  }, [])

  const restore = async (recordId: string) => {
    const record = await db.trash.get(recordId)
    if (!record) return
    const cleanRecord = { ...record }
    delete cleanRecord.deletedAt
    delete cleanRecord.source
    delete cleanRecord.deletedGroupId
    delete cleanRecord.deletedGroupName
    if (record.source === 'books') await db.books.add(cleanRecord)
    else if (record.source === 'flashcards') {
      const cardData = record.data as Record<string, unknown>
      await db.flashcards.add({
        ...cleanRecord,
        data: record.deletedGroupId ? { ...cardData, groupId: 'none' } : record.data,
      })
    }
    else if (record.source === 'events') await db.events.add(cleanRecord)
    else if (record.source === 'quotes') await db.quotes.add(cleanRecord)
    else await db.notes.add(cleanRecord)
    await db.trash.delete(recordId)
  }

  const removeNow = async (recordId: string) => {
    if (!window.confirm('Usunąć ten element trwale?')) return
    await db.trash.delete(recordId)
  }

  const emptyTrash = async () => {
    if (emptyBusy) return
    setEmptyError('')
    setEmptyBusy(true)
    try {
      await db.trash.clear()
      setOpenedGroupId(null)
      setEmptyDialogOpen(false)
    } catch (error) {
      console.error('Nie udało się opróżnić kosza:', error)
      setEmptyError('Nie udało się opróżnić kosza. Spróbuj ponownie.')
    } finally {
      setEmptyBusy(false)
    }
  }

  const renderTrashRecord = (record: GenericRecord) => (
    <article className="trash-card shared-tile" key={record.id}>
      <div className="trash-card-title">
        <strong>{record.title}</strong>
      </div>
      <div className="trash-actions">
        <button type="button" onClick={() => void restore(record.id)} title="Przywróć">
          <RefreshCcw />
        </button>
        <button type="button" onClick={() => void removeNow(record.id)} title="Usuń trwale">
          <Trash2 />
        </button>
      </div>
      <span className="trash-deleted-date">
        Usunięto: {record.deletedAt ? new Intl.DateTimeFormat('pl-PL').format(new Date(record.deletedAt)) : '—'}
      </span>
    </article>
  )

  return (
    <div className="basic-module">
      <section className="trash-list">
        {openedGroup && (
          <>
            <button className="trash-group-back" type="button" onClick={() => setOpenedGroupId(null)}>
              <ChevronLeft aria-hidden="true" /> Kosz
            </button>
            <h2 className="trash-group-title">{openedGroup.name}</h2>
          </>
        )}
        {!openedGroup && Array.from(groupedFlashcards, ([id, group]) => (
          <button
            className="trash-group-entry"
            type="button"
            key={id}
            onClick={() => setOpenedGroupId(id)}
          >
            <strong>{group.name}</strong>
            <small>{group.records.length} fiszek</small>
          </button>
        ))}
        {visibleRecords.map(renderTrashRecord)}
        {(trash?.length ?? 0) === 0 && <p className="empty-state">Kosz jest pusty.</p>}
      </section>
      {emptyDialogOpen && (
        <div className="delete-confirmation-overlay">
          <section
            className="delete-confirmation-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="empty-trash-title"
          >
            <h2 id="empty-trash-title">Opróżnić kosz?</h2>
            {emptyError && <p className="empty-state" role="alert">{emptyError}</p>}
            <div className="delete-confirmation-actions">
              <button type="button" onClick={() => setEmptyDialogOpen(false)} disabled={emptyBusy}>
                Cofnij
              </button>
              <button type="button" onClick={() => void emptyTrash()} disabled={emptyBusy}>
                {emptyBusy ? 'Opróżnianie…' : 'Opróżnij'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
