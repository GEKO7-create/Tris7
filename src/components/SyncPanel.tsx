import { useRef, useState } from 'react'
import { Download, Upload, X } from 'lucide-react'
import {
  db,
  type DailyEntryRecord,
  type FolderRecord,
  type GenericRecord,
  type SettingsRecord,
} from '../data/db'
import './Overlays.css'

interface Props {
  onClose: () => void
}

export default function SyncPanel({ onClose }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')

  const exportData = async () => {
    const snapshot = {
      format: 'tris7',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: await db.settings.toArray(),
      folders: await db.folders.toArray(),
      dailyEntries: await db.dailyEntries.toArray(),
      notes: await db.notes.toArray(),
      books: await db.books.toArray(),
      flashcards: await db.flashcards.toArray(),
      events: await db.events.toArray(),
      quotes: await db.quotes.toArray(),
      trash: await db.trash.toArray(),
    }
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `tris7-backup-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    setMessage('Plik kopii zapasowej został przygotowany.')
  }

  const importData = async (file: File) => {
    try {
      const snapshot = JSON.parse(await file.text()) as {
        format?: string
        settings?: SettingsRecord[]
        folders?: FolderRecord[]
        dailyEntries?: DailyEntryRecord[]
        notes?: GenericRecord[]
        books?: GenericRecord[]
        flashcards?: GenericRecord[]
        events?: GenericRecord[]
        quotes?: GenericRecord[]
        trash?: GenericRecord[]
      }
      if (snapshot.format !== 'tris7') throw new Error('Nieprawidłowy format')

      await db.transaction(
        'rw',
        [db.settings, db.folders, db.dailyEntries, db.notes, db.books, db.flashcards, db.events, db.quotes, db.trash],
        async () => {
          if (snapshot.settings) await db.settings.bulkPut(snapshot.settings)
          if (snapshot.folders) await db.folders.bulkPut(snapshot.folders)
          if (snapshot.dailyEntries) await db.dailyEntries.bulkPut(snapshot.dailyEntries)
          if (snapshot.notes) await db.notes.bulkPut(snapshot.notes)
          if (snapshot.books) await db.books.bulkPut(snapshot.books)
          if (snapshot.flashcards) await db.flashcards.bulkPut(snapshot.flashcards)
          if (snapshot.events) await db.events.bulkPut(snapshot.events)
          if (snapshot.quotes) await db.quotes.bulkPut(snapshot.quotes)
          if (snapshot.trash) await db.trash.bulkPut(snapshot.trash)
        },
      )
      setMessage('Dane zostały wczytane. Nadal działają lokalnie na tym urządzeniu.')
    } catch {
      setMessage('Nie udało się wczytać pliku. Sprawdź, czy to kopia zapasowa Tris7.')
    }
  }

  return (
    <div className="overlay sync-overlay" role="dialog" aria-modal="true" aria-label="Synchronizacja i kopie">
      <button className="overlay-close" type="button" onClick={onClose} aria-label="Zamknij">
        <X />
      </button>
      <h2>Synchronizacja i kopie</h2>
      <p>W PWA Safari dane należy przenosić ręcznie przez plik JSON. Możesz zapisać go na iCloud Drive.</p>
      <div className="sync-actions">
        <button type="button" onClick={() => void exportData()}><Download /> Eksportuj dane</button>
        <button type="button" onClick={() => inputRef.current?.click()}><Upload /> Wczytaj dane</button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) void importData(file)
        }}
      />
      {message && <p className="sync-message">{message}</p>}
    </div>
  )
}
