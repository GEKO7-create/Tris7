import { useEffect, useState } from 'react'
import {
  Archive,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  Clock,
  Cloud,
  Filter,
  Hash,
  House,
  Menu,
  Moon,
  NotebookPen,
  Quote,
  Search,
  Settings,
  Sun,
  Trash2,
  X,
} from 'lucide-react'
import { db } from './data/db'
import Notatnik from './modules/Notatnik'
import Ksiazki, { type BooksBackAction, type BooksHeaderAction } from './modules/Ksiazki'
import Fiszki, { type FiszkiBackAction, type FiszkiHeaderAction } from './modules/Fiszki'
import Planer from './modules/Planer'
import Cytaty from './modules/Cytaty'
import Dziennik from './modules/Dziennik'
import Kosz, { type TrashHeaderAction } from './modules/Kosz'
import SearchOverlay from './components/SearchOverlay'
import SyncPanel from './components/SyncPanel'
import './App.css'

type Theme = 'light' | 'dark'
type ModuleId =
  | 'start'
  | 'notatnik'
  | 'ksiazki'
  | 'fiszki'
  | 'planer'
  | 'cytaty'
  | 'dziennik'
  | 'kosz'

function getDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const modules: Array<{ id: ModuleId; name: string; icon: typeof NotebookPen }> = [
  { id: 'start', name: 'Start', icon: House },
  { id: 'notatnik', name: 'Notatnik', icon: NotebookPen },
  { id: 'ksiazki', name: 'Książki', icon: BookOpen },
  { id: 'fiszki', name: 'Fiszki', icon: Hash },
  { id: 'planer', name: 'Planer', icon: CalendarDays },
  { id: 'cytaty', name: 'Cytaty', icon: Quote },
  { id: 'dziennik', name: 'Kalendarz dnia', icon: Archive },
  { id: 'kosz', name: 'Kosz', icon: Trash2 },
]

