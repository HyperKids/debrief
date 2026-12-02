import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AllReports, allReportsLabel, SignedStudy } from '../app/AllReports'
import { CaseView } from '../app/CaseView'
import type { Night as ResidentNight } from '../app/useCases'
import { Chip } from '../components/Chip'
import { ArrowRight, Check, Replay } from '../components/Icons'
import { Mark } from '../components/Mark'
import { Report } from '../components/Report'
import { StudyImage } from '../components/StudyImage'
import { cases, followed, goodCall, hero, type Case, type Tag } from '../data/cases'
import { loadImage, preloadStack } from '../data/images'
import { go } from '../router'
import { studies, total, type StudyRow } from '../data/worklist'
import { countChanges } from '../story/Editor'
import { Morning, morningStart } from '../story/Morning'
import qr from './app-qr.webp'
import './Tour.css'

const steps = ['Night', 'Sign-off', 'Next login', 'Phone']
const followUps = cases.filter((c) => c.followed)
const firstStudy = studies.find((row) => row.c === followed)!
const nightReads = [firstStudy, ...studies.filter((row) => row !== firstStudy)]
const changeCount = countChanges(hero.report)
const scrollReport = (el: HTMLElement, top: number) => { el.scrollTop = top }

interface Feedback {
  note: string
  tag: Tag
}

