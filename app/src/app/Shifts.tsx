import { useEffect } from 'react'
import { Close } from '../components/Icons'
import { night as nightDate } from '../data/people'
import { shifts } from '../data/past'
import { Bar } from './Home'
import { shiftNight, type Night } from './useCases'
import './Shifts.css'

interface Props {
  open: boolean
  current?: string
  tonight: Night
  onPick: (shiftId?: string) => void
  onClose: () => void
}

const summary = ({ counts, great }: Night) => {
  const parts = [
    counts.major && `${counts.major} major`,
    counts.minor && `${counts.minor} minor`,
    great.length && `${great.length} good call`,
  ].filter(Boolean)
  return parts.length ? parts.join(' · ') : 'All agree'
}

const past = shifts.map((s) => ({ shift: s, night: shiftNight(s) }))

export function Shifts({ open, current, tonight, onPick, onClose }: Props) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [open, onClose])

  const rows = [
    { id: undefined, date: nightDate, label: 'Last night', night: tonight },
    ...past.map(({ shift, night }) => ({ id: shift.id, date: shift.date, label: undefined, night })),
  ]

  return (
    <>
      <div className={`scrim shifts-scrim${open ? ' scrim-on' : ''}`} onClick={onClose} />
      <nav className={`shifts${open ? ' shifts-open' : ''}`} aria-label="Shifts" aria-hidden={!open} inert={!open}>
        <header className="shifts-head">
          <h2>Shifts</h2>
          <button className="shifts-x" onClick={onClose} aria-label="Close">
            <Close />
          </button>
        </header>
        <ul>
          {rows.map((r) => (
            <li key={r.date}>
              <button
                className={`shifts-row${r.id === current ? ' shifts-row-on' : ''}`}
                aria-current={r.id === current}
                onClick={() => onPick(r.id)}
              >
                <span className="shifts-top">
                  <b>{r.date}</b>
                  {r.label && <span className="shifts-tag">{r.label}</span>}
                  <span className="muted tnum">{r.night.reads} reads</span>
                </span>
                <Bar night={r.night} />
                <small className="muted">{summary(r.night)}</small>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </>
  )
}
