import { useEffect, useState } from 'react'
import {
  Archive,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  CircleUserRound,
  Cloud,
  Hash,
  Menu,
  Moon,
  NotebookPen,
  Quote,
  Search,
  Settings,
  Sun,
  Trash2,
} from 'lucide-react'
import { db } from './data/db'
import Notatnik from './modules/Notatnik'
import Ksiazki from './modules/Ksiazki'
import Fiszki from './modules/Fiszki'
import Planer from './modules/Planer'
import Cytaty from './modules/Cytaty'
import Dziennik from './modules/Dziennik'
import Kosz from './modules/Kosz'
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
  { id: 'start', name: 'Start', icon: CircleUserRound },
  { id: 'notatnik', name: 'Notatnik', icon: NotebookPen },
  { id: 'ksiazki', name: 'Książki', icon: BookOpen },
  { id: 'fiszki', name: 'Fiszki', icon: Hash },
  { id: 'planer', name: 'Planer', icon: CalendarDays },
  { id: 'cytaty', name: 'Cytaty', icon: Quote },
  { id: 'dziennik', name: 'Kalendarz dnia', icon: Archive },
  { id: 'kosz', name: 'Kosz', icon: Trash2 },
]

function App() {
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem('tris7-theme') as Theme | null) ?? 'light',
  )
  const [activeModule, setActiveModule] = useState<ModuleId>('start')
  const [menuOpen, setMenuOpen] = useState(false)
  const [navCollapsed, setNavCollapsed] = useState(false)
  const [locationName, setLocationName] = useState('--')
  const [quoteOfDay, setQuoteOfDay] = useState('')
  const [songOfDay, setSongOfDay] = useState('')
  const [verseOfDay, setVerseOfDay] = useState('')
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
      setSongOfDay(entry?.song ?? '')
      setVerseOfDay(entry?.verse ?? '')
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
    if (!todayDateKey) return
    const saveTimer = window.setTimeout(() => {
      void db.dailyEntries.put({
        id: todayDateKey,
        date: todayDateKey,
        quote: quoteOfDay,
        song: songOfDay,
        verse: verseOfDay,
        updatedAt: new Date().toISOString(),
      })
    }, 300)

    return () => window.clearTimeout(saveTimer)
  }, [quoteOfDay, songOfDay, todayDateKey, verseOfDay])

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
    setMenuOpen(false)
  }

  return (
    <div className={`app-shell ${navCollapsed ? 'nav-collapsed' : ''} ${activeModule === 'start' ? 'is-start-view' : ''}`}>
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
          <button
            className="icon-button menu-button start-menu-button"
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Otwórz menu"
          >
            <Menu />
          </button>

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
            </>
          ) : (
            <>
              <h1>{active.name}</h1>
              <button className="icon-button" type="button" aria-label="Ustawienia">
                <Settings />
              </button>
            </>
          )}
        </header>

        {activeModule === 'start' ? (
          <section className="start-view">
            <div className="phone-module-grid">
              {[modules[0], modules[1], modules[2], modules[3], modules[4], modules[5]].map((module, index) => {
                const Icon = module.icon
                return (
                  <button
                    className="phone-module-tile"
                    type="button"
                    key={module.id}
                    onClick={() => openModule(module.id)}
                    aria-label={module.name}
                  >
                    {index === 0 ? <Icon /> : <span>{index}</span>}
                  </button>
                )
              })}
            </div>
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
          </section>
        ) : (
          activeModule === 'notatnik' ? (
            <Notatnik />
          ) : activeModule === 'ksiazki' ? (
            <Ksiazki />
          ) : activeModule === 'fiszki' ? (
            <Fiszki />
          ) : activeModule === 'planer' ? (
            <Planer />
          ) : activeModule === 'cytaty' ? (
            <Cytaty />
          ) : activeModule === 'dziennik' ? (
            <Dziennik />
          ) : activeModule === 'kosz' ? (
            <Kosz />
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
