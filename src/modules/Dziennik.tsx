import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import './Modules.css'

export default function Dziennik() {
  const entries = useLiveQuery(() =>
    db.dailyEntries.orderBy('date').reverse().toArray(),
  )

  return (
    <div className="basic-module">
      <section className="daily-history">
        {(entries ?? []).map((entry) => (
          <article className="daily-entry" key={entry.id}>
            <strong>
              {new Intl.DateTimeFormat('pl-PL', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              }).format(new Date(`${entry.date}T12:00:00`))}
            </strong>
            <p>Cytat: {entry.quote || '—'}</p>
            <p>Utwór: {entry.song || '—'}</p>
            <p>Werset: {entry.verse || '—'}</p>
          </article>
        ))}
        {(entries?.length ?? 0) === 0 && <p className="empty-state">Historia jest pusta.</p>}
      </section>
    </div>
  )
}