function App() {
  const [isIPhone] = useState(() => /iPhone/i.test(navigator.userAgent))
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem('tris7-theme') as Theme | null) ?? 'light',
  )
  const [activeModule, setActiveModule] = useState<ModuleId>('start')
  const [startDetailsOpen, setStartDetailsOpen] = useState(false)
  const [booksBackAction, setBooksBackAction] = useState<BooksBackAction | null>(null)
  const [booksHeaderAction, setBooksHeaderAction] = useState<BooksHeaderAction | null>(null)
  const [booksViewTitle, setBooksViewTitle] = useState<string | null>(null)
  const [flashcardsBackAction, setFlashcardsBackAction] = useState<FiszkiBackAction | null>(null)
  const [flashcardsHeaderAction, setFlashcardsHeaderAction] = useState<FiszkiHeaderAction | null>(null)
  const [flashcardsViewTitle, setFlashcardsViewTitle] = useState<string | null>(null)
  const [trashHeaderAction, setTrashHeaderAction] = useState<TrashHeaderAction | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [navCollapsed, setNavCollapsed] = useState(false)
  const [locationName, setLocationName] = useState('--')
  const [quoteOfDay, setQuoteOfDay] = useState('')
  const [quoteTagsOfDay, setQuoteTagsOfDay] = useState<string[]>([])
  const [quoteTagInput, setQuoteTagInput] = useState('')
  const [songOfDay, setSongOfDay] = useState('')
  const [verseOfDay, setVerseOfDay] = useState('')
  const [dailyEntryLoaded, setDailyEntryLoaded] = useState(false)
  const [dailyEntryError, setDailyEntryError] = useState('')
  const [todayDateKey] = useState(() => getDateKey())
  const [searchOpen, setSearchOpen] = useState(false)
  const [syncOpen, setSyncOpen] = useState(false)
  const [phoneToday] = useState(() => {
    const now = new Date()
    const day = String(now.getDate()).padStart(2, '0')
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const year = now.getFullYear()
    const full = new Intl.DateTimeFormat('pl-PL', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now)
    return {
      numeric: `${day}-${month}-${year} r.`,
      full: `${full} r.`,
    }
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('tris7-theme', theme)
  }, [theme])

  useEffect(() => {
    const now = new Date()
    const dateKey = getDateKey(now)
    let activeDateKey = dateKey

    void db.dailyEntries.get(dateKey).then((entry) => {
      setQuoteOfDay(entry?.quote ?? '')
      setQuoteTagsOfDay(entry?.quoteTags ?? (entry?.quoteTag ? [entry.quoteTag] : []))
      setSongOfDay(entry?.song ?? '')
      setVerseOfDay(entry?.verse ?? '')
      setDailyEntryLoaded(true)
    }).catch((error: unknown) => {
      console.error('Nie udało się wczytać danych dnia:', error)
      setDailyEntryError('Nie udało się wczytać danych dnia.')
    })

    const midnightTimer = window.setInterval(() => {
      const next = new Date()
      const nextDateKey = getDateKey(next)
      if (activeDateKey !== nextDateKey) {
        activeDateKey = nextDateKey
        window.location.reload()
      }
    }, 60_000)

    return () => window.clearInterval(midnightTimer)
  }, [])

  useEffect(() => {
    if (!dailyEntryLoaded || !todayDateKey) return
    const saveTimer = window.setTimeout(() => {
      void db.dailyEntries
        .put({
          id: todayDateKey,
          date: todayDateKey,
          quote: quoteOfDay,
          quoteTags: quoteTagsOfDay,
          song: songOfDay,
          verse: verseOfDay,
          updatedAt: new Date().toISOString(),
        })
        .then(() => setDailyEntryError(''))
        .catch((error: unknown) => {
          console.error('Nie udało się zapisać danych dnia:', error)
          setDailyEntryError('Nie udało się zapisać danych dnia.')
        })
    }, 300)

    return () => window.clearTimeout(saveTimer)
  }, [dailyEntryLoaded, quoteOfDay, quoteTagsOfDay, songOfDay, todayDateKey, verseOfDay])

  useEffect(() => {
    if (!navigator.geolocation) return

    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.latitude}&lon=${coords.longitude}`,
            { headers: { 'Accept-Language': 'pl' } },
          )
          if (!response.ok) throw new Error('Nie udało się pobrać lokalizacji')
          const data = (await response.json()) as {
            address?: { city?: string; town?: string; village?: string }
          }
          setLocationName(
            data.address?.city ?? data.address?.town ?? data.address?.village ?? '--',
          )
        } catch {
          setLocationName('--')
        }
      },
      () => setLocationName('--'),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 3600000 },
    )
  }, [])

  const active = modules.find((module) => module.id === activeModule)!
  const ActiveIcon = active.icon

  const openModule = (id: ModuleId) => {
    setActiveModule(id)
    if (id === 'start') setStartDetailsOpen(false)
    setMenuOpen(false)
  }

  const addQuoteTags = (value: string) => {
    const nextTags = new Map(quoteTagsOfDay.map((tag) => [tag.toLocaleLowerCase(), tag]))
    for (const candidate of value.split(',').map((tag) => tag.trim()).filter(Boolean)) {
      const key = candidate.toLocaleLowerCase()
      if (!nextTags.has(key)) nextTags.set(key, candidate)
    }
    setQuoteTagsOfDay(Array.from(nextTags.values()))
    setQuoteTagInput('')
  }

  const dailyContent = (
    <>
      <div className="day-content">
        <article className="day-tile">
          <span className="section-label">Cytat dnia</span>
          <textarea
            className="day-field"
            rows={2}
            value={quoteOfDay}
            onChange={(event) => setQuoteOfDay(event.target.value)}
            placeholder="Brak cytatu"
          />
          <div className="day-tags-editor">
            {quoteTagsOfDay.length > 0 && (
              <div className="day-tags-chips" aria-label="Etykiety cytatu dnia">
                {quoteTagsOfDay.map((tag) => (
                  <span className="day-tag-chip" key={tag.toLocaleLowerCase()}>
                    {tag}
                    <button
                      type="button"
                      aria-label={`Usuń etykietę ${tag}`}
                      onClick={() => setQuoteTagsOfDay((current) => current.filter((value) => value !== tag))}
                    >
                      <X aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="day-tag-entry">
              <input
                value={quoteTagInput}
                onChange={(event) => setQuoteTagInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ',') {
                    event.preventDefault()
                    addQuoteTags(quoteTagInput)
                  }
                }}
                placeholder="Etykieta"
                aria-label="Dodaj etykietę do cytatu dnia"
                autoComplete="off"
              />
            </div>
          </div>
          {dailyEntryError && <p className="daily-entry-error" role="alert">{dailyEntryError}</p>}
        </article>
        <article className="day-tile">
          <span className="section-label">Utwór dnia</span>
          <input
            className="day-field"
            value={songOfDay}
            onChange={(event) => setSongOfDay(event.target.value)}
            placeholder="Brak utworu"
          />
        </article>
        <article className="day-tile">
          <span className="section-label">Werset dnia</span>
          <textarea
            className="day-field"
            rows={2}
            value={verseOfDay}
            onChange={(event) => setVerseOfDay(event.target.value)}
            placeholder="Brak wersetu"
          />
        </article>
      </div>
      <section className="remember-panel">
        <h2>Pamiętaj o:</h2>
        <p className="empty-state">Brak elementów „Na teraz”</p>
      </section>
    </>
  )

  return (
    <div className={`app-shell ${navCollapsed ? 'nav-collapsed' : ''} ${activeModule === 'start' ? 'is-start-view' : ''} ${activeModule === 'fiszki' ? 'is-flashcards-view' : ''} ${startDetailsOpen ? 'is-start-detail-view' : ''} ${isIPhone ? 'is-iphone' : ''}`}>
      <aside className={`side-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Nawigacja">
        <button
          className="nav-collapse"
          type="button"
          onClick={() => setNavCollapsed((current) => !current)}
          aria-label={navCollapsed ? 'Rozwiń menu' : 'Zwiń menu'}
          title={navCollapsed ? 'Rozwiń menu' : 'Zwiń menu'}
        >
          <ChevronLeft />
        </button>

        <nav className="module-list">
          {modules.map((module) => {
            const Icon = module.icon
            return (
              <button
                className={`module-link ${activeModule === module.id ? 'is-active' : ''}`}
                type="button"
                key={module.id}
                onClick={() => openModule(module.id)}
                title={module.name}
              >
                <Icon aria-hidden="true" />
                <span>{module.name}</span>
              </button>
            )
          })}
        </nav>

        <button
          className="theme-switch"
          type="button"
          onClick={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
          aria-label={theme === 'light' ? 'Włącz motyw ciemny' : 'Włącz motyw jasny'}
        >
          {theme === 'light' ? <Moon /> : <Sun />}
          <span>{theme === 'light' ? 'Ciemny' : 'Jasny'}</span>
        </button>
        <button
          className="theme-switch"
          type="button"
          onClick={() => setSyncOpen(true)}
          aria-label="Synchronizacja i kopie"
        >
          <Cloud />
          <span>Synchronizacja</span>
        </button>
      </aside>

      {menuOpen && (
        <button
          className="nav-backdrop"
          type="button"
          aria-label="Zamknij menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-leading">
            <button
              className={`icon-button menu-button ${activeModule === 'start' ? (startDetailsOpen ? 'start-back-button' : 'start-menu-button') : ''}`}
              type="button"
              onClick={() => {
                if (activeModule === 'start' && startDetailsOpen) {
                  setStartDetailsOpen(false)
                } else {
                  setMenuOpen(true)
                }
              }}
              aria-label={activeModule === 'start' && startDetailsOpen ? 'Wróć do kafelków' : 'Otwórz menu'}
            >
              {activeModule === 'start' && startDetailsOpen ? <ChevronLeft /> : <Menu />}
            </button>
            {activeModule === 'ksiazki' && booksBackAction && (
              <button
                className="icon-button module-header-back-button"
                type="button"
                onClick={booksBackAction.onClick}
                aria-label={booksBackAction.label}
                title={booksBackAction.label}
              >
                <ChevronLeft aria-hidden="true" />
              </button>
            )}
            {activeModule === 'fiszki' && flashcardsBackAction && (
              <button
                className="icon-button module-header-back-button"
                type="button"
                onClick={flashcardsBackAction.onClick}
                aria-label={flashcardsBackAction.label}
                title={flashcardsBackAction.label}
              >
                <ChevronLeft aria-hidden="true" />
              </button>
            )}
          </div>

          {activeModule === 'start' ? (
            <>
              <div className="today-place">
                <div className="today-main">
                  <span>{phoneToday.numeric}</span>
                  <span className="location">{locationName}</span>
                </div>
                <span className="today-full">{phoneToday.full}</span>
              </div>
              <button className="icon-button start-search-button" type="button" aria-label="Wyszukaj" onClick={() => setSearchOpen(true)}>
                <Search />
              </button>
              <button
                className="icon-button start-theme-button"
                type="button"
                onClick={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
                aria-label={theme === 'light' ? 'Włącz motyw ciemny' : 'Włącz motyw jasny'}
                title={theme === 'light' ? 'Włącz motyw ciemny' : 'Włącz motyw jasny'}
              >
                {theme === 'light' ? <Moon /> : <Sun />}
              </button>
            </>
          ) : (
            <>
              <h1>
                {activeModule === 'fiszki'
                  ? flashcardsViewTitle ?? active.name
                  : activeModule === 'ksiazki'
                    ? booksViewTitle ?? active.name
                    : active.name}
              </h1>
              {activeModule === 'ksiazki' && booksHeaderAction ? (
                <button
                  className="icon-button module-settings-button module-header-action-button"
                  type="button"
                  onClick={booksHeaderAction.onClick}
                  aria-label={booksHeaderAction.label}
                  title={booksHeaderAction.label}
                >
                  {booksHeaderAction.icon === 'trash'
                    ? <Trash2 aria-hidden="true" />
                    : <Filter aria-hidden="true" />}
                </button>
              ) : activeModule === 'fiszki' && flashcardsHeaderAction ? (
                <button
                  className="icon-button module-settings-button module-header-action-button"
                  type="button"
                  onClick={flashcardsHeaderAction.onClick}
                  aria-label={flashcardsHeaderAction.label}
                  title={flashcardsHeaderAction.label}
                >
                  {flashcardsHeaderAction.icon === 'trash'
                    ? <Trash2 aria-hidden="true" />
                    : <Filter aria-hidden="true" />}
                </button>
              ) : activeModule === 'kosz' && trashHeaderAction ? (
                <button
                  className="icon-button module-settings-button module-header-action-button"
                  type="button"
                  onClick={trashHeaderAction.onClick}
                  aria-label={trashHeaderAction.label}
                  title={trashHeaderAction.label}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              ) : (
                <button className="icon-button module-settings-button" type="button" aria-label="Ustawienia">
                  <Settings />
                </button>
              )}
            </>
          )}
        </header>

        {activeModule === 'start' ? (
          startDetailsOpen ? (
            <section className="start-detail-view">{dailyContent}</section>
          ) : (
            <section className="start-view">
              <div className="phone-module-grid">
                {modules.map((module) => {
                  const Icon = module.icon
                  return (
                    <button
                      className="phone-module-tile"
                      type="button"
                      key={module.id}
                      onClick={() => {
                        if (module.id === 'start') {
                          setStartDetailsOpen(true)
                        } else {
                          openModule(module.id)
                        }
                      }}
                      aria-label={module.name}
                      title={module.name}
                    >
                      <Icon aria-hidden="true" />
                    </button>
                  )
                })}
                <button
                  className="phone-module-tile"
                  type="button"
                  disabled
                  aria-label="Zegar — moduł w przygotowaniu"
                  title="Moduł w przygotowaniu"
                >
                  <Clock aria-hidden="true" />
                </button>
              </div>
              {dailyContent}
            </section>
          )
        ) : (
          activeModule === 'notatnik' ? (
            <Notatnik />
          ) : activeModule === 'ksiazki' ? (
            <Ksiazki
              onBackActionChange={setBooksBackAction}
              onHeaderActionChange={setBooksHeaderAction}
              onViewTitleChange={setBooksViewTitle}
            />
          ) : activeModule === 'fiszki' ? (
            <Fiszki
              onBackActionChange={setFlashcardsBackAction}
              onHeaderActionChange={setFlashcardsHeaderAction}
              onViewTitleChange={setFlashcardsViewTitle}
            />
          ) : activeModule === 'planer' ? (
            <Planer />
          ) : activeModule === 'cytaty' ? (
            <Cytaty />
          ) : activeModule === 'dziennik' ? (
            <Dziennik />
          ) : activeModule === 'kosz' ? (
            <Kosz onHeaderActionChange={setTrashHeaderAction} />
          ) : (
            <section className="module-view">
              <ActiveIcon className="module-placeholder-icon" aria-hidden="true" />
              <h2>{active.name}</h2>
              <p>Moduł jest przygotowany do kolejnej fazy implementacji.</p>
            </section>
          )
        )}
      </main>

      <footer className="app-footer">L. M. B. P. V. V. M. A. – M. E.</footer>
      {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}
      {syncOpen && <SyncPanel onClose={() => setSyncOpen(false)} />}
    </div>
  )
}

export default App
