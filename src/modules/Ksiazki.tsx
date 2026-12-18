import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { X } from 'lucide-react'
import { db } from '../data/db'
import Tile from '../components/Tile'
import { defaultGroupColor, getGroupColor, groupColors } from '../utils/groupColors'
import { resizeTextarea } from '../utils/resizeTextarea'
import './Modules.css'

export interface BooksBackAction {
  label: string
  onClick: () => void
}

export interface BooksHeaderAction {
  label: string
  icon: 'trash' | 'filter'
  onClick: () => void
}

interface KsiazkiProps {
  onBackActionChange: (action: BooksBackAction | null) => void
  onHeaderActionChange: (action: BooksHeaderAction | null) => void
  onViewTitleChange: (title: string | null) => void
}

interface BookData {
  author: string
  status: 'Do przeczytania' | 'W trakcie' | 'Przeczytana'
  color: string
  summary: string
  thoughts: string
  rating: string
  tags: string[]
}

const bookStatuses: BookData['status'][] = ['Do przeczytania', 'W trakcie', 'Przeczytana']

const createEmptyBookData = (): BookData => ({
  author: '',
  status: 'Do przeczytania',
  color: defaultGroupColor,
  summary: '',
  thoughts: '',
  rating: '',
  tags: [],
})

interface BookTagsEditorProps {
  tags: string[]
  suggestions: string[]
  onChange: (tags: string[]) => void
}

