import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { RefreshCcw, Trash2 } from 'lucide-react'
import { db } from '../data/db'
import './Modules.css'

export default function Kosz() {
  const trash = useLiveQuery(() => db.trash.toArray())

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
    if (record.source === 'books') await db.books.add(cleanRecord)
    else if (record.source === 'flashcards') await db.flashcards.add(cleanRecord)
    else if (record.source === 'events') await db.events.add(cleanRecord)
    else if (record.source === 'quotes') await db.quotes.add(cleanRecord)
    else await db.notes.add(cleanRecord)
    await db.trash.delete(recordId)
  }

  const removeNow = async (recordId: string) => {
    if (!window.confirm('Usunąć ten element trwale?')) return
    await db.trash.delete(recordId)
  }

  return (
    <div className="basic-module">
      <section className="trash-list">
        {(trash ?? []).map((record) => (
          <article className="trash-card shared-tile" key={record.id}>
            <div>
              <strong>{record.title}</strong>
              <span>
                Usuń: {record.deletedAt ? new Intl.DateTimeFormat('pl-PL').format(new Date(record.deletedAt)) : '—'}
              </span>
            </div>
            <div className="trash-actions">
              <button type="button" onClick={() => void restore(record.id)} title="Przywróć">
                <RefreshCcw />
              </button>
              <button type="button" onClick={() => void removeNow(record.id)} title="Usuń trwale">
                <Trash2 />
              </button>
            </div>
          </article>
        ))}
        {(trash?.length ?? 0) === 0 && <p className="empty-state">Kosz jest pusty.</p>}
      </section>
    </div>
  )
}
