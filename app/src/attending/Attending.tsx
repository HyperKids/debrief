import { useRef, useState } from 'react'
import { Check } from '../components/Icons'
import { KeyThumb } from '../components/KeyThumb'
import { Mark } from '../components/Mark'
import { cases, hero, tagLabel, type Severity, type Tag } from '../data/cases'
import { text } from '../data/reports'
import { nextDay, nextShift } from '../data/people'
import { go } from '../router'
import { store, useStore } from '../store'
import './Attending.css'

const tags: Tag[] = ['major', 'minor', 'great']
const items = cases.filter((c) => c.goodCall || c.severity === 'major' || c.severity === 'minor')

const prelim = hero.report.map((section) => section.heading.toUpperCase() + '\n' + text([section], 'prelim')).join('\n\n')
const example = hero.report.map((section) => section.heading.toUpperCase() + '\n' + text([section], 'final')).join('\n\n')
const severityLabels = { major: 'Major', minor: 'Minor', style: 'Wording', agree: 'No change' }
const liveSeverity: Record<string, Severity> = { major: 'major', minor: 'minor', wording: 'style', none: 'agree' }

interface Draft {
  note: string
  severity: Severity
  change: string
  ms?: number
}

const savedDraft: Draft = { note: hero.note ?? '', severity: hero.severity, change: hero.change ?? '' }