function BookTagsEditor({ tags, suggestions, onChange }: BookTagsEditorProps) {
  const [input, setInput] = useState('')
  const query = input.trim().toLocaleLowerCase()
  const selectedTags = new Set(tags.map((tag) => tag.toLocaleLowerCase()))
  const matchingSuggestions = query
    ? suggestions.filter((tag) => {
        const normalizedTag = tag.toLocaleLowerCase()
        return normalizedTag.startsWith(query)
          && normalizedTag !== query
          && !selectedTags.has(normalizedTag)
      }).slice(0, 5)
    : []

  const addTags = (value: string) => {
    const nextTags = new Map(tags.map((tag) => [tag.toLocaleLowerCase(), tag]))
    for (const candidate of value.split(',').map((tag) => tag.trim()).filter(Boolean)) {
      const normalizedTag = candidate.toLocaleLowerCase()
      const canonicalTag = suggestions.find((tag) => tag.toLocaleLowerCase() === normalizedTag)
      if (!nextTags.has(normalizedTag)) nextTags.set(normalizedTag, canonicalTag ?? candidate)
    }
    if (nextTags.size !== tags.length) onChange(Array.from(nextTags.values()))
    setInput('')
  }

  return (
    <div className="book-tags-editor">
      {tags.length > 0 && (
        <div className="book-tags-chips" aria-label="Dodane tagi">
          {tags.map((tag) => (
            <span className="book-tag-chip" key={tag.toLocaleLowerCase()}>
              {tag}
              <button
                type="button"
                aria-label={`Usuń tag ${tag}`}
                onClick={() => onChange(tags.filter((current) => current !== tag))}
              >
                <X aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="book-tag-entry">
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault()
              addTags(input)
            }
          }}
          placeholder="Etykieta"
          aria-label="Dodaj tag"
          autoComplete="off"
        />
      </div>
      {matchingSuggestions.length > 0 && (
        <div className="book-tag-suggestions" role="group" aria-label="Sugestie tagów">
          {matchingSuggestions.map((tag) => (
            <button type="button" key={tag} onClick={() => addTags(tag)}>
              {tag}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Ksiazki({
  onBackActionChange,
  onHeaderActionChange,
  onViewTitleChange,
}: KsiazkiProps) {
  const books = useLiveQuery(() => db.books.toArray())
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [bookTagFilter, setBookTagFilter] = useState<string | null>(null)
  const [bookTagFilterOpen, setBookTagFilterOpen] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftData, setDraftData] = useState<BookData>(createEmptyBookData)
  const [saveError, setSaveError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const summaryRef = useRef<HTMLTextAreaElement>(null)
  const thoughtsRef = useRef<HTMLTextAreaElement>(null)
  const selected = books?.find((book) => book.id === selectedId) ?? null
  const data = (selected?.data as BookData | undefined) ?? createEmptyBookData()
  const existingBookTagMap = new Map<string, string>()
  for (const book of books ?? []) {
    const bookTags = (book.data as BookData).tags ?? []
    for (const tag of bookTags.map((value) => value.trim()).filter(Boolean)) {
      const key = tag.toLocaleLowerCase()
      if (!existingBookTagMap.has(key)) existingBookTagMap.set(key, tag)
    }
  }
  const existingBookTags = Array.from(existingBookTagMap.values())
  const bookTagOptions = [...existingBookTags].sort((a, b) => a.localeCompare(b, 'pl'))
  const visibleBooks = (books ?? []).filter((book) => {
    if (!bookTagFilter) return true
    const tags = (book.data as BookData).tags ?? []
    return tags.some((tag) => tag.trim().toLocaleLowerCase() === bookTagFilter.toLocaleLowerCase())
  })

  useLayoutEffect(() => {
    resizeTextarea(summaryRef.current)
    resizeTextarea(thoughtsRef.current)
  }, [data.summary, data.thoughts, selectedId])

  useEffect(() => {
    const backAction = isAdding
      ? {
          label: 'Wróć do listy książek',
          onClick: () => {
            setIsAdding(false)
            setDraftTitle('')
            setDraftData(createEmptyBookData())
            setSaveError('')
          },
        }
      : selectedId
        ? {
            label: 'Wróć do listy książek',
            onClick: () => {
              setDeleteDialogOpen(false)
              setSelectedId(null)
            },
          }
        : null
    onBackActionChange(backAction)
  }, [isAdding, onBackActionChange, selectedId])

  useEffect(() => {
    onViewTitleChange(isAdding ? 'Dodaj książkę' : selected?.title ?? null)
  }, [isAdding, onViewTitleChange, selected?.title])

  const openDeleteDialog = useCallback(() => {
    setDeleteError('')
    setDeleteDialogOpen(true)
  }, [])

  const openBookTagFilter = useCallback(() => setBookTagFilterOpen(true), [])

  useEffect(() => {
    const action = selected && !isAdding
      ? { label: 'Usuń książkę', icon: 'trash' as const, onClick: openDeleteDialog }
      : !isAdding
        ? { label: 'Filtruj etykiety', icon: 'filter' as const, onClick: openBookTagFilter }
        : null
    onHeaderActionChange(action)
  }, [isAdding, onHeaderActionChange, openBookTagFilter, openDeleteDialog, selected])

  useEffect(() => () => {
    onBackActionChange(null)
    onHeaderActionChange(null)
    onViewTitleChange(null)
  }, [onBackActionChange, onHeaderActionChange, onViewTitleChange])

  const startAddingBook = () => {
    setSelectedId(null)
    setDraftTitle('')
    setDraftData(createEmptyBookData())
    setSaveError('')
    setIsAdding(true)
  }

  const saveBook = async () => {
    const title = draftTitle.trim()
    if (!title || isSaving) return

    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    setSaveError('')
    setIsSaving(true)
    try {
      await db.books.add({
        id,
        title,
        data: draftData satisfies BookData,
        createdAt: now,
        updatedAt: now,
      })
      setIsAdding(false)
      setSelectedId(id)
    } catch (error) {
      console.error('Nie udało się dodać książki:', error)
      setSaveError('Nie udało się dodać książki. Spróbuj ponownie.')
    } finally {
      setIsSaving(false)
    }
  }

  const updateDraft = (changes: Partial<BookData>) => {
    setDraftData((current) => ({ ...current, ...changes }))
  }

  const update = (changes: Partial<BookData>) => {
    if (!selected) return
    void db.books.update(selected.id, {
      title: selected.title,
      data: { ...data, ...changes },
      updatedAt: new Date().toISOString(),
    })
  }

  const removeSelected = async () => {
    if (!selected || deleteBusy) return
    setDeleteError('')
    setDeleteBusy(true)
    try {
      await db.transaction('rw', db.books, db.trash, async () => {
        const book = await db.books.get(selected.id)
        if (!book) return
        await db.trash.put({ ...book, source: 'books', deletedAt: new Date().toISOString() })
        await db.books.delete(book.id)
      })
      setDeleteDialogOpen(false)
      setSelectedId(null)
    } catch (error) {
      console.error('Nie udało się usunąć książki:', error)
      setDeleteError('Nie udało się usunąć książki. Spróbuj ponownie.')
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div className="basic-module books-module">
      <aside className="basic-list">
        <div className="basic-toolbar">
          <button type="button" onClick={startAddingBook}>Dodaj</button>
        </div>
        {visibleBooks.map((book) => {
          const bookData = book.data as BookData
          return (
            <Tile
              className={`basic-card ${selectedId === book.id ? 'is-active' : ''}`}
              style={{ backgroundColor: getGroupColor(bookData.color) }}
              key={book.id}
              onClick={() => {
                setIsAdding(false)
                setSelectedId(book.id)
              }}
              title={book.title}
              meta={`${bookData.author || 'Brak autora'} · ${bookData.status}`}
            >
            </Tile>
          )
        })}
        {books && visibleBooks.length === 0 && (
          <p className="empty-state">
            {bookTagFilter ? `Brak książek z etykietą „${bookTagFilter}”.` : 'Brak książek.'}
          </p>
        )}
      </aside>
      {isAdding ? (
        <section className="basic-detail book-create-form" aria-label="Dodaj książkę">
          <input
            aria-label="Nazwa książki"
            value={draftTitle}
            onChange={(event) => setDraftTitle(event.target.value)}
            placeholder="Nazwa"
          />
          <input
            aria-label="Autor"
            value={draftData.author}
            onChange={(event) => updateDraft({ author: event.target.value })}
            placeholder="Autor"
          />
          <div className="book-status-options" role="group" aria-label="Status książki">
            {bookStatuses.map((status) => (
              <button
                className={`book-status-option ${draftData.status === status ? 'is-selected' : ''}`}
                type="button"
                key={status}
                aria-pressed={draftData.status === status}
                onClick={() => updateDraft({ status })}
              >
                {status}
              </button>
            ))}
          </div>
          <div className="book-color-options">
            <span className="flashcard-color-label">Kolor książki</span>
            <div className="flashcard-color-picker" role="group" aria-label="Kolor książki">
              {groupColors.map((color) => (
                <button
                  className={`flashcard-color-swatch ${draftData.color === color.value ? 'is-selected' : ''}`}
                  type="button"
                  key={color.value}
                  style={{ backgroundColor: color.value }}
                  aria-label={color.name}
                  aria-pressed={draftData.color === color.value}
                  onClick={() => updateDraft({ color: color.value })}
                />
              ))}
            </div>
          </div>
          <BookTagsEditor
            key="new-book"
            tags={draftData.tags}
            suggestions={existingBookTags}
            onChange={(tags) => updateDraft({ tags })}
          />
          {saveError && <p className="book-create-error" role="alert">{saveError}</p>}
          <button
            className="book-create-submit"
            type="button"
            disabled={!draftTitle.trim() || isSaving}
            onClick={() => void saveBook()}
          >
            {isSaving ? 'Dodawanie…' : 'Dodaj książkę'}
          </button>
        </section>
      ) : selected ? (
        <section className="basic-detail">
          <div className="book-status-options" role="group" aria-label="Status książki">
            {bookStatuses.map((status) => (
              <button
                className={`book-status-option ${data.status === status ? 'is-selected' : ''}`}
                type="button"
                key={status}
                aria-pressed={data.status === status}
                onClick={() => update({ status })}
              >
                {status}
              </button>
            ))}
          </div>
          <p className="book-author">Autor: {data.author || 'Brak autora'}</p>
          <textarea
            className="book-notes-textarea"
            ref={summaryRef}
            value={data.summary}
            onChange={(event) => update({ summary: event.target.value })}
            onInput={(event) => resizeTextarea(event.currentTarget)}
            placeholder="Streszczenie"
          />
          <textarea
            className="book-notes-textarea"
            ref={thoughtsRef}
            value={data.thoughts}
            onChange={(event) => update({ thoughts: event.target.value })}
            onInput={(event) => resizeTextarea(event.currentTarget)}
            placeholder="Własne przemyślenia"
          />
          <input value={data.rating} onChange={(event) => update({ rating: event.target.value })} placeholder="Moja ocena i opinia" />
          <BookTagsEditor
            key={selected.id}
            tags={data.tags ?? []}
            suggestions={existingBookTags}
            onChange={(tags) => update({ tags })}
          />
        </section>
      ) : null}
      {deleteDialogOpen && selected && (
        <div className="delete-confirmation-overlay">
          <section
            className="delete-confirmation-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="book-delete-title"
          >
            <h2 id="book-delete-title">Usuwanie książki</h2>
            <p>{selected.title}</p>
            {deleteError && <p className="empty-state" role="alert">{deleteError}</p>}
            <div className="delete-confirmation-actions">
              <button type="button" onClick={() => setDeleteDialogOpen(false)} disabled={deleteBusy}>
                Cofnij
              </button>
              <button type="button" onClick={() => void removeSelected()} disabled={deleteBusy}>
                Usuń
              </button>
            </div>
          </section>
        </div>
      )}
      {bookTagFilterOpen && !isAdding && !selected && (
        <div className="tag-filter-overlay" onClick={() => setBookTagFilterOpen(false)}>
          <section
            className="tag-filter-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="book-tag-filter-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="tag-filter-heading">
              <h2 id="book-tag-filter-title">Filtruj po etykietach</h2>
              <button
                type="button"
                onClick={() => setBookTagFilterOpen(false)}
                aria-label="Zamknij filtr etykiet"
              >
                <X aria-hidden="true" />
              </button>
            </div>
            <div className="tag-filter-options">
              <button
                type="button"
                className={bookTagFilter === null ? 'is-selected' : ''}
                aria-pressed={bookTagFilter === null}
                onClick={() => {
                  setBookTagFilter(null)
                  setBookTagFilterOpen(false)
                }}
              >
                Wszystkie etykiety
              </button>
              {bookTagOptions.map((tag) => (
                <button
                  type="button"
                  className={bookTagFilter === tag ? 'is-selected' : ''}
                  aria-pressed={bookTagFilter === tag}
                  key={tag.toLocaleLowerCase()}
                  onClick={() => {
                    setBookTagFilter(tag)
                    setBookTagFilterOpen(false)
                  }}
                >
                  {tag}
                </button>
              ))}
              {bookTagOptions.length === 0 && <p className="empty-state">Brak etykiet w książkach.</p>}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
