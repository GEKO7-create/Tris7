import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, FolderPlus, List, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { db } from '../data/db'
import Tile from '../components/Tile'
import { defaultGroupColor, getGroupColor, groupColors } from '../utils/groupColors'
import { resizeTextarea } from '../utils/resizeTextarea'
import './Modules.css'

interface FlashcardData {
  front: string
  back: string
  groupId: string
  tags: string[]
  dueAt: string
  interval: number
}

type FlashcardView = 'home' | 'dodaj' | 'lista' | 'review' | 'grupy' | 'group'

export interface FiszkiBackAction {
  label: string
  onClick: () => void
}

export interface FiszkiHeaderAction {
  label: string
  icon: 'trash' | 'filter'
  onClick: () => void
}

interface FiszkiProps {
  onBackActionChange: (action: FiszkiBackAction | null) => void
  onHeaderActionChange: (action: FiszkiHeaderAction | null) => void
  onViewTitleChange: (title: string | null) => void
}

const viewTitles: Record<Exclude<FlashcardView, 'home' | 'group'>, string> = {
  dodaj: 'Dodaj fiszkę',
  lista: 'Lista fiszek',
  review: 'Powtórki',
  grupy: 'Grupy',
}

export default function Fiszki({
  onBackActionChange,
  onHeaderActionChange,
  onViewTitleChange,
}: FiszkiProps) {
  const groups = useLiveQuery(() => db.folders.where('type').equals('flashcard').sortBy('sortOrder'))
  const cards = useLiveQuery(() => db.flashcards.toArray())
  const [view, setView] = useState<FlashcardView>('home')
  const [viewHistory, setViewHistory] = useState<FlashcardView[]>([])
  const [groupName, setGroupName] = useState('')
  const [groupColor, setGroupColor] = useState(defaultGroupColor)
  const [groupId, setGroupId] = useState('none')
  const [openedGroupId, setOpenedGroupId] = useState('')
  const [listGroupFilter, setListGroupFilter] = useState('all')
  const [listGroupOpen, setListGroupOpen] = useState(false)
  const [listTagFilter, setListTagFilter] = useState<string | null>(null)
  const [listTagFilterOpen, setListTagFilterOpen] = useState(false)
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const frontRef = useRef<HTMLTextAreaElement>(null)
  const backRef = useRef<HTMLTextAreaElement>(null)
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [groupDeleteOpen, setGroupDeleteOpen] = useState(false)
  const [groupDeleteBusy, setGroupDeleteBusy] = useState(false)
  const [groupDeleteError, setGroupDeleteError] = useState('')
  const [reviewIndex, setReviewIndex] = useState(0)
  const [reviewMode, setReviewMode] = useState<'infinite' | 'limited'>('infinite')
  const [reviewLimit, setReviewLimit] = useState(12)
  const [reviewNow] = useState(() => Date.now())

  useLayoutEffect(() => {
    if (view !== 'dodaj') return
    resizeTextarea(frontRef.current)
    resizeTextarea(backRef.current)
  }, [back, front, view])

  const addGroup = async () => {
    const name = groupName.trim()
    if (!name) return
    const now = new Date().toISOString()
    await db.folders.add({
      id: crypto.randomUUID(),
      name,
      type: 'flashcard',
      color: groupColor,
      sortOrder: groups?.length ?? 0,
      createdAt: now,
      updatedAt: now,
    })
    setGroupName('')
  }

  const addCard = async () => {
    if (!front.trim() || !back.trim()) return
    const now = new Date().toISOString()
    await db.flashcards.add({
      id: crypto.randomUUID(),
      title: front.trim(),
      data: {
        front: front.trim(),
        back: back.trim(),
        groupId,
        tags,
        dueAt: now,
        interval: 0,
      } satisfies FlashcardData,
      createdAt: now,
      updatedAt: now,
    })
    setFront('')
    setBack('')
    setTags([])
    setTagInput('')
  }

  const removeCard = async (cardId: string) => {
    setDeleteError('')
    try {
      await db.transaction('rw', db.flashcards, db.trash, async () => {
        const card = await db.flashcards.get(cardId)
        if (!card) return
        await db.trash.put({ ...card, source: 'flashcards', deletedAt: new Date().toISOString() })
        await db.flashcards.delete(cardId)
      })
    } catch (error) {
      console.error('Nie udało się usunąć fiszki:', error)
      setDeleteError('Nie udało się usunąć fiszki. Spróbuj ponownie.')
    }
  }

  const openGroupDeleteDialog = useCallback(() => {
    setGroupDeleteError('')
    setGroupDeleteOpen(true)
  }, [])

  const removeGroup = async (cardAction: 'trash' | 'ungroup' | 'delete') => {
    if (!openedGroup) return
    setGroupDeleteError('')
    setGroupDeleteBusy(true)
    const now = new Date().toISOString()
    try {
      await db.transaction('rw', db.folders, db.flashcards, db.trash, async () => {
        const group = await db.folders.get(openedGroup.id)
        if (!group || group.type !== 'flashcard') return

        const groupCards = (await db.flashcards.toArray()).filter(
          (card) => (card.data as FlashcardData).groupId === group.id,
        )
        if (cardAction === 'delete' && groupCards.length > 0) {
          throw new Error('W grupie są fiszki. Wybierz sposób ich usunięcia.')
        }
        if (cardAction === 'trash') {
          await db.trash.bulkPut(groupCards.map((card) => ({
            ...card,
            source: 'flashcards' as const,
            deletedAt: now,
            deletedGroupId: group.id,
            deletedGroupName: group.name,
          })))
          await db.flashcards.bulkDelete(groupCards.map((card) => card.id))
        } else if (cardAction === 'ungroup') {
          await Promise.all(groupCards.map((card) => {
            const data = card.data as FlashcardData
            return db.flashcards.update(card.id, {
              data: { ...data, groupId: 'none' },
              updatedAt: now,
            })
          }))
        }
        await db.folders.delete(group.id)
      })
      setGroupDeleteOpen(false)
      setOpenedGroupId('')
      setGroupId('none')
      const previousView = viewHistory[viewHistory.length - 1] ?? 'grupy'
      setViewHistory((history) => history.slice(0, -1))
      setView(previousView)
    } catch (error) {
      console.error('Nie udało się usunąć grupy fiszek:', error)
      setGroupDeleteError(
        error instanceof Error && error.message.startsWith('W grupie są fiszki.')
          ? error.message
          : 'Nie udało się usunąć grupy. Spróbuj ponownie.',
      )
    } finally {
      setGroupDeleteBusy(false)
    }
  }

  const dueCards = (cards ?? []).filter((card) => {
    const data = card.data as FlashcardData
    return new Date(data.dueAt).getTime() <= reviewNow
  })
  const reviewQueue = reviewMode === 'limited' ? dueCards.slice(0, reviewLimit) : dueCards
  const reviewCard = reviewQueue[reviewIndex % Math.max(reviewQueue.length, 1)]
  const reviewData = reviewCard?.data as FlashcardData | undefined
  const existingTags = Array.from(new Set((cards ?? []).flatMap((card) => {
    const tags = (card.data as FlashcardData).tags ?? []
    return tags.map((tag) => tag.trim()).filter(Boolean)
  })))
  const tagQuery = tagInput.trim().toLocaleLowerCase()
  const selectedTags = new Set(tags.map((tag) => tag.toLocaleLowerCase()))
  const suggestedTags = tagQuery
    ? existingTags.filter((tag) => {
        const normalizedTag = tag.toLocaleLowerCase()
        return normalizedTag.startsWith(tagQuery)
          && normalizedTag !== tagQuery
          && !selectedTags.has(normalizedTag)
      }).slice(0, 5)
    : []
  const addTags = (value: string) => {
    const nextTags = new Map(tags.map((tag) => [tag.toLocaleLowerCase(), tag]))
    for (const candidate of value.split(',').map((tag) => tag.trim()).filter(Boolean)) {
      const normalizedTag = candidate.toLocaleLowerCase()
      const canonicalTag = existingTags.find((tag) => tag.toLocaleLowerCase() === normalizedTag)
      if (!nextTags.has(normalizedTag)) nextTags.set(normalizedTag, canonicalTag ?? candidate)
    }
    setTags(Array.from(nextTags.values()))
    setTagInput('')
  }
  const groupFilteredCards = (cards ?? []).filter((card) => {
    const data = card.data as FlashcardData
    if (listGroupFilter === 'all') return true
    if (listGroupFilter === 'none') return !data.groupId || data.groupId === 'none'
    return data.groupId === listGroupFilter
  })
  const listTagMap = new Map<string, string>()
  for (const card of groupFilteredCards) {
    const data = card.data as FlashcardData
    for (const tag of (data.tags ?? []).map((value) => value.trim()).filter(Boolean)) {
      const key = tag.toLocaleLowerCase()
      if (!listTagMap.has(key)) listTagMap.set(key, tag)
    }
  }
  const listTagOptions = Array.from(listTagMap.values()).sort((a, b) => a.localeCompare(b, 'pl'))
  const visibleCards = groupFilteredCards.filter((card) => {
    if (!listTagFilter) return true
    const data = card.data as FlashcardData
    return (data.tags ?? []).some((tag) => tag.trim().toLocaleLowerCase() === listTagFilter.toLocaleLowerCase())
  })
  const groupNames = new Map((groups ?? []).map((group) => [group.id, group.name]))
  const recentlyVisitedGroups = [...(groups ?? [])].sort((a, b) => {
    const lastVisitedA = a.lastVisitedAt ? Date.parse(a.lastVisitedAt) : 0
    const lastVisitedB = b.lastVisitedAt ? Date.parse(b.lastVisitedAt) : 0
    return lastVisitedB - lastVisitedA || a.sortOrder - b.sortOrder
  })
  const openedGroup = (groups ?? []).find((group) => group.id === openedGroupId)
  const openedGroupCards = (cards ?? []).filter(
    (card) => (card.data as FlashcardData).groupId === openedGroupId,
  )
  const selectedGroupName = listGroupFilter === 'all'
    ? 'Wszystkie fiszki'
    : listGroupFilter === 'none'
      ? 'Bez grupy'
      : groupNames.get(listGroupFilter) ?? 'Grupa'

  const answerReview = (rating: 'again' | 'hard' | 'good' | 'easy') => {
    if (!reviewCard) return
    const data = reviewData!
    const multipliers = { again: 1, hard: 2, good: 4, easy: 7 }
    const interval = Math.max(1, data.interval * multipliers[rating] || 1)
    const due = new Date()
    due.setDate(due.getDate() + interval)
    void db.flashcards.update(reviewCard.id, {
      data: { ...data, interval, dueAt: due.toISOString() },
      updatedAt: new Date().toISOString(),
    })
    setReviewIndex((current) => (current + 1) % Math.max(reviewQueue.length, 1))
  }

  const navigateTo = (nextView: FlashcardView) => {
    setViewHistory((history) => [...history, view])
    setView(nextView)
  }

  const openView = (nextView: Exclude<FlashcardView, 'home' | 'group'>) => {
    if (nextView === 'lista') {
      setListGroupFilter('all')
      setListGroupOpen(false)
      setListTagFilter(null)
      setListTagFilterOpen(false)
    }
    navigateTo(nextView)
  }

  const openListGroup = (filter: string) => {
    setListGroupFilter(filter)
    setListGroupOpen(true)
    setListTagFilter(null)
    setListTagFilterOpen(false)
  }

  const openGroup = (id: string) => {
    setOpenedGroupId(id)
    setGroupId(id)
    navigateTo('group')
    void db.folders.update(id, { lastVisitedAt: new Date().toISOString() }).catch((error: unknown) => {
      console.error('Nie udało się zapisać ostatnio odwiedzanej grupy:', error)
    })
  }

  const openAddCardForGroup = (id: string) => {
    setGroupId(id)
    navigateTo('dodaj')
  }

  const openListTagFilter = useCallback(() => setListTagFilterOpen(true), [])

  const goBack = useCallback(() => {
    if (listTagFilterOpen) {
      setListTagFilterOpen(false)
      return
    }
    if (view === 'lista' && listGroupOpen) {
      setListGroupOpen(false)
      return
    }
    const previousView = viewHistory[viewHistory.length - 1] ?? 'home'
    setViewHistory((history) => history.slice(0, -1))
    setView(previousView)
  }, [listGroupOpen, listTagFilterOpen, view, viewHistory])

  const backTarget = view === 'lista' && listGroupOpen
    ? 'lista'
    : viewHistory[viewHistory.length - 1] ?? 'home'
  const backActionLabels: Record<FlashcardView, string> = {
    home: 'Wróć do Fiszek',
    dodaj: 'Wróć do dodawania fiszki',
    lista: 'Wróć do listy fiszek',
    review: 'Wróć do powtórek',
    grupy: 'Wróć do grup',
    group: 'Wróć do grupy',
  }
  const backActionLabel = backActionLabels[backTarget]
  const viewTitle = view === 'home'
    ? null
    : view === 'group'
      ? openedGroup?.name ?? 'Grupy'
      : view === 'lista' && listGroupOpen
        ? selectedGroupName
      : viewTitles[view]

  useEffect(() => {
    onBackActionChange(view === 'home' ? null : { label: backActionLabel, onClick: goBack })
    onViewTitleChange(viewTitle)
  }, [backActionLabel, goBack, onBackActionChange, onViewTitleChange, view, viewTitle])

  useEffect(() => {
    const action = view === 'group' && openedGroup
      ? { label: 'Usuń grupę', icon: 'trash' as const, onClick: openGroupDeleteDialog }
      : view === 'lista' && listGroupOpen
        ? { label: 'Filtruj etykiety', icon: 'filter' as const, onClick: openListTagFilter }
        : null
    onHeaderActionChange(action)
  }, [listGroupOpen, onHeaderActionChange, openGroupDeleteDialog, openListTagFilter, openedGroup, view])

  useEffect(() => () => {
    onBackActionChange(null)
    onHeaderActionChange(null)
    onViewTitleChange(null)
  }, [onBackActionChange, onHeaderActionChange, onViewTitleChange])

  return (
    <div className="flashcards-module">
      {view === 'home' ? (
        <div className="flashcards-home">
          <div className="flashcards-home-grid">
            <Tile className="flashcards-action-tile" aria-label="Dodaj fiszkę" onClick={() => openView('dodaj')}>
              <Plus aria-hidden="true" />
            </Tile>
            <Tile className="flashcards-action-tile" aria-label="Lista fiszek" onClick={() => openView('lista')}>
              <List aria-hidden="true" />
            </Tile>
            <Tile className="flashcards-action-tile" aria-label="Powtórki fiszek" onClick={() => openView('review')}>
              <RotateCcw aria-hidden="true" />
            </Tile>
            <Tile className="flashcards-action-tile" aria-label="Grupy fiszek" onClick={() => openView('grupy')}>
              <FolderPlus aria-hidden="true" />
            </Tile>
          </div>
          <hr className="flashcards-groups-divider" />
          <section className="flashcards-home-groups" aria-label="Grupy fiszek">
            {recentlyVisitedGroups.slice(0, 6).map((group) => {
              return (
                <Tile
                  className="flashcards-group-tile"
                  title={group.name}
                  style={{ backgroundColor: getGroupColor(group.color) }}
                  key={group.id}
                  onClick={() => openGroup(group.id)}
                  aria-label={`Grupa ${group.name}`}
                />
              )
            })}
            {groups?.length === 0 && (
              <p className="empty-state">Brak grup — dodaj je w sekcji Grupy.</p>
            )}
          </section>
        </div>
      ) : (
        <section className="flashcards-page">
          <div className="flashcards-page-content">
            {view === 'dodaj' && (
              <section className="flashcard-editor">
                <textarea
                  className="flashcard-autogrow flashcard-front-textarea"
                  ref={frontRef}
                  rows={1}
                  value={front}
                  onChange={(event) => setFront(event.target.value)}
                  onInput={(event) => resizeTextarea(event.currentTarget)}
                  placeholder="Przód"
                  aria-label="Przód fiszki"
                />
                <textarea
                  className="flashcard-autogrow"
                  ref={backRef}
                  rows={1}
                  value={back}
                  onChange={(event) => setBack(event.target.value)}
                  onInput={(event) => resizeTextarea(event.currentTarget)}
                  placeholder="Tył"
                  aria-label="Tył fiszki"
                />
                <div className="flashcard-tags-editor">
                  {tags.length > 0 && (
                    <div className="flashcard-tags-chips" aria-label="Dodane etykiety">
                      {tags.map((tag) => (
                        <span className="flashcard-tag-chip" key={tag.toLocaleLowerCase()}>
                          {tag}
                          <button
                            type="button"
                            aria-label={`Usuń etykietę ${tag}`}
                            onClick={() => setTags((current) => current.filter((value) => value !== tag))}
                          >
                            <X aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flashcard-tag-entry">
                    <input
                      value={tagInput}
                      onChange={(event) => setTagInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ',') {
                          event.preventDefault()
                          addTags(tagInput)
                        }
                      }}
                      placeholder="Etykieta"
                      aria-label="Etykieta fiszki"
                      autoComplete="off"
                    />
                  </div>
                  {suggestedTags.length > 0 && (
                    <div className="flashcard-tag-suggestions" role="group" aria-label="Sugestie etykiet">
                      {suggestedTags.map((tag) => (
                        <button
                          className="flashcard-tag-suggestion"
                          type="button"
                          key={tag}
                          onClick={() => addTags(tag)}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  className="flashcard-add-button"
                  type="button"
                  onClick={() => void addCard()}
                  disabled={!front.trim() || !back.trim()}
                >
                  Dodaj fiszkę
                </button>
                <section className="flashcard-group-choices" aria-label="Grupa fiszki">
                  <div className="flashcard-group-choice-grid">
                    <Tile
                      className={`flashcards-group-choice flashcards-group-utility-tile ${groupId === 'none' ? 'is-selected' : ''}`}
                      title="Bez grupy"
                      style={{ backgroundColor: 'var(--surface)' }}
                      aria-pressed={groupId === 'none'}
                      onClick={() => setGroupId('none')}
                    >
                      {groupId === 'none' && <Check aria-hidden="true" />}
                    </Tile>
                    {(groups ?? []).map((group) => (
                      <Tile
                        className={`flashcards-group-choice ${groupId === group.id ? 'is-selected' : ''}`}
                        title={group.name}
                        style={{ backgroundColor: getGroupColor(group.color) }}
                        key={group.id}
                        aria-pressed={groupId === group.id}
                        onClick={() => setGroupId(group.id)}
                      >
                        {groupId === group.id && <Check aria-hidden="true" />}
                      </Tile>
                    ))}
                  </div>
                </section>
              </section>
            )}

            {view === 'lista' && (
              <section className="flashcards-list">
                {!listGroupOpen ? (
                  <>
                    <div className="flashcards-group-chooser">
                      <Tile
                        className="flashcards-group-tile flashcards-group-utility-tile"
                        title="Wszystkie fiszki"
                        style={{ backgroundColor: 'var(--surface)' }}
                        onClick={() => openListGroup('all')}
                      />
                      <Tile
                        className="flashcards-group-tile flashcards-group-utility-tile"
                        title="Bez grupy"
                        onClick={() => openListGroup('none')}
                      />
                      {(groups ?? []).map((group) => (
                        <Tile
                          className="flashcards-group-tile"
                          title={group.name}
                          style={{ backgroundColor: getGroupColor(group.color) }}
                          key={group.id}
                          onClick={() => openListGroup(group.id)}
                        />
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    {deleteError && <p className="empty-state" role="alert">{deleteError}</p>}
                    {visibleCards.map((card) => {
                      const data = card.data as FlashcardData
                      return (
                        <article className="basic-card flashcard-list-card" key={card.id}>
                          <strong className="flashcard-text">{data.front}</strong>
                          <span className="flashcard-text">{data.back}</span>
                          <small>{groupNames.get(data.groupId) ?? 'Bez grupy'}</small>
                          <button type="button" onClick={() => void removeCard(card.id)} aria-label="Usuń fiszkę">
                            <Trash2 aria-hidden="true" />
                          </button>
                        </article>
                      )
                    })}
                    {visibleCards.length === 0 && (
                      <p className="empty-state">
                        {listTagFilter ? `Brak fiszek z etykietą „${listTagFilter}”.` : 'Brak fiszek w tej grupie.'}
                      </p>
                    )}
                  </>
                )}
              </section>
            )}

            {view === 'group' && (
              <section className="flashcard-group-detail">
                <button
                  className="flashcard-add-button"
                  type="button"
                  onClick={() => openAddCardForGroup(openedGroupId)}
                >
                  Dodaj fiszkę
                </button>
                <div className="flashcard-group-card-grid" aria-label={`Fiszki w grupie ${openedGroup?.name ?? ''}`}>
                  {openedGroupCards.map((card) => {
                    const data = card.data as FlashcardData
                    return (
                      <article className="flashcard-in-group-tile" key={card.id}>
                      <strong className="flashcard-text">{data.front}</strong>
                      <span className="flashcard-text">{data.back}</span>
                      </article>
                    )
                  })}
                </div>
                {openedGroupCards.length === 0 && <p className="empty-state">Brak fiszek w tej grupie.</p>}
              </section>
            )}

            {view === 'grupy' && (
              <section className="flashcard-groups">
                <form
                  className="flashcard-editor flashcard-group-form"
                  onSubmit={(event) => {
                    event.preventDefault()
                    void addGroup()
                  }}
                >
                  <input
                    value={groupName}
                    onChange={(event) => setGroupName(event.target.value)}
                    placeholder="Nazwa"
                    aria-label="Nazwa grupy językowej"
                  />
                  <span className="flashcard-color-label">Kolor grupy</span>
                  <div className="flashcard-color-picker" role="group" aria-label="Kolor grupy">
                    {groupColors.map((color) => (
                      <button
                        className={`flashcard-color-swatch ${groupColor === color.value ? 'is-selected' : ''}`}
                        type="button"
                        key={color.value}
                        style={{ backgroundColor: color.value }}
                        aria-label={color.name}
                        aria-pressed={groupColor === color.value}
                        onClick={() => setGroupColor(color.value)}
                      />
                    ))}
                  </div>
                  <button className="flashcard-add-button" type="submit" disabled={!groupName.trim()}>
                    <Plus aria-hidden="true" /> Dodaj grupę
                  </button>
                </form>
                <div className="flashcard-groups-grid">
                  {(groups ?? []).map((group) => (
                    <Tile
                      className="basic-card flashcard-group-card"
                      title={group.name}
                      key={group.id}
                      style={{ backgroundColor: getGroupColor(group.color) }}
                      onClick={() => openGroup(group.id)}
                    />
                  ))}
                </div>
                {groups?.length === 0 && <p className="empty-state">Nie masz jeszcze grup fiszek.</p>}
              </section>
            )}

            {view === 'review' && (
              <section className="flashcards-review">
                <div className="flashcards-review-modes" role="group" aria-label="Tryb powtórek">
                  <Tile
                    className="flashcards-review-mode"
                    title="Nieskończony"
                    aria-pressed={reviewMode === 'infinite'}
                    onClick={() => setReviewMode('infinite')}
                  >
                    {reviewMode === 'infinite' ? <Check aria-hidden="true" /> : <RotateCcw aria-hidden="true" />}
                  </Tile>
                  <Tile
                    className="flashcards-review-mode"
                    title="Określona liczba"
                    aria-pressed={reviewMode === 'limited'}
                    onClick={() => setReviewMode('limited')}
                  >
                    {reviewMode === 'limited' ? <Check aria-hidden="true" /> : <List aria-hidden="true" />}
                  </Tile>
                </div>
                {reviewMode === 'limited' && (
                  <input
                    className="flashcards-review-limit"
                    type="number"
                    min="1"
                    value={reviewLimit}
                    onChange={(event) => setReviewLimit(Math.max(1, Number(event.target.value) || 1))}
                    aria-label="Liczba fiszek do powtórki"
                  />
                )}
                {reviewCard ? (
                  <>
                    <article className="review-card">
                      <div>
                        <strong className="flashcard-text">{reviewData?.front}</strong>
                        <p className="flashcard-text">{reviewData?.back}</p>
                      </div>
                    </article>
                    <div className="review-actions">
                      <button type="button" onClick={() => answerReview('again')}>Ponownie</button>
                      <button type="button" onClick={() => answerReview('hard')}>Trudne</button>
                      <button type="button" onClick={() => answerReview('good')}>Dobrze</button>
                      <button type="button" onClick={() => answerReview('easy')}>Łatwe</button>
                    </div>
                  </>
                ) : (
                  <p className="empty-state">Brak fiszek do powtórek.</p>
                )}
              </section>
            )}
          </div>
        </section>
      )}
      {groupDeleteOpen && openedGroup && (
        <div className="delete-confirmation-overlay">
          <section className="delete-confirmation-dialog" role="dialog" aria-modal="true" aria-labelledby="flashcard-delete-title">
            <h2 id="flashcard-delete-title">Usuwanie grupy</h2>
            <p>{openedGroup.name}</p>
            {groupDeleteError && <p className="empty-state" role="alert">{groupDeleteError}</p>}
            <div className="delete-confirmation-actions">
              <button type="button" onClick={() => setGroupDeleteOpen(false)} disabled={groupDeleteBusy}>
                Cofnij
              </button>
              {openedGroupCards.length > 0 ? (
                <>
                  <button type="button" onClick={() => void removeGroup('trash')} disabled={groupDeleteBusy}>
                    Wraz z fiszkami
                  </button>
                  <button type="button" onClick={() => void removeGroup('ungroup')} disabled={groupDeleteBusy}>
                    Bez fiszek
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => void removeGroup('delete')} disabled={groupDeleteBusy}>
                  Usuń
                </button>
              )}
            </div>
          </section>
        </div>
      )}
      {listTagFilterOpen && view === 'lista' && listGroupOpen && (
        <div className="tag-filter-overlay" onClick={() => setListTagFilterOpen(false)}>
          <section
            className="tag-filter-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="flashcard-tag-filter-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="tag-filter-heading">
              <h2 id="flashcard-tag-filter-title">Filtruj po etykietach</h2>
              <button type="button" onClick={() => setListTagFilterOpen(false)} aria-label="Zamknij filtr etykiet">
                <X aria-hidden="true" />
              </button>
            </div>
            <div className="tag-filter-options">
              <button
                type="button"
                className={listTagFilter === null ? 'is-selected' : ''}
                aria-pressed={listTagFilter === null}
                onClick={() => {
                  setListTagFilter(null)
                  setListTagFilterOpen(false)
                }}
              >
                Wszystkie etykiety
              </button>
              {listTagOptions.map((tag) => (
                <button
                  type="button"
                  className={listTagFilter === tag ? 'is-selected' : ''}
                  aria-pressed={listTagFilter === tag}
                  key={tag}
                  onClick={() => {
                    setListTagFilter(tag)
                    setListTagFilterOpen(false)
                  }}
                >
                  {tag}
                </button>
              ))}
              {listTagOptions.length === 0 && <p className="empty-state">Brak etykiet w tym widoku.</p>}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