export function Tour() {
  const [step, setStep] = useState(0)
  const [flags, setFlags] = useState<string[]>([])
  const [feedback, setFeedback] = useState<Feedback>()
  const [praised, setPraised] = useState(false)

  useEffect(() => {
    const stacks = new Map(studies.flatMap(({ key }) => key ? [[key.stack, key.slice] as const] : []))
    const images = new Set(studies.flatMap(({ image }) => image ? [image] : []))
    void Promise.all([
      loadImage(qr),
      ...[...images].map(loadImage),
      ...Array.from(stacks, ([stack, slice]) => preloadStack(stack, slice)),
    ]).catch((error) => console.error('Could not preload walkthrough images', error))
  }, [])

  const move = (to: number) => {
    if (to === step || to < 0 || to >= steps.length) return
    if (to === 0) setFlags([])
    if (to <= 1) {
      setFeedback(undefined)
      setPraised(false)
    }
    setStep(to)
    window.scrollTo(0, 0)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], [role="slider"], [role="menu"]')) return
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
      event.preventDefault()
      move(step + (event.key === 'ArrowRight' ? 1 : -1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const toggleFlag = (id: string) => {
    setFlags((current) => current.includes(id) ? current.filter((flag) => flag !== id) : [...current, id])
  }

  return (
    <div className="tour">
      <header className="tour-bar">
        <button className="tour-brand" aria-label="Debrief home" onClick={() => go('')}><Mark size={20} /> <span className="tour-brand-label">Debrief</span></button>
        <nav aria-label="Walkthrough steps">
          {steps.map((label, i) => (
            <button key={label} aria-current={step === i ? 'step' : undefined} onClick={() => move(i)}>
              <span>{i + 1}</span> {label}
            </button>
          ))}
        </nav>
        <button className="tour-next" aria-label={step === 3 ? 'Restart walkthrough' : undefined} onClick={() => move(step === 3 ? 0 : step + 1)}>
          {step === 3 ? <>Restart <Replay /></> : <>Next <ArrowRight /></>}
        </button>
      </header>
      <div className="tour-stage" key={step}>
        {step === 0 && <Night flags={flags} onFlag={toggleFlag} />}
        {step === 1 && <SignOff signed={!!feedback} onSign={setFeedback} praised={praised} onPraise={() => setPraised(true)} />}
        {step === 2 && <NextShift flags={flags} feedback={feedback} praised={praised} />}
      </div>
      <Phone on={step === 3} />
    </div>
  )
}

function Workstation({ label, time, toolbar, children }: { label: string; time: string; toolbar?: ReactNode; children: ReactNode }) {
  return (
    <section className="tour-pacs" aria-label={label}>
      <header className="ws-bar">
        <b>PACS</b>
        <span>{label}</span>
        {toolbar}
        <time className="ws-clock tnum">{time}</time>
      </header>
      <div className="tour-pacs-body">{children}</div>
    </section>
  )
}

function Night({ flags, onFlag }: { flags: string[]; onFlag: (id: string) => void }) {
  const [selected, setSelected] = useState(firstStudy)
  const [notice, setNotice] = useState('')
  const toggleFlag = (c: Case) => {
    onFlag(c.id)
    setNotice(flags.includes(c.id) ? 'Flag removed' : 'Debrief will show you the final read')
  }
  const flagButton = (c: Case, toolbar = false) => (
    <button
      className={`tour-flag${flags.includes(c.id) ? ' tour-flag-on' : ''}`}
      aria-label={toolbar ? undefined : `Flag ${c.short} for follow-up`}
      aria-pressed={flags.includes(c.id)}
      onClick={() => toggleFlag(c)}
    >
      {toolbar ? <><Mark size={15} /> {flags.includes(c.id) ? 'Flagged for follow-up' : 'Flag for follow-up'}</> : flags.includes(c.id) ? '⚑ Flagged' : '⚐ Flag'}
    </button>
  )

  return (
    <Workstation label="Night worklist" time="6:59 AM" toolbar={selected.c?.followed && flagButton(selected.c, true)}>
      <aside className="tour-list">
        <h2>Overnight prelims</h2>
        {nightReads.map((row) => (
          <div className="tour-row" key={row.index} data-active={row === selected}>
            <button className="tour-study" data-study={row.caseId ?? row.index} aria-pressed={row === selected}
              onClick={() => { setSelected(row); setNotice('') }}>
              <b>{row.exam}</b>
              <small>{row.time} · {row.indication}</small>
            </button>
            {row.c?.followed && flagButton(row.c)}
          </div>
        ))}
      </aside>
      <div className="tour-view"><StudyImage key={selected.index} image={selected.key} title={selected.exam} /></div>
      <aside className="tour-report">
        <h2>Preliminary report</h2>
        <h3>{selected.exam}</h3>
        <p className="muted">{selected.indication}</p>
        <Report report={selected.report} mode="prelim" />
      </aside>
      {notice && <div className="tour-toast" role="status"><Mark size={18} /> {notice}</div>}
    </Workstation>
  )
}

function SignOff({ signed, onSign, praised, onPraise }: {
  signed: boolean
  onSign: (feedback: Feedback) => void
  praised: boolean
  onPraise: () => void
}) {
  const stage = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState(hero)
  const [slice, setSlice] = useState(hero.key!.slice)
  const [attest, setAttest] = useState(false)
  const [note, setNote] = useState(hero.note ?? '')
  const [tag, setTag] = useState<Tag>('major')
  const worklist = (
    <aside className="tour-list">
      <h2>Overnight prelims</h2>
      {[hero, goodCall].map((c) => (
        <div className="tour-row" key={c.id} data-active={c === selected}>
          <button className="tour-study" aria-pressed={c === selected} onClick={() => setSelected(c)}>
            <b>{c.short}</b>
            <small>{c.time} · {c.indication}</small>
          </button>
          {c === hero && signed && <span className="tour-positive">Signed</span>}
          {c === goodCall && praised && <span className="tour-positive"><Check /> Good call</span>}
        </div>
      ))}
    </aside>
  )
  return (
    <div className="tour-signoff" ref={stage}>
      {selected === hero ? (
        <Morning stage={stage}
          s={{ ...morningStart, slice, arrow: 1, typing: { index: changeCount, chars: 0 }, attest, note: true, signed }}
          onSign={() => onSign({ note, tag })} onAttest={() => setAttest(true)} scrollTo={scrollReport}
          manual={{ worklist, onSlice: setSlice, note, tag, onNote: setNote, onTag: setTag }} />
      ) : (
        <Workstation label="Morning sign-off" time={goodCall.signed}>
          {worklist}
          <div className="tour-view"><StudyImage image={goodCall.key} title={goodCall.short} /></div>
          <aside className="tour-report">
            <h2>Final report</h2>
            <h3>{goodCall.exam}</h3>
            <p className="muted">{goodCall.indication}</p>
            <Report report={goodCall.report} mode="final" />
            <div className="tour-report-foot">
              {praised && <span className="tour-positive" role="status"><Check /> Good call sent</span>}
              <button className="tour-praise" aria-pressed={praised} disabled={praised} onClick={onPraise}>
                {praised && <Check />} Good call
              </button>
            </div>
          </aside>
        </Workstation>
      )}
    </div>
  )
}

function NextShift({ flags, feedback, praised }: { flags: string[]; feedback?: Feedback; praised: boolean }) {
  const [current, setCurrent] = useState<Case>()
  const [showReports, setShowReports] = useState(false)
  const [study, setStudy] = useState<StudyRow>()
  const [desktop, setDesktop] = useState(() => matchMedia('(min-width: 900px)').matches)
  useEffect(() => {
    const media = matchMedia('(min-width: 900px)')
    const update = () => setDesktop(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const flagged = followUps.filter((c) => flags.includes(c.id))
  const night: ResidentNight = {
    reads: total,
    queue: [],
    counts: { major: Number(feedback?.tag === 'major'), minor: Number(feedback?.tag === 'minor'), style: 0, agree: total - Number(!!feedback) },
    great: praised ? [goodCall] : [],
    followed: flagged,
    severityOf: (c) => c === hero ? feedback?.tag === 'minor' ? 'minor' : 'major' : c.severity,
    noteOf: (c) => c === hero ? feedback?.note : c === goodCall ? c.goodCall : undefined,
  }

  const selected = study?.c ?? current
  const back = () => {
    setStudy(undefined)
    setCurrent(undefined)
  }

  return (
    <Workstation label="Next shift worklist" time="6:00 PM">
      <aside className={showReports ? 'tour-list tour-all' : 'tour-list'} hidden={showReports && !!study && !desktop}>
        {showReports ? (
          <AllReports night={night} selected={study?.index} onOpen={setStudy}
            onBack={() => { setShowReports(false); back() }} />
        ) : (
          <>
            <h2>Last night</h2>
            {feedback && (
              <div className="tour-row" data-active={current === hero}>
                <button className="tour-study" onClick={() => setCurrent(hero)}>
                  <b>{hero.short}</b><small>{hero.change}</small>
                </button>
              </div>
            )}
            {flagged.length > 0 && (
              <>
                <h2>Flagged results</h2>
                {flagged.map((c) => (
                  <div key={c.id} className="tour-row" data-active={current === c}>
                    <button className="tour-study" onClick={() => setCurrent(c)}>
                      <b>{c.short}</b><small>{c.outcome}</small>
                    </button>
                  </div>
                ))}
              </>
            )}
            {praised && (
              <div className="tour-row" data-active={current === goodCall}>
                <button className="tour-study" onClick={() => setCurrent(goodCall)}>
                  <b>{goodCall.short}</b><small>Good call</small>
                </button>
              </div>
            )}
            <button className="tour-study tour-all-link" onClick={() => { back(); setShowReports(true) }}><b>{allReportsLabel}</b></button>
          </>
        )}
      </aside>
      {selected ? (
        <div className={`tour-review ra-embedded${desktop ? ' ra-desktop' : ''}`}>
          <CaseView key={selected.id} c={selected} night={night} desktop={desktop} readOnly localEdits
            onBackLabel={showReports ? 'Back to all reports' : undefined}
            onHome={back} onOpen={setCurrent} onDone={back} />
        </div>
      ) : study ? (
        <SignedStudy key={study.index} row={study} onBack={back} />
      ) : showReports ? (
        <div className="tour-arrival tour-all-empty"><p className="muted">Pick a report.</p></div>
      ) : (
        <div className="tour-arrival">
          <section className="tour-prompt">
            <header><Mark size={21} /> <b>Debrief</b></header>
            <h2>Overnight review</h2>
            {feedback && <Chip kind={feedback.tag} />}
            <p>{feedback ? 'Your attending sent feedback.' : 'No feedback signed yet.'}</p>
            {(feedback || flagged.length > 0 || praised) && (
              <button className="primary" onClick={() => setCurrent(feedback ? hero : flagged[0] ?? goodCall)}>
                Review <ArrowRight />
              </button>
            )}
          </section>
        </div>
      )}
    </Workstation>
  )
}

function Phone({ on }: { on: boolean }) {
  return (
    <section className={on ? 'tour-phone' : 'tour-phone tour-phone-off'} aria-hidden={!on} inert={!on}>
      <div className="tour-phone-frame">
        <iframe title="Resident app phone preview" src={`${import.meta.env.BASE_URL}app`} />
      </div>
      <div className="tour-phone-link">
        <Mark size={28} />
        <h1>Also on your phone</h1>
        <a href="https://debrief.iyk.gg/app">
          <img width={152} height={152} src={qr} alt="Scan to open the resident app" />
          <span>debrief.iyk.gg/app</span>
        </a>
      </div>
    </section>
  )
}
