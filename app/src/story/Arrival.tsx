import { useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react'
import { useNight } from '../app/useCases'
import { SeverityIcon } from '../components/Chip'
import { Check } from '../components/Icons'
import { Mark } from '../components/Mark'
import { cases } from '../data/cases'
import { night as lastNight, resident } from '../data/people'
import { easeInOut } from './timeline'
import { useFit } from './useFit'
import './Workstation.css'
import './Night.css'
import './Arrive.css'

export type Phase = 'away' | 'locked' | 'accepted' | 'desktop'
export type Toast = 'off' | 'open' | 'pill'

export interface ArrivalState {
  phase: Phase
  toast: Toast
  snooze: number | null
  choosing: boolean
  minutes: number
  /** Bumped each time the toast opens, so its bar grows in again. */
  opened: number
  /** Dims the workstation around the toast. */
  focus: boolean
}

const snoozes = [
  { label: '5 min', minutes: 5 },
  { label: '20 min', minutes: 20 },
  { label: '1 hour', minutes: 60 },
]
const defaultSnooze = 1
const goodCalls = cases.filter((c) => c.goodCall).length

export const arrivalStart: ArrivalState = {
  phase: 'away',
  toast: 'off',
  snooze: null,
  choosing: false,
  minutes: 18 * 60 + 2,
  opened: 0,
  focus: false,
}

export const openToast = (s: ArrivalState): ArrivalState => ({ ...s, toast: 'open', choosing: false, opened: s.opened + 1 })

/** How long the reader shows "Badge accepted", then the worklist sits before the toast. */
export const acceptMs = 1300
export const toastMs = 1000

const tonight = [
  ['5:41 PM', 'CT head', 'Fall'],
  ['5:48 PM', 'XR chest', 'Cough'],
  ['5:53 PM', 'CT A/P', 'Abdominal pain'],
  ['5:58 PM', 'XR ankle', 'Inversion injury'],
  ['6:01 PM', 'CT c-spine', 'MVC'],
  ['6:02 PM', 'XR wrist', 'FOOSH'],
]

const clock = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')}`

interface Props {
  s: ArrivalState
  set: Dispatch<SetStateAction<ArrivalState>>
  stage: RefObject<HTMLElement | null>
  /** Advance from badge to toast on timers. Off while a script drives the steps. */
  auto: boolean
  out?: boolean
  onReview: () => void
}

/** The locked reading-room workstation at the next shift: badge in, worklist loads, the Debrief toast slides in. */
export function Arrival({ s, set, stage, auto, out, onReview }: Props) {
  const { counts, queue } = useNight()
  const scale = useFit(stage, 1120, 790)
  const ffwd = useRef(0)

  useEffect(() => () => cancelAnimationFrame(ffwd.current), [])

  useEffect(() => {
    if (!auto) return
    if (s.phase === 'accepted') {
      const t = setTimeout(() => set((x) => ({ ...x, phase: 'desktop' })), acceptMs)
      return () => clearTimeout(t)
    }
    if (s.phase === 'desktop' && s.toast === 'off') {
      const t = setTimeout(() => set(openToast), toastMs)
      return () => clearTimeout(t)
    }
  }, [auto, s.phase, s.toast, set])

  const badge = () => set((x) => (x.phase === 'locked' ? { ...x, phase: 'accepted' } : x))
  const pick = (i: number) => set((x) => ({ ...x, snooze: i, choosing: false, toast: 'pill' }))

  /** The pill stands in for the snooze timer: pressing it runs the clock forward and the toast comes back. */
  const fastForward = () => {
    if (s.toast !== 'pill' || ffwd.current) return
    const from = s.minutes
    const by = snoozes[s.snooze ?? defaultSnooze]!.minutes
    const t0 = performance.now()
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 1100)
      set((x) => ({ ...x, minutes: from + Math.round(easeInOut(p) * by) }))
      if (p < 1) ffwd.current = requestAnimationFrame(step)
      else {
        ffwd.current = 0
        set(openToast)
      }
    }
    ffwd.current = requestAnimationFrame(step)
  }

  const locked = s.phase !== 'desktop'
  const parts = [
    [counts.agree, 'agree'],
    [counts.minor, 'minor'],
    [counts.major, 'major'],
  ] as const

  return (
    <div
      className={`ar-view${s.phase === 'away' ? ' ar-view-away' : ''}${locked ? '' : ' ar-full'}${s.focus && s.toast === 'open' ? ' ar-focus' : ''}${out ? ' ar-view-out' : ''}`}
    >
      <div className="ar-rig" style={{ transform: `translate(-50%, -50%) scale(${locked ? scale : 1})` }}>
        <section className="ws ar-ws">
          <div className="ws-bar">
            <b>PACS</b>
            {locked ? (
              <span>Reading room 2 · Locked</span>
            ) : (
              <>
                <span>Signed in · {resident.role}</span>
                <span className="ws-bar-list">Evening worklist</span>
              </>
            )}
            <span className="ws-clock tnum">Tue Dec 1 · {clock(s.minutes)} PM</span>
          </div>
          <div className="ar-screen">
            <div className="ar-desk-ui" inert={locked}>
              <div className="wl ar-wl">
                {!locked &&
                  tonight.map(([time, exam, why], i) => (
                    <div key={time} className="wl-row" style={{ animationDelay: `${i * 50}ms` }}>
                      <span className="tnum">{time}</span>
                      <b>{exam}</b>
                      <small>{why}</small>
                      <em>Unread</em>
                    </div>
                  ))}
              </div>
              <div className="ar-viewer">No study open</div>

              <div
                className={`ar-toast${s.toast === 'open' ? ' ar-toast-on' : ''}`}
                inert={s.toast !== 'open'}
                role="status"
                data-ar="toast"
              >
                <header className="ar-toast-head">
                  <Mark size={22} />
                  <b>Debrief</b>
                  <span>now</span>
                </header>
                <p className="ar-from">From your shift · {lastNight} overnight</p>
                <div className="home-bar" aria-hidden key={s.opened}>
                  {parts.map(([n, k]) => n > 0 && <i key={k} className={`bar-${k}`} style={{ flex: n }} />)}
                </div>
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
                {goodCalls > 0 && (
                  <p className="ar-good">
                    {goodCalls} good call{goodCalls > 1 ? 's' : ''}
                  </p>
                )}
                <div className={`ar-actions${s.choosing ? ' ar-choosing' : ''}`}>
                  <div className="ar-main" inert={s.choosing}>
                    <button className="primary" onClick={onReview} data-ar="review">
                      Review {queue.length} changes <span className="ar-est">5 min</span>
                    </button>
                    <button className="secondary" onClick={() => set((x) => ({ ...x, choosing: true }))} data-ar="snooze">
                      Snooze
                    </button>
                  </div>
                  <div className="ar-snooze" inert={!s.choosing}>
                    {snoozes.map((o, i) => (
                      <button key={o.label} className="secondary" onClick={() => pick(i)} data-ar={`snooze-${i}`}>
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                className={`ar-pill${s.toast === 'pill' ? ' ar-pill-on' : ''}`}
                onClick={fastForward}
                inert={s.toast !== 'pill'}
                data-ar="pill"
              >
                <Mark size={18} />
                <span>
                  <b>Debrief</b> · {queue.length} changes · in {snoozes[s.snooze ?? defaultSnooze]!.label}
                </span>
              </button>
            </div>

            <div className={`ar-lock${locked ? '' : ' ar-lock-off'}`} inert={!locked}>
              <div className="ar-lock-date">Tuesday, December 1</div>
              <div className="ar-lock-time tnum">{clock(s.minutes)}</div>
              <div className={`ar-lock-status${s.phase === 'accepted' ? ' ar-accepted' : ''}`}>
                <span className="ar-prompt">Tap badge to sign in</span>
                <span className="ar-ok">
                  <i>
                    <Check />
                  </i>
                  Badge accepted
                </span>
              </div>
            </div>
          </div>
        </section>
        <div className="ar-stand" aria-hidden />
        <div className="ar-desk">
          <button
            className={`ar-badge${s.phase === 'accepted' ? ' ar-badge-tap' : ''}`}
            onClick={badge}
            aria-label="Tap badge"
            data-ar="badge"
          >
            <i className="ar-slot" />
            <i className="av" />
            <b>Radiology</b>
            <small>{resident.role}</small>
          </button>
          <button
            className={`ar-reader${s.phase === 'accepted' || s.phase === 'desktop' ? ' ar-reader-ok' : ''}`}
            onClick={badge}
            aria-label="Badge reader"
            tabIndex={-1}
          >
            <i className="ar-led" />
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M8 8.5a5 5 0 0 1 0 7M11.5 6a8.5 8.5 0 0 1 0 12M15 3.5a12 12 0 0 1 0 17" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}
