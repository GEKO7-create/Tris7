import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Trash2, X } from 'lucide-react'
import { db, type GenericRecord } from '../data/db'
import Tile from '../components/Tile'
import './Modules.css'

interface BookData {
  author: string
  status: 'Do przeczytania' | 'W trakcie' | 'Przeczytana'
  summary: string
  thoughts: string
  rating: string
  tags: string[]
}

export default function Ksiazki() {
  const books = useLiveQuery(() => db.books.toArray())
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = books?.find((book) => book.id === selectedId) ?? null
  const data = (selected?.data as BookData | undefined) ?? {
    author: '',
    status: 'Do przeczytania',
    summary: '',
    thoughts: '',
    rating: '',
    tags: [],
  }

  const addBook = async () => {
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    await db.books.add({
      id,
      title: 'Nowa książka',
      data: {
        author: '',
        status: 'Do przeczytania',
        summary: '',
        thoughts: '',
        rating: '',
        tags: [],
      } satisfies BookData,
      createdAt: now,
      updatedAt: now,
    })
    setSelectedId(id)
  }

  const update = (changes: Partial<BookData>, title?: string) => {
    if (!selected) return
    void db.books.update(selected.id, {
      title: title ?? selected.title,
      data: { ...data, ...changes },
      updatedAt: new Date().toISOString(),
    })
  }

  const remove = async (book: GenericRecord) => {
    await db.trash.add({ ...book, source: 'books', deletedAt: new Date().toISOString() })
    await db.books.delete(book.id)
    setSelectedId(null)
  }

  return (
    <div className="basic-module">
      <aside className="basic-list">
        <div className="basic-toolbar">
          <button type="button" onClick={() => void addBook()}><Plus /> Dodaj</button>
        </div>
        {(books ?? []).map((book) => {
          const bookData = book.data as BookData
          const statusClass = bookData.status === 'W trakcie' ? 'status-w-trakcie' : bookData.status === 'Przeczytana' ? 'status-przeczytana' : 'status-do'
          return (
            <Tile
              className={`basic-card ${statusClass} ${selectedId === book.id ? 'is-active' : ''}`}
              key={book.id}
              onClick={() => setSelectedId(book.id)}
              title={book.title}
              meta={`${bookData.author || 'Brak autora'} · ${bookData.status}`}
            >
            </Tile>
          )
        })}
      </aside>
      {selected && (
        <section className="basic-detail">
          <button type="button" className="detail-close" onClick={() => setSelectedId(null)} aria-label="Zamknij szczegóły">
            <X /> Zamknij
          </button>
          <input
            value={selected.title}
            onChange={(event) => update({}, event.target.value)}
            placeholder="Tytuł"
          />
          <input value={data.author} onChange={(event) => update({ author: event.target.value })} placeholder="Autor" />
          <select value={data.status} onChange={(event) => update({ status: event.target.value as BookData['status'] })}>
            <option>Do przeczytania</option>
            <option>W trakcie</option>
            <option>Przeczytana</option>
          </select>
          <textarea value={data.summary} onChange={(event) => update({ summary: event.target.value })} placeholder="Streszczenie" />
          <textarea value={data.thoughts} onChange={(event) => update({ thoughts: event.target.value })} placeholder="Własne przemyślenia" />
          <input value={data.rating} onChange={(event) => update({ rating: event.target.value })} placeholder="Moja ocena i opinia" />
          <input
            value={data.tags.join(', ')}
            onChange={(event) => update({ tags: event.target.value.split(',').map((tag) => tag.trim()).filter(Boolean) })}
            placeholder="Tagi"
          />
          <button type="button" onClick={() => void remove(selected)} aria-label="Usuń książkę">
            <Trash2 /> Usuń do Kosza
          </button>
        </section>
      )}
    </div>
  )
}
