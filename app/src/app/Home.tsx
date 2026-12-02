import type { ReactNode } from 'react'
import { Chip, SeverityIcon } from '../components/Chip'
import { ArrowLeft, Check, Chevron } from '../components/Icons'
import type { Case } from '../data/cases'
import { useStore } from '../store'
import { go } from '../router'
import { allReportsLabel } from './AllReports'
import type { Night } from './useCases'
import './Home.css'

interface Props {
  night: Night
  title: string
  dates: string
  current?: Case
  footer?: ReactNode
  onOpen: (c: Case) => void
  /** Tonight's full worklist, grouped below the changes. */
  onAllReports?: () => void
  /** An earlier shift: read-only, with a way back to the menu. */
  onBack?: () => void
}

export const reviewLabel = (left: number, all: number) =>
  left === all ? `Review ${all} change${all === 1 ? '' : 's'}` : `Continue · ${left} left`

const partsOf = ({ counts }: Night) =>
  [
    [counts.agree, 'agree'],
    [counts.minor, 'minor'],
    [counts.major, 'major'],
  ] as const

export const Bar = ({ night }: { night: Night }) => (
  <div className="home-bar" aria-hidden>
    {partsOf(night).map(([n, k]) => n > 0 && <i key={k} className={`bar-${k}`} style={{ flex: n }} />)}
  </div>
)

function ShiftBar({ night }: { night: Night }) {
  const parts = partsOf(night)
  return (
    <>
      <Bar night={night} />
      <div className="home-counts">
        {parts.map(
          ([n, k]) =>
            n > 0 && (
              <span key={k} className="tnum">
                <SeverityIcon kind={k} /> {n} {k}
              </span>
            ),
        )}
      </div>
    </>
  )
}

export function Home({ night, title, dates, current, footer, onOpen, onAllReports, onBack }: Props) {
  const s = useStore()
  const { queue } = night
  const past = !!onBack
  const left = past ? [] : queue.filter((c) => !s.reviewed[c.id])

  return (
    <div className={`home${past ? ' home-past' : ''}`}>
      {onBack && (
        <button className="home-back" onClick={onBack}>
          <ArrowLeft /> Back to menu
        </button>
      )}
      <section className="home-night" data-demo="summary">
        <div className="home-night-head">
          <h2>{title}</h2>
          <b className="tnum">{night.reads} reads</b>
        </div>
        <ShiftBar night={night} />
        <p className="muted">
          {dates} · Signed by your attending
        </p>
      </section>

      {left[0] && (
        <div className="home-actions">
          <button className="primary" onClick={() => onOpen(left[0]!)} data-demo="start">
            {reviewLabel(left.length, queue.length)}
          </button>
        </div>
      )}

      <section data-demo={past ? undefined : 'changed'}>
        <div className="home-sec">
          <h3>Changed reports</h3>
          {!past && (
            <span className="muted tnum">{left.length ? `${left.length} to review` : 'All reviewed'}</span>
          )}
        </div>
        <ul className="home-list">
          {queue.map((c) => (
            <li key={c.id}>
              <button
                className={`home-row${current?.id === c.id ? ' home-row-on' : ''}`}
                onClick={() => onOpen(c)}
                aria-current={current?.id === c.id}
                data-demo={past ? undefined : `row-${c.id}`}
              >
                <span className="home-row-main">
                  <b>{c.exam}</b>
                  <small>{c.change}</small>
                </span>
                <span className="home-row-meta">
                  <Chip kind={night.severityOf(c)} />
                  <span className="muted tnum">{c.time}</span>
                </span>
                <span className="home-row-side">
                  {s.reviewed[c.id] && !past ? (
                    <i className="home-tick" aria-label="Reviewed">
                      <Check />
                    </i>
                  ) : (
                    <i className="home-chev">
                      <Chevron />
                    </i>
                  )}
                </span>
              </button>
            </li>
          ))}
          {queue.length === 0 && <li className="muted home-none">Nothing changed.</li>}
        </ul>
      </section>

      {night.followed.length > 0 && (
        <section data-demo={past ? undefined : 'flagged'}>
          <div className="home-sec">
            <h3>Your flagged reports</h3>
          </div>
          <ul className="home-list">
            {night.followed.map((c) => (
              <li key={c.id}>
                <button
                  className={`home-row${current?.id === c.id ? ' home-row-on' : ''}`}
                  onClick={() => onOpen(c)}
                  aria-current={current?.id === c.id}
                >
                  <span className="home-row-main">
                    <b>{c.exam}</b>
                    <small>{c.change}</small>
                    <small className="home-row-out">{c.outcome}</small>
                  </span>
                  <span className="home-row-meta">
                    <span className="muted tnum">{c.time}</span>
                  </span>
                  <span className="home-row-side">
                    <i className="home-chev">
                      <Chevron />
                    </i>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {night.great.map((c) => (
        <button
          key={c.id}
          className={`home-good${current?.id === c.id ? ' home-good-on' : ''}`}
          onClick={() => onOpen(c)}
        >
          <Chip kind="great" />
          <p>{night.noteOf(c)}</p>
          <span className="muted">
            {c.exam}, {c.time}
          </span>
        </button>
      ))}

      {onAllReports && <button className="all-link" onClick={onAllReports}><b>{allReportsLabel}</b><Chevron /></button>}

      {footer}
      {!past && (
        <footer className="home-foot">
          <button onClick={() => go('about')}>About</button>
          <button onClick={() => go('attending')}>Attending view</button>
          <button onClick={() => go('story')}>Replay the demo</button>
        </footer>
      )}
    </div>
  )
}
