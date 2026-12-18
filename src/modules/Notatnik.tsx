import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { FolderPlus, Plus, Save, Trash2, X } from 'lucide-react'
import { db, type FolderRecord, type GenericRecord } from '../data/db'
import Tile from '../components/Tile'
import './Notatnik.css'

interface NoteData {
  folderId: string
  content: string
  tags: string[]
  versions: Array<{ id: string; name?: string; content: string; savedAt: string }>
}

function noteData(record: GenericRecord): NoteData {
  return record.data as NoteData
}

export default function Notatnik() {
  const folders = useLiveQuery(() =>
    db.folders.where('type').equals('notebook').sortBy('sortOrder'),
  )
  const notes = useLiveQuery(() => db.notes.toArray())
  const [activeFolderId, setActiveFolderId] = useState<string>('all')
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null)
  const [folderName, setFolderName] = useState('')
  const [tagFilter, setTagFilter] = useState('')

  const selectedNote = notes?.find((note) => note.id === selectedNoteId) ?? null
  const visibleNotes =
    notes?.filter((note) => {
      const data = noteData(note)
      if (activeFolderId !== 'all' && activeFolderId !== 'none' && data.folderId !== activeFolderId) {
        return false
      }
      if (activeFolderId === 'none' && data.folderId !== 'none') return false
      if (tagFilter && !data.tags.some((tag) => tag.toLowerCase().includes(tagFilter.toLowerCase()))) {
        return false
      }
      return true
    }) ?? []

  useEffect(() => {
    if (!selectedNote) return
    const timer = window.setTimeout(() => {
      void db.notes.update(selectedNote.id, {
        title: selectedNote.title,
        data: selectedNote.data,
        updatedAt: new Date().toISOString(),
      })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [selectedNote])

  const addFolder = async () => {
    const name = folderName.trim()
    if (!name) return
    const now = new Date().toISOString()
    await db.folders.add({
      id: crypto.randomUUID(),
      name,
      type: 'notebook',
      sortOrder: folders?.length ?? 0,
      createdAt: now,
      updatedAt: now,
    })
    setFolderName('')
  }

  const addNote = async () => {
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    await db.notes.add({
      id,
      title: 'Nowa notatka',
      data: {
        folderId: activeFolderId === 'all' || activeFolderId === 'none' ? 'none' : activeFolderId,
        content: '',
        tags: [],
        versions: [],
      } satisfies NoteData,
      createdAt: now,
      updatedAt: now,
    })
    setSelectedNoteId(id)
  }

  const updateSelected = (changes: Partial<NoteData>, title?: string) => {
    if (!selectedNote) return
    const data = { ...noteData(selectedNote), ...changes }
    void db.notes.update(selectedNote.id, {
      title: title ?? selectedNote.title,
      data,
      updatedAt: new Date().toISOString(),
    })
  }

  const saveVersion = async () => {
    if (!selectedNote) return
    const data = noteData(selectedNote)
    const version = {
      id: crypto.randomUUID(),
      content: data.content,
      savedAt: new Date().toISOString(),
    }
    await db.notes.update(selectedNote.id, {
      data: { ...data, versions: [...data.versions, version] },
      updatedAt: new Date().toISOString(),
    })
  }

  const deleteNote = async (note: GenericRecord) => {
    await db.trash.add({ ...note, source: 'notes', deletedAt: new Date().toISOString() })
    await db.notes.delete(note.id)
    if (selectedNoteId === note.id) setSelectedNoteId(null)
  }

  const deleteFolder = async (folder: FolderRecord) => {
    if (!window.confirm('Usunąć folder i przenieść jego notatki do „Bez folderu”?')) return
    await db.notes
      .filter((note) => noteData(note).folderId === folder.id)
      .modify((note) => {
        const data = noteData(note)
        note.data = { ...data, folderId: 'none' }
      })
    await db.folders.delete(folder.id)
  }

  return (
    <div className="notebook">
      <aside className="folder-column">
        <button className="folder-button" type="button" onClick={() => setActiveFolderId('all')}>
          Wszystkie
        </button>
        <button className="folder-button" type="button" onClick={() => setActiveFolderId('none')}>
          Bez folderu
        </button>
        {(folders ?? []).map((folder) => (
          <div className="folder-row" key={folder.id}>
            <button
              className={`folder-button ${activeFolderId === folder.id ? 'is-active' : ''}`}
              type="button"
              onClick={() => setActiveFolderId(folder.id)}
            >
              {folder.name}
            </button>
            <button
              className="mini-icon-button"
              type="button"
              onClick={() => void deleteFolder(folder)}
              aria-label={`Usuń folder ${folder.name}`}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        <div className="add-folder">
          <input
            value={folderName}
            onChange={(event) => setFolderName(event.target.value)}
            placeholder="Nazwa folderu"
          />
          <button type="button" onClick={() => void addFolder()} aria-label="Dodaj folder">
            <FolderPlus />
          </button>
        </div>
      </aside>

      <section className="notes-column">
        <div className="notes-toolbar">
          <input
            value={tagFilter}
            onChange={(event) => setTagFilter(event.target.value)}
            placeholder="Filtruj po tagach"
          />
          <button type="button" onClick={() => void addNote()}>
            <Plus /> Nowa
          </button>
        </div>
        <div className="note-grid">
          {visibleNotes.map((note) => {
            const data = noteData(note)
            return (
              <Tile
                className="note-card"
                active={selectedNoteId === note.id}
                key={note.id}
                onClick={() => setSelectedNoteId(note.id)}
                title={note.title}
                meta={`${new Intl.DateTimeFormat('pl-PL').format(new Date(note.createdAt))} · ${data.content.split('\n').filter(Boolean)[0] ?? 'Pusta notatka'}`}
              >
                {data.tags.length > 0 && <small>{data.tags.join(' · ')}</small>}
              </Tile>
            )
          })}
        </div>
      </section>

      {selectedNote && (
        <section className="note-editor">
          <div className="editor-toolbar">
            <button type="button" onClick={() => setSelectedNoteId(null)} title="Zamknij notatkę">
              <X />
            </button>
            <input
              className="note-title"
              value={selectedNote.title}
              onChange={(event) => updateSelected({}, event.target.value)}
            />
            <button type="button" onClick={() => void saveVersion()} title="Zapisz wersję">
              <Save />
            </button>
            <button type="button" onClick={() => void deleteNote(selectedNote)} title="Usuń do Kosza">
              <Trash2 />
            </button>
          </div>
          <textarea
            className="note-content"
            value={noteData(selectedNote).content}
            onChange={(event) => updateSelected({ content: event.target.value })}
            placeholder="Treść notatki"
          />
          <input
            className="tag-input"
            value={noteData(selectedNote).tags.join(', ')}
            onChange={(event) =>
              updateSelected({
                tags: event.target.value
                  .split(',')
                  .map((tag) => tag.trim())
                  .filter(Boolean),
              })
            }
            placeholder="Tagi oddzielone przecinkami"
          />
        </section>
      )}
    </div>
  )
}
