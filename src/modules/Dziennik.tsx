import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, Search } from 'lucide-react'
import { db } from '../data/db'
import './Modules.css'

const formatDate = (date: string) =>
  new Intl.DateTimeFormat('pl-PL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${date}T12:00:00`))

const getTodayDateKey = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export default function Dziennik() {
  const entries = useLiveQuery(() =>
    db.dailyEntries.orderBy('date').reverse().toArray(),
  )
  const [searchDate, setSearchDate] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const visibleEntries = (entries ?? []).filter((entry) => !searchDate || entry.date === searchDate)
  const selectedEntry = visibleEntries.find((entry) => entry.id === selectedId)

  return (
    <div className="basic-module daily-history-module">
      <aside className="daily-history" aria-label="Historia dni">
        <label className="daily-history-search">
          <Search aria-hidden="true" />
          <input
            type="date"
            value={searchDate}
            max={getTodayDateKey()}
            onChange={(event) => {
              setSearchDate(event.target.value)
              setSelectedId(null)
            }}
            aria-label="Wybierz dzień z przeszłości"
          />
        </label>
        {visibleEntries.map((entry) => {
          const summary = [entry.quote, entry.song, entry.verse].filter(Boolean).join(' · ') || 'Brak zapisów'
          return (
            <button
              className={`daily-entry-preview ${selectedId === entry.id ? 'is-active' : ''}`}
              type="button"
              key={entry.id}
              aria-pressed={selectedId === entry.id}
              onClick={() => setSelectedId(entry.id)}
            >
              <strong>{formatDate(entry.date)}</strong>
              <span>{summary}</span>
            </button>
          )
        })}
        {entries && visibleEntries.length === 0 && (
          <p className="empty-state">
            {entries.length
              ? 'Brak zapisów dla wybranego dnia.'
              : 'Historia jest pusta.'}
          </p>
        )}
      </aside>
      {selectedEntry ? (
        <section className="basic-detail daily-entry-detail" aria-label="Szczegóły dnia">
          <button
            className="daily-entry-back"
            type="button"
            onClick={() => setSelectedId(null)}
            aria-label="Wróć do listy dni"
          >
            <ChevronLeft aria-hidden="true" /> Lista dni
          </button>
          <h2>{formatDate(selectedEntry.date)}</h2>
          <div className="daily-entry-field">
            <strong>Cytat</strong>
            <p>{selectedEntry.quote || '—'}</p>
          </div>
          <div className="daily-entry-field">
            <strong>Utwór</strong>
            <p>{selectedEntry.song || '—'}</p>
          </div>
          <div className="daily-entry-field">
            <strong>Werset</strong>
            <p>{selectedEntry.verse || '—'}</p>
          </div>
        </section>
      ) : (
        <section className="daily-history-placeholder">
          <p>Wybierz dzień, aby zobaczyć szczegóły.</p>
        </section>
      )}
    </div>
  )
}
