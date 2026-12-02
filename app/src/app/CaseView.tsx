import { useEffect, useRef, useState, type TouchEvent } from 'react'
import { Chip } from '../components/Chip'
import { ArrowLeft, ArrowRight, Check, Chevron } from '../components/Icons'
import { Report } from '../components/Report'
import { Stack } from '../components/Stack'
import type { Case } from '../data/cases'
import { store, useStore } from '../store'
import { AskSheet } from './AskSheet'
import type { Night } from './useCases'
import './CaseView.css'

interface Props {
  c: Case
  night: Night
  desktop: boolean
  /** Which way the case slides in: from the next case (1), the previous one (-1), or neither (0). */
  enter?: 1 | -1 | 0
  /** An earlier shift, already reviewed. */
  readOnly?: boolean
  localEdits?: boolean
  onBackLabel?: string
  onHome: () => void
  onOpen: (c: Case) => void
  onDone: () => void
}

export function CaseView({ c, night, desktop, enter = 0, readOnly, localEdits, onBackLabel, onHome, onOpen, onDone }: Props) {
  const s = useStore()
  const severity = night.severityOf(c)
  const note = night.noteOf(c)
  const great = night.great.includes(c)
  const hasEdits = c.report.some((section) => section.lines.some((line) => line.some((segment) => typeof segment !== 'string')))
  const index = night.queue.indexOf(c)
  const inQueue = index >= 0
  const prev = inQueue ? night.queue[index - 1] : undefined
  const next = inQueue ? night.queue[index + 1] : undefined

  const [slice, setSlice] = useState(c.key?.slice ?? 0)
  const [win, setWin] = useState(c.key?.stack.windows[0])
  const [editsOpen, setEditsOpen] = useState(true)
  const showEdits = localEdits ? editsOpen : s.edits
  const toggleEdits = () => localEdits ? setEditsOpen(!showEdits) : store.setEdits(!showEdits)
  const [report, setReport] = useState(false)
  const [full, setFull] = useState(false)
  const [ask, setAsk] = useState(false)

  const unread = (x: Case) => x.id !== c.id && !s.reviewed[x.id]
  const after = night.queue.slice(index + 1).find(unread) ?? night.queue.find(unread)
  const gotItLabel = !inQueue ? 'Got it, back to list' : after ? 'Got it, next case' : 'Got it, all done'
  const gotIt = () => {
    store.setReviewed(c.id)
    if (!inQueue) onHome()
    else if (after) onOpen(after)
    else onDone()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches('textarea, input')) return
      if (e.key === 'ArrowRight' && next) onOpen(next)
      else if (e.key === 'ArrowLeft' && prev) onOpen(prev)
      else if (e.key === 'ArrowUp' && c.key) setSlice((n) => Math.max(0, n - 1))
      else if (e.key === 'ArrowDown' && c.key) setSlice((n) => Math.min(c.key!.stack.count - 1, n + 1))
      else if (e.key === 'Escape') {
        setReport(false)
        setAsk(false)
      } else return
      e.preventDefault()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [c, next, prev, onOpen])

  const swipe = (dir: 1 | -1) => {
    const to = dir === 1 ? next : prev
    if (to) onOpen(to)
  }
  const touch = useRef<{ x: number; y: number } | null>(null)
  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0]
    touch.current = t ? { x: t.clientX, y: t.clientY } : null
  }
  const onTouchEnd = (e: TouchEvent) => {
    const t = e.changedTouches[0]
    const start = touch.current
    touch.current = null
    if (!t || !start) return
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) swipe(dx < 0 ? 1 : -1)
  }

  const head = (
    <div className="cv-rhead">
      <b>Report</b>
      <span className="muted">Final · {c.signed}</span>
    </div>
  )
  const legend = (
    <div className="cv-legend">
      <del>removed</del>
      <ins>added</ins>
      <span>style</span>
    </div>
  )
  const edits = (onFull: () => void) => (
    <section className={`cv-edits${showEdits ? ' cv-edits-open' : ''}`}>
      <button className="cv-edits-head" onClick={toggleEdits} aria-expanded={showEdits} data-demo="edits">
        <b>Report edits</b>
        <span className="muted">Final · {c.signed}</span>
        <Chevron />
      </button>
      <div className="cv-edits-body" inert={!showEdits}>
        <div>
          <Report report={c.report} compact />
          <button className="cv-diff-more" onClick={onFull}>
            Full report <ArrowRight />
          </button>
        </div>
      </div>
    </section>
  )
  const fullReport = (
    <div className="cv-full">
      {head}
      {hasEdits && legend}
      <Report report={c.report} mode={hasEdits ? 'tracked' : 'final'} />
    </div>
  )

  return (
    <main className={`cv cv-enter-${enter === 1 ? 'next' : enter === -1 ? 'prev' : 'up'}`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className="cv-scroll">
      <div className="cv-center">
        <header className="cv-head">
          {!desktop && (
            <button className="cv-back" onClick={onHome} aria-label={onBackLabel ?? 'Back'}>
              <ArrowLeft />
            </button>
          )}
          <div className="cv-title">
            <b>{c.exam}</b>
            <span className="muted tnum">
              {c.time} · {c.indication}
            </span>
            <span className="cv-pt tnum">
              <span>
                {c.patient.age} {c.patient.sex}
              </span>
              <span>MRN {c.patient.mrn}</span>
              <span>Acc {c.patient.acc}</span>
            </span>
          </div>
          {inQueue && (
            <span className="cv-count tnum">
              {index + 1} of {night.queue.length}
            </span>
          )}
        </header>

        {c.key && win ? (
          <Stack
            className="cv-stack"
            stack={c.key.stack}
            slice={slice}
            onSlice={setSlice}
            window={win}
            onWindow={setWin}
            keySlice={c.key.slice}
            arrow={c.key.arrow}
            flag={c.key.flag}
            title={c.short}
            onSwipe={inQueue ? swipe : undefined}
          />
        ) : (
          <div className="cv-noimg">Image unavailable</div>
        )}
        {c.key && <span className="credit cv-credit">SIIM Hackathon Dataset · CC BY 3.0</span>}

        <section className="cv-panel">
          <div className="cv-change">
            {c.followed ? (
              <Chip kind="flagged" />
            ) : great ? (
              <Chip kind="great" />
            ) : (
              <Chip kind={severity} />
            )}
            <h2>{c.outcome ?? c.change}</h2>
          </div>
          {c.followed && <p className="muted cv-flagged">You flagged: {c.change}</p>}
          {note && (
            <div className="cv-note">
              <p>{note}</p>
              <small className="muted">Your attending</small>
            </div>
          )}
          <p className="cv-signed muted tnum">
            Signed {c.signed} · prelim {c.time}
          </p>
          {s.asked[c.id] && <p className="cv-asked">You asked: {s.asked[c.id]}</p>}
          {!desktop && (hasEdits ? edits(() => setReport(true)) : fullReport)}
          {!readOnly && (
            <div className="cv-actions">
              <button className="primary" onClick={gotIt} data-demo="gotit">
                {s.reviewed[c.id] ? <Check /> : null}
                {gotItLabel}
              </button>
              <button className="secondary" onClick={() => setAsk(true)}>
                Ask your attending
              </button>
            </div>
          )}
          {inQueue && (
            <nav className="cv-nav">
              <button disabled={!prev} onClick={() => prev && onOpen(prev)}>
                <ArrowLeft /> Previous
              </button>
              <span className="tnum muted">
                {index + 1} of {night.queue.length}
              </span>
              <button disabled={!next} onClick={() => next && onOpen(next)}>
                Next <ArrowRight />
              </button>
            </nav>
          )}
        </section>
      </div>
      {desktop && (
        <aside className="cv-report">
          {!hasEdits ? fullReport : full ? (
            <>
              <button className="cv-less" onClick={() => setFull(false)}>
                Edits only
              </button>
              {fullReport}
            </>
          ) : (
            edits(() => setFull(true))
          )}
        </aside>
      )}
      </div>

      {!desktop && (
        <>
          <div className={`scrim${report ? ' scrim-on' : ''}`} onClick={() => setReport(false)} />
          <div className={`sheet${report ? ' sheet-open' : ''}`} aria-hidden={!report}>
            <div className="sheet-top">
              <button className="sheet-grab" onClick={() => setReport(false)} aria-label="Close report">
                <i />
              </button>
              <button className="sheet-x" onClick={() => setReport(false)} data-demo="report-close">
                Close
              </button>
            </div>
            <div className="sheet-body">{fullReport}</div>
          </div>
        </>
      )}
      {ask && <AskSheet c={c} onClose={() => setAsk(false)} />}
    </main>
  )
}
