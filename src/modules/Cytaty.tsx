import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Trash2, X } from 'lucide-react'
import { db } from '../data/db'
import Tile from '../components/Tile'
import './Modules.css'

interface QuoteData {
  text: string
  tags: string[]
}

export default function Cytaty() {
  const quotes = useLiveQuery(() => db.quotes.toArray())
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = quotes?.find((quote) => quote.id === selectedId) ?? null
  const data = (selected?.data as QuoteData | undefined) ?? { text: '', tags: [] }

  const addQuote = async () => {
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    await db.quotes.add({
      id,
      title: 'Autor',
      data: { text: '', tags: [] } satisfies QuoteData,
      createdAt: now,
      updatedAt: now,
    })
    setSelectedId(id)
  }

  const update = (changes: Partial<QuoteData>, title?: string) => {
    if (!selected) return
    void db.quotes.update(selected.id, {
      title: title ?? selected.title,
      data: { ...data, ...changes },
      updatedAt: new Date().toISOString(),
    })
  }

  const remove = async () => {
    if (!selected) return
    await db.trash.add({ ...selected, source: 'quotes', deletedAt: new Date().toISOString() })
    await db.quotes.delete(selected.id)
    setSelectedId(null)
  }

  return (
    <div className="basic-module">
      <aside className="basic-list">
        <div className="basic-toolbar">
          <button type="button" onClick={() => void addQuote()}><Plus /> Dodaj</button>
        </div>
        {(quotes ?? []).map((quote) => (
          <Tile
            className={`basic-card ${selectedId === quote.id ? 'is-active' : ''}`}
            key={quote.id}
            onClick={() => setSelectedId(quote.id)}
            title={(quote.data as QuoteData).text || 'Nowy cytat'}
            meta={quote.title}
          >
          </Tile>
        ))}
      </aside>
      {selected && (
        <section className="quote-editor">
          <button type="button" className="detail-close" onClick={() => setSelectedId(null)} aria-label="Zamknij szczegóły">
            <X /> Zamknij
          </button>
          <textarea value={data.text} onChange={(event) => update({ text: event.target.value })} placeholder="Treść cytatu" />
          <input value={selected.title} onChange={(event) => update({}, event.target.value)} placeholder="Autor" />
          <input
            value={data.tags.join(', ')}
            onChange={(event) => update({ tags: event.target.value.split(',').map((tag) => tag.trim()).filter(Boolean) })}
            placeholder="Tagi"
          />
          <button type="button" onClick={() => void remove()}><Trash2 /> Usuń do Kosza</button>
        </section>
      )}
    </div>
  )
}
