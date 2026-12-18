import { useEffect, useState } from 'react'
import {
  Archive,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  CircleUserRound,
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

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('tris7-theme', theme)
  }, [theme])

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

  const [today] = useState(() => {
    const formatter = new Intl.DateTimeFormat('pl-PL', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
    return formatter.format(new Date())
  })

  const active = modules.find((module) => module.id === activeModule)!
  const ActiveIcon = active.icon

  const openModule = (id: ModuleId) => {
    setActiveModule(id)
    setMenuOpen(false)
  }

  return (
    <div className={`app-shell ${navCollapsed ? 'nav-collapsed' : ''}`}>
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
            className="icon-button menu-button"
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Otwórz menu"
          >
            <Menu />
          </button>

          {activeModule === 'start' ? (
            <>
              <div className="today-place">
                <span>{today}</span>
                <span className="location">{locationName}</span>
              </div>
              <button className="icon-button" type="button" aria-label="Wyszukaj">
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
            <div className="day-content">
              <article>
                <span className="section-label">Cytat dnia</span>
                <p className="empty-state">Brak cytatu</p>
              </article>
              <article>
                <span className="section-label">Utwór dnia</span>
                <p className="empty-state">Brak utworu</p>
              </article>
              <article>
                <span className="section-label">Werset dnia</span>
                <p className="empty-state">Brak wersetu</p>
              </article>
            </div>

            <section className="remember-panel">
              <h2>Pamiętaj o:</h2>
              <p className="empty-state">Brak elementów „Na teraz”</p>
            </section>
          </section>
        ) : (
          <section className="module-view">
            <ActiveIcon className="module-placeholder-icon" aria-hidden="true" />
            <h2>{active.name}</h2>
            <p>Moduł jest przygotowany do kolejnej fazy implementacji.</p>
          </section>
        )}
      </main>

      <footer className="app-footer">L. M. B. P. V. V. M. A. – M. E.</footer>
    </div>
  )
}

export default App
