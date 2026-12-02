import { useState, type ReactNode, type RefObject } from 'react'
import { Chip } from '../components/Chip'
import { Check } from '../components/Icons'
import { KeyThumb } from '../components/KeyThumb'
import { Mark } from '../components/Mark'
import { Stack } from '../components/Stack'
import { hero, tagLabel, type Arrow, type Tag } from '../data/cases'
import { chestStack, type Window } from '../data/images'
import { nextShift } from '../data/people'
import { total } from '../data/worklist'
import { store, useStore } from '../store'
import { Editor, type Typing } from './Editor'
import { useFit } from './useFit'
import './Workstation.css'
import './Morning.css'

export interface MorningState {
  slice: number
  /** How far the arrow is drawn, 0 to 1. */
  arrow: number
  typing: Typing
  /** The edits that change management are marked. */
  spot: boolean
  /** Everything but the marked edits and the draft fades back. */
  focus: boolean
  /** The report closes down to the marked edits. */
  fold: boolean
  /** The attestation macro has been inserted. */
  attest: boolean
  /** Debrief's draft is showing under the report. */
  note: boolean
  signed: boolean
  /** Reads co-signed so far this morning. */
  cosigned: number
}

export const morningStart: MorningState = {
  slice: 0, arrow: 0, typing: { index: -1, chars: -1 }, spot: false, focus: false, fold: false, attest: false, note: false, signed: false, cosigned: 0,
}

interface Feedback {
  note: string
  tag: Tag
  onNote: (note: string) => void
  onTag: (tag: Tag) => void
}

interface Manual extends Feedback {
  worklist: ReactNode
  onSlice: (slice: number) => void
}

interface Props {
  manual?: Manual
  s: MorningState
  stage: RefObject<HTMLElement | null>
  onSign: () => void
  onAttest: () => void
  scrollTo: (el: HTMLElement, top: number, ms: number) => void
}

/**
 * The arrow as a PACS user draws it: the head lands on the finding, then the tail is dragged out on a slightly
 * wandering path, so the arrow swings around before settling.
 */
function drawn(arrow: Arrow, p: number): Arrow {
  const [tx, ty] = arrow.tip
  const angle = Math.atan2(arrow.tail[1] - ty, arrow.tail[0] - tx)
  const q = Math.min(1, Math.max(0, (p - 0.12) / 0.88))
  const length = Math.max(1.5, Math.hypot(arrow.tail[0] - tx, arrow.tail[1] - ty) * (1 - (1 - q) ** 3))
  const swing = 0.7 * (1 - q) ** 2 * Math.sin(q * 7 + 0.9) - 0.35 * (1 - q) ** 3
  return { tip: arrow.tip, tail: [tx + Math.cos(angle + swing) * length, ty + Math.sin(angle + swing) * length] }
}

/** Clock in the PACS bar: they sign the hero case at 8:14 and each read after takes about a minute. */
function clock(s: MorningState) {
  if (!s.signed) return '8:13 AM'
  const m = 14 + Math.max(0, s.cosigned - 1)
  return `${8 + Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} AM`
}

