import { useState } from 'react'
import { X } from 'lucide-react'
import { db } from '../data/db'
import './Overlays.css'

interface Props {
  onClose: () => void
}

export default function SearchOverlay({ onClose }: Props) {
  const [query, setQuery] = useState('')

  const [results, setResults] = useState<Array<{ module: string; title: string; text: string }>>([])

  const search = (value: string) => {
    setQuery(value)
    if (value.trim().length < 2) {
      setResults([])
      return
    }

    const needle = value.toLowerCase()
    void Promise.all([
      db.notes.toArray(),
      db.books.toArray(),
      db.flashcards.toArray(),
      db.events.toArray(),
      db.quotes.toArray(),
    ]).then(([notes, books, flashcards, events, quotes]) => {
      const next: Array<{ module: string; title: string; text: string }> = []
      const add = (module: string, record: { title: string; data: unknown }) => {
        const text = JSON.stringify(record.data)
        if (`${record.title} ${text}`.toLowerCase().includes(needle)) {
          next.push({ module, title: record.title, text })
        }
      }
      notes.forEach((record) => add('Notatnik', record))
      books.forEach((record) => add('Książki', record))
      flashcards.forEach((record) => add('Fiszki', record))
      events.forEach((record) => add('Planer', record))
      quotes.forEach((record) => add('Cytaty', record))
      setResults(next)
    })
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Wyszukiwanie">
      <button className="overlay-close" type="button" onClick={onClose} aria-label="Zamknij">
        <X />
      </button>
      <input
        className="search-input"
        autoFocus
        value={query}
        onChange={(event) => search(event.target.value)}
        placeholder="Szukaj we wszystkich modułach"
      />
      <div className="search-results">
        {results.map((result, index) => (
          <article className="search-result" key={`${result.module}-${index}`}>
            <small>{result.module}</small>
            <strong>{result.title}</strong>
          </article>
        ))}
        {query.length >= 2 && results.length === 0 && <p className="empty-state">Brak wyników.</p>}
      </div>
    </div>
  )
}