function Finalize({ onSign }: { onSign: (draft: Draft) => void }) {
  const [final, setFinal] = useState(prelim)
  const [draft, setDraft] = useState<Draft>()
  const [pending, setPending] = useState(false)
  const [signed, setSigned] = useState(false)
  const inFlight = useRef(false)

  function editReport(value: string) {
    setFinal(value)
    setDraft(undefined)
  }

  async function draftFeedback() {
    if (inFlight.current) return
    inFlight.current = true
    setPending(true)
    try {
      const response = await fetch('/api/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exam: hero.exam, indication: hero.indication, prelim, final }),
        signal: AbortSignal.timeout(10_000),
      })
      const data = response.ok ? await response.json() : null
      if (data?.source === 'live' && Object.hasOwn(liveSeverity, data.severity) &&
        typeof data.feedback === 'string' && typeof data.change === 'string' && Number.isFinite(data.ms)) {
        setDraft({ note: data.feedback, severity: liveSeverity[data.severity]!, change: data.change, ms: data.ms })
      } else {
        setDraft(savedDraft)
      }
    } catch {
      setDraft(savedDraft)
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  return (
    <section className="at-finalize" aria-labelledby="at-exam">
      <header className="at-case-head">
        <div>
          <h1 id="at-exam">{hero.exam}</h1>
          <p>{hero.indication} · Prelim {hero.time}</p>
        </div>
        <span className="at-badge">{signed ? 'Final · signed' : 'Prelim'}</span>
      </header>
      <div className="at-editor">
        <div className="at-report">
          <div className="at-field-head">
            <label htmlFor="at-report">Final report</label>
            <button className="at-example" disabled={pending || signed} onClick={() => editReport(example)}>
              Use the example edit
            </button>
          </div>
          <textarea id="at-report" value={final} readOnly={pending || signed}
            onChange={(event) => editReport(event.target.value)} spellCheck={false} />
        </div>
        <div className="at-feedback">
          <div className="at-field-head">
            <label htmlFor="at-feedback">Resident feedback</label>
            <span className="at-draft-status" role="status">
              {pending ? 'Drafting…' : draft && (
                <span className={draft.ms === undefined ? 'at-badge' : 'at-badge at-live'}>
                  {draft.ms === undefined ? 'Saved draft' : `Drafted live · ${(draft.ms / 1000).toFixed(1)} s`}
                </span>
              )}
            </span>
          </div>
          {draft?.change && <p className="at-change">{draft.change}</p>}
          <textarea id="at-feedback" value={draft?.note ?? ''}
            placeholder="Draft feedback to review before signing."
            readOnly={!draft || signed}
            onChange={(event) => draft && setDraft({ ...draft, note: event.target.value })} />
          {draft && (
            <div className="at-grade">
              <label htmlFor="at-grade">Severity</label>
              <select id="at-grade" value={draft.severity} disabled={signed}
                onChange={(event) => setDraft({ ...draft, severity: event.target.value as Severity })}>
                {Object.entries(severityLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>
      <footer className="at-actions">
        {signed && <span className="at-status at-status-sent" role="status"><Check /> Report signed</span>}
        {!draft && <button className="at-primary" disabled={pending || !final.trim()} onClick={draftFeedback}>
          Draft feedback
        </button>}
        {draft && !signed && <button className="at-primary" onClick={() => {
          onSign(draft)
          setSigned(true)
        }}>Sign</button>}
      </footer>
    </section>
  )
}

/** The attending's list of what Debrief queued today. Undo or edit anything. */
export function Attending() {
  const s = useStore()
  const [editing, setEditing] = useState<string | null>(null)
  const [signedDraft, setSignedDraft] = useState<Draft>()
  const queued = items.filter((c) => c.id !== hero.id || !signedDraft ||
    s.severity[c.id] === 'major' || s.severity[c.id] === 'minor')
  const sent = queued.filter((c) => s.sent[c.id] !== false).length

  return (
    <div className="at">
      <header className="at-head">
        <button className="at-brand" aria-label="Debrief home" onClick={() => go('')}>
          <Mark /> <b>Debrief</b>
        </button>
        <span className="muted">
          Attending · {nextDay}
        </span>
      </header>
      <Finalize onSign={(draft) => {
        store.signFeedback(hero.id, draft.severity, draft.note, draft.change)
        setSignedDraft(draft)
      }} />
      <div className="at-title">
        <h2>Sent today</h2>
        <span className="muted tnum">
          {sent} of {queued.length} · Resident · {nextShift}
        </span>
      </div>
      <ul className="at-list">
        {queued.map((c) => {
          const tag: Tag = s.great[c.id] ? 'great' : s.severity[c.id] === 'major' ? 'major' : 'minor'
          const isSent = s.sent[c.id] !== false
          return (
            <li key={c.id} className={`at-row${isSent ? '' : ' at-row-off'}`}>
              <div className="at-row-head">
                <span className="tnum muted">{c.time}</span>
                <b>{c.exam}</b>
                <div className="at-sev">
                  {tags.map((k) => (
                    <button
                      key={k}
                      className={k === tag ? `chip chip-${k === 'great' ? 'agree' : k}` : 'chip at-sev-off'}
                      aria-pressed={k === tag}
                      onClick={() => store.setTag(c.id, k)}
                    >
                      {tagLabel[k]}
                    </button>
                  ))}
                </div>
              </div>
              <p className="at-change">{s.change[c.id] ?? c.change}</p>
              <div className="at-note">
                {c.key ? <KeyThumb k={c.key} width={72} height={56} zoom={0.28} /> : <small className="muted">Image unavailable</small>}
                {editing === c.id ? (
                  <textarea
                    autoFocus
                    value={s.note[c.id] ?? ''}
                    onChange={(e) => store.setNote(c.id, e.target.value)}
                    onBlur={() => setEditing(null)}
                    rows={3}
                    aria-label="Note"
                  />
                ) : (
                  <button className="at-note-text" onClick={() => setEditing(c.id)}>
                    {s.note[c.id] || <span className="muted">No note. Tap to add one.</span>}
                  </button>
                )}
              </div>
              <div className="at-foot">
                {isSent ? (
                  <span className="at-status at-status-sent">
                    <Check /> Queued for {nextShift}
                  </span>
                ) : (
                  <span className="at-status">Not sent</span>
                )}
                <button className="at-undo" onClick={() => store.setSent(c.id, !isSent)}>
                  {isSent ? 'Undo' : 'Send'}
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      <footer className="at-footer">
        <button onClick={() => go('story')}>Story</button>
        <button onClick={() => go('app')}>Resident app</button>
        <button onClick={() => go('about')}>About</button>
      </footer>
    </div>
  )
}