export function Morning({ s, stage, onSign, onAttest, scrollTo, manual }: Props) {
  const [good, setGood] = useState(false)
  const scale = useFit(stage, 1120, 620)
  const key = hero.key!
  const [win, setWin] = useState<Window>(chestStack.windows[0]!)
  const typing = s.typing.index >= 0 && !s.signed

  return (
    <section className={`ws${s.focus ? ' ws-focus' : ''}${s.fold ? ' ws-fold' : ''}`} style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
      <div className="ws-bar">
        <b>PACS</b>
        <span className="ws-bar-list">Overnight prelims</span>
        {!manual && <span className="ws-count tnum">
          <span className="ws-track"><i style={{ transform: `scaleX(${s.cosigned / total})` }} /></span>
          Co-signed {s.cosigned} of {total}
        </span>}
        <span className="ws-clock tnum">Tue Dec 1 · {clock(s)}</span>
      </div>
      <div className="ws-body morning">
        {manual?.worklist}
        <div className="ws-view">
          <Stack
            className="ws-stack"
            stack={chestStack}
            slice={s.slice}
            onSlice={manual?.onSlice ?? (() => undefined)}
            window={win}
            onWindow={setWin}
            title={hero.short}
            keySlice={s.arrow ? key.slice : undefined}
            arrow={s.arrow ? drawn(key.arrow!, s.arrow) : undefined}
            drawArrow={false}
            interactive={!!manual}
          />
          <div className={`ws-keys${s.arrow >= 1 ? ' ws-keys-on' : ''}`}>
            <KeyThumb k={key} width={64} height={48} zoom={0.3} />
            <span>Key image saved · 8:13 AM</span>
          </div>
        </div>
        <div className={`ed${s.signed ? ' ed-signed' : ''}`}>
          <div className="ed-head">
            <div>
              <h3>{hero.exam}</h3>
              <p>
                {hero.indication} · Prelim {hero.time}
              </p>
            </div>
            <span className={`ed-pill${s.signed ? ' ed-pill-signed' : ''}`}>{s.signed ? 'Final · signed' : 'Prelim'}</span>
          </div>
          <Editor
            report={hero.report}
            typing={s.typing}
            signed={s.signed}
            spot={s.spot}
            fold={s.fold}
            attest={s.attest}
            scrollTo={scrollTo}
          />
          <div className={`ed-note-slot${s.note ? ' ed-note-on' : ''}`} inert={!s.note}>
            <div>
              {manual ? <Note signed={s.signed} {...manual} manual /> : <StoryNote signed={s.signed} />}
            </div>
          </div>
          <div className="ed-foot">
            {s.signed ? (
              <span className="ed-status ed-sent" key="sent">
                <Check /> {manual ? 'Feedback sent, ready at the resident’s next shift' : `Feedback sent · ready at ${nextShift}`}
              </span>
            ) : (
              <span className="ed-status">
                <i className={typing && !manual ? 'ed-mic' : 'ed-mic ed-mic-idle'} />
                {manual ? 'Ready to sign' : typing ? 'Editing' : 'Reading'}
              </span>
            )}
            {!s.signed && (
              <button className={good ? 'ed-macro ed-good ed-good-on' : 'ed-macro ed-good'} aria-pressed={good} onClick={() => setGood((g) => !g)}>
                {good && <Check />}Good call
              </button>
            )}
            {!s.signed && (
              <button className="ed-macro" data-demo="attest" onClick={onAttest} disabled={s.attest || !s.note}>
                Attestation
              </button>
            )}
            <button className="ed-sign" data-demo="sign" onClick={onSign} disabled={s.signed || !s.note}>
              {s.signed && <Check />}
              {s.signed ? 'Signed' : 'Sign'}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

const choices: Tag[] = ['major', 'minor', 'great']
const hint: Record<Tag, string> = { major: 'Changes management', minor: 'Report it next time', great: 'Worth saying' }

/** Debrief's draft for the resident, editable until they sign. */
function StoryNote({ signed }: { signed: boolean }) {
  const s = useStore()
  const severity: Tag = s.great[hero.id] ? 'great' : (s.severity[hero.id] ?? hero.severity) === 'minor' ? 'minor' : 'major'
  return <Note signed={signed} note={s.note[hero.id] ?? ''} tag={severity} onNote={(note) => store.setNote(hero.id, note)} onTag={(tag) => store.setTag(hero.id, tag)} />
}

function Note({ signed, note, tag: severity, onNote, onTag, manual }: Feedback & { signed: boolean; manual?: boolean }) {
  const [menu, setMenu] = useState(false)

  return (
    <div className="ed-note" data-demo="note">
      <div className="ed-note-head">
        <b>Resident feedback</b>
        <span className="ed-auto">
          <Mark size={13} /> Auto-drafted
        </span>
        <div className="ed-sev">
          <button
            className={`chip chip-${severity === 'great' ? 'agree' : severity}`}
            onClick={() => setMenu((v) => !v)}
            disabled={signed}
            aria-expanded={menu}
            aria-haspopup="menu"
          >
            {tagLabel[severity]}
            {!signed && ' ▾'}
          </button>
          {menu && <button className="ed-menu-out" aria-label="Close menu" onClick={() => setMenu(false)} />}
          {menu && (
            <div className="ed-menu" role="menu">
              {(manual ? choices.slice(0, 2) : choices).map((k) => (
                <button
                  key={k}
                  role="menuitemradio"
                  aria-checked={k === severity}
                  onClick={() => {
                    onTag(k)
                    setMenu(false)
                  }}
                >
                  <Chip kind={k} />
                  <small>{hint[k]}</small>
                  {k === severity && <Check />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <textarea
        value={note}
        onChange={(e) => onNote(e.target.value)}
        readOnly={signed}
        aria-label="Resident feedback"
        rows={3}
      />
    </div>
  )
}
