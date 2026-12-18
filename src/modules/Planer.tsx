import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, Plus, Trash2, X } from 'lucide-react'
import { db } from '../data/db'
import './Modules.css'

interface EventData {
  date: string
  startTime: string
  endTime: string
  allDay: boolean
  description: string
  category: string
  recurrence: 'none' | 'daily' | 'weekly' | 'monthly'
}

export default function Planer() {
  const events = useLiveQuery(() => db.events.toArray())
  const [year] = useState(() => new Date().getFullYear())
  const [month, setMonth] = useState<number | null>(() => new Date().getMonth())
  const [todayKey] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedDate, setSelectedDate] = useState(() => todayKey)
  const selected = events?.find((event) => event.id === selectedId) ?? null
  const selectedData = (selected?.data as EventData | undefined) ?? {
    date: '',
    startTime: '09:00',
    endTime: '10:00',
    allDay: false,
    description: '',
    category: 'Prywatne',
    recurrence: 'none',
  }

  const monthNames = [
    'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
    'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień',
  ]

  const addEvent = async (date = `${year}-${String((month ?? 0) + 1).padStart(2, '0')}-01`) => {
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    await db.events.add({
      id,
      title: 'Nowe wydarzenie',
      data: {
        date,
        startTime: '09:00',
        endTime: '10:00',
        allDay: false,
        description: '',
        category: 'Prywatne',
        recurrence: 'none',
      } satisfies EventData,
      createdAt: now,
      updatedAt: now,
    })
    setSelectedId(id)
  }

  const updateEvent = (changes: Partial<EventData>, title?: string) => {
    if (!selected) return
    void db.events.update(selected.id, {
      title: title ?? selected.title,
      data: { ...selectedData, ...changes },
      updatedAt: new Date().toISOString(),
    })
  }

  const removeEvent = async () => {
    if (!selected) return
    await db.trash.add({ ...selected, source: 'events', deletedAt: new Date().toISOString() })
    await db.events.delete(selected.id)
    setSelectedId(null)
  }

  const moveEvent = (eventId: string, date: string) => {
    void db.events.update(eventId, {
      data: {
        ...((events?.find((event) => event.id === eventId)?.data as EventData) ?? selectedData),
        date,
      },
      updatedAt: new Date().toISOString(),
    })
  }

  if (month === null) {
    return (
      <div className="basic-module">
        <section className="year-grid">
          {monthNames.map((name, index) => (
            <button className="year-card" type="button" key={name} onClick={() => setMonth(index)}>
              <strong>{name}</strong>
            </button>
          ))}
        </section>
      </div>
    )
  }

  const firstDay = new Date(year, month, 1)
  const mondayOffset = (firstDay.getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  return (
    <div className="basic-module">
      <section>
        <div className="calendar-toolbar">
          <button type="button" onClick={() => setMonth(null)}><ChevronLeft /> Rok</button>
          <strong>{monthNames[month]} {year}</strong>
          <button type="button" onClick={() => void addEvent()}><Plus /> Wydarzenie</button>
        </div>
        <div className="calendar-grid">
          {['Pon', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob', 'Nie'].map((day) => <strong key={day}>{day}</strong>)}
          {Array.from({ length: mondayOffset }).map((_, index) => <div key={`empty-${index}`} />)}
          {Array.from({ length: daysInMonth }).map((_, index) => {
            const day = index + 1
            const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
            const dayEvents = (events ?? []).filter((event) => (event.data as EventData).date === dateKey)
            return (
              <button
                className={`month-day ${dateKey === todayKey ? 'is-today' : ''} ${dateKey === selectedDate ? 'is-selected' : ''}`}
                type="button"
                key={dateKey}
                draggable={dayEvents.length > 0}
                onDragStart={(event) => {
                  const draggedId = dayEvents[0]?.id
                  if (draggedId) event.dataTransfer.setData('text/plain', draggedId)
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault()
                  const draggedId = event.dataTransfer.getData('text/plain')
                  if (draggedId) moveEvent(draggedId, dateKey)
                }}
                onClick={() => {
                  setSelectedDate(dateKey)
                  if (dayEvents[0]) setSelectedId(dayEvents[0].id)
                }}
              >
                <small>{day}</small>
                {dayEvents.map((event) => <span key={event.id}>{event.title}</span>)}
              </button>
            )
          })}
        </div>
      </section>

      {selected && (
        <section className="event-editor">
          <button type="button" className="detail-close" onClick={() => setSelectedId(null)} aria-label="Zamknij szczegóły">
            <X /> Zamknij
          </button>
          <input value={selected.title} onChange={(event) => updateEvent({}, event.target.value)} placeholder="Nazwa wydarzenia" />
          <input type="date" value={selectedData.date} onChange={(event) => updateEvent({ date: event.target.value })} />
          <label>
            <input type="checkbox" checked={selectedData.allDay} onChange={(event) => updateEvent({ allDay: event.target.checked })} />
            Całodniowe
          </label>
          {!selectedData.allDay && (
            <>
              <input type="time" value={selectedData.startTime} onChange={(event) => updateEvent({ startTime: event.target.value })} />
              <input type="time" value={selectedData.endTime} onChange={(event) => updateEvent({ endTime: event.target.value })} />
            </>
          )}
          <select value={selectedData.category} onChange={(event) => updateEvent({ category: event.target.value })}>
            <option>Prywatne</option>
            <option>Praca</option>
            <option>Święta</option>
          </select>
          <select value={selectedData.recurrence} onChange={(event) => updateEvent({ recurrence: event.target.value as EventData['recurrence'] })}>
            <option value="none">Bez powtarzania</option>
            <option value="daily">Codziennie</option>
            <option value="weekly">Co tydzień</option>
            <option value="monthly">Co miesiąc</option>
          </select>
          <textarea value={selectedData.description} onChange={(event) => updateEvent({ description: event.target.value })} placeholder="Opis" />
          <button type="button" onClick={() => void removeEvent()}><Trash2 /> Usuń do Kosza</button>
        </section>
      )}
    </div>
  )
}
