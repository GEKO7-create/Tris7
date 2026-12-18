import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Trash2 } from 'lucide-react'
import { db } from '../data/db'
import './Modules.css'

interface FlashcardData {
  front: string
  back: string
  groupId: string
  tags: string[]
  dueAt: string
  interval: number
}

export default function Fiszki() {
  const groups = useLiveQuery(() => db.folders.where('type').equals('flashcard').toArray())
  const cards = useLiveQuery(() => db.flashcards.toArray())
  const [tab, setTab] = useState<'dodaj' | 'lista' | 'review' | 'grupy'>('dodaj')
  const [groupName, setGroupName] = useState('')
  const [groupId, setGroupId] = useState('none')
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [reviewIndex, setReviewIndex] = useState(0)
  const [language, setLanguage] = useState('polski')
  const [reviewMode, setReviewMode] = useState<'infinite' | 'limited'>('infinite')
  const [reviewLimit, setReviewLimit] = useState(12)
  const [reviewNow] = useState(() => Date.now())

  const addGroup = async () => {
    const name = groupName.trim()
    if (!name) return
    const now = new Date().toISOString()
    await db.folders.add({
      id: crypto.randomUUID(),
      name,
      type: 'flashcard',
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
        tags: [],
        dueAt: now,
        interval: 0,
      } satisfies FlashcardData,
      createdAt: now,
      updatedAt: now,
    })
    setFront('')
    setBack('')
  }

  const removeCard = async (cardId: string) => {
    const card = await db.flashcards.get(cardId)
    if (!card) return
    await db.trash.add({ ...card, source: 'flashcards', deletedAt: new Date().toISOString() })
    await db.flashcards.delete(cardId)
  }

  const dueCards = (cards ?? []).filter((card) => {
    const data = card.data as FlashcardData
    return new Date(data.dueAt).getTime() <= reviewNow
  })
  const reviewQueue = reviewMode === 'limited' ? dueCards.slice(0, reviewLimit) : dueCards
  const reviewCard = reviewQueue[reviewIndex % Math.max(reviewQueue.length, 1)]
  const reviewData = reviewCard?.data as FlashcardData | undefined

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

  return (
    <div className="basic-module">
      <aside className="basic-list">
        <select
          className="language-select"
          value={language}
          onChange={(event) => setLanguage(event.target.value)}
          aria-label="Język zestawu"
        >
          <option value="polski">Polski</option>
          <option value="angielski">Angielski</option>
          <option value="niemiecki">Niemiecki</option>
          <option value="hiszpanski">Hiszpański</option>
        </select>
        <div className="flashcard-tabs">
          {(['dodaj', 'lista', 'review', 'grupy'] as const).map((item) => (
            <button className={tab === item ? 'is-active' : ''} type="button" key={item} onClick={() => setTab(item)}>
              {item === 'dodaj' ? 'Dodaj' : item === 'lista' ? 'Lista' : item === 'review' ? 'Powtórki' : 'Grupy'}
            </button>
          ))}
        </div>

        {tab === 'dodaj' && (
          <section className="flashcard-editor">
            <input value={front} onChange={(event) => setFront(event.target.value)} placeholder="Przód" />
            <textarea value={back} onChange={(event) => setBack(event.target.value)} placeholder="Tył" />
            <select value={groupId} onChange={(event) => setGroupId(event.target.value)}>
              <option value="none">Bez grupy</option>
              {(groups ?? []).map((group) => <option value={group.id} key={group.id}>{group.name}</option>)}
            </select>
            <button type="button" onClick={() => void addCard()}><Plus /> Dodaj fiszkę</button>
          </section>
        )}

        {tab === 'lista' && (
          <>
            {(cards ?? []).map((card) => (
              <article className="basic-card" key={card.id}>
                <strong>{(card.data as FlashcardData).front}</strong>
                <span>{(card.data as FlashcardData).back}</span>
                <button type="button" onClick={() => void removeCard(card.id)} aria-label="Usuń fiszkę">
                  <Trash2 />
                </button>
              </article>
            ))}
          </>
        )}

        {tab === 'grupy' && (
          <section className="flashcard-editor">
            <input value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="Nazwa grupy" />
            <button type="button" onClick={() => void addGroup()}><Plus /> Dodaj grupę</button>
            {(groups ?? []).map((group) => <article className="basic-card" key={group.id}><strong>{group.name}</strong></article>)}
          </section>
        )}
      </aside>

      {tab === 'review' && (
        <section>
          <div className="review-options">
            <select value={reviewMode} onChange={(event) => setReviewMode(event.target.value as 'infinite' | 'limited')}>
              <option value="infinite">Nieskończony</option>
              <option value="limited">Określona liczba</option>
            </select>
            {reviewMode === 'limited' && (
              <input
                type="number"
                min="1"
                value={reviewLimit}
                onChange={(event) => setReviewLimit(Math.max(1, Number(event.target.value) || 1))}
              />
            )}
          </div>
          {reviewCard ? (
            <>
              <article className="review-card">
                <div>
                  <strong>{reviewData?.front}</strong>
                  <p>{reviewData?.back}</p>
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
  )
}
