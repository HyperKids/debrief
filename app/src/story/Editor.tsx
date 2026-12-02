import { Fragment, useEffect, useLayoutEffect, useRef } from 'react'
import type { Report, Segment } from '../data/reports'

export interface Typing {
  /** Index of the change being typed; changes before it are done. */
  index: number
  chars: number
}

export const attestation = 'I have personally reviewed the images and agree with the report as amended.'

/**
 * The attending's report editor: prelim text, with their edits typing in one phrase at a time. `fold` closes the
 * report down to the substantive edits, with a gap for each run of text in between.
 */
export function Editor({ report, typing, signed, spot, fold, attest, scrollTo }: {
  report: Report
  typing: Typing
  signed: boolean
  spot: boolean
  fold: boolean
  attest: boolean
  scrollTo: (el: HTMLElement, top: number, ms: number) => void
}) {
  const doc = useRef<HTMLDivElement>(null)
  const folded = useRef(false)
  useEffect(() => {
    const el = doc.current
    const caret = el?.querySelector<HTMLElement>('.ed-caret')
    if (!el || !caret) return
    const top = clampScroll(el, caret.offsetTop - el.clientHeight * 0.45)
    const distance = Math.abs(top - el.scrollTop)
    if (distance > 4) scrollTo(el, top, Math.min(900, 360 + distance * 1.5))
  }, [typing.index, typing.chars, scrollTo])
  useEffect(() => {
    const el = doc.current
    if (el && attest) scrollTo(el, el.scrollHeight - el.clientHeight, 500)
  }, [attest, scrollTo])
  useLayoutEffect(() => {
    const el = doc.current
    if (!el || fold === folded.current) return
    folded.current = fold
    const kept = [...el.querySelectorAll<HTMLElement>('.ed-keep')]
    const before = kept.map((k) => k.getBoundingClientRect())
    el.classList.toggle('ed-fold', fold)
    el.scrollTop = 0
    if (!fold || !before.length) return
    // The kept passages glide from where they sat in the full report to their place in the folded one.
    const scale = el.getBoundingClientRect().width / el.offsetWidth || 1
    kept.forEach((k, i) => {
      const after = k.getBoundingClientRect()
      k.style.transition = 'none'
      k.style.transform = `translateY(${(before[i]!.top - after.top) / scale}px)`
    })
    void el.offsetHeight
    kept.forEach((k) => {
      k.style.transition = ''
      k.style.transform = ''
    })
  }, [fold])

  const keep = [
    ...report.flatMap((s) => [false, ...s.lines.flatMap((l) => l.map((x) => typeof x !== 'string' && !x.style))]),
    attest,
  ]
  const first = keep.indexOf(true)
  const last = keep.lastIndexOf(true)
  const gapAt = (u: number) => !keep[u] && keep[u - 1] === true && u > first && u < last
  let u = 0
  let n = 0
  const unit = () => {
    const at = u++
    return { gap: gapAt(at) && <span className="ed-gap">…</span>, cls: keep[at] ? 'ed-keep' : 'ed-out' }
  }
  return (
    <div className="ed-doc" ref={doc}>
      {report.map((s) => {
        const h = unit()
        return (
          <div key={s.heading}>
            {h.gap}
            <h4 className={h.cls}>{s.heading.toUpperCase()}</h4>
            {s.lines.map((line, i) => (
              <p key={i}>
                {line.map((seg, j) => {
                  const { gap, cls } = unit()
                  if (typeof seg === 'string') return <Fragment key={j}>{gap}<span className={cls}>{seg}</span></Fragment>
                  const k = n++
                  return <Fragment key={j}>{gap}<Change seg={seg} k={k} cls={cls} typing={typing} signed={signed} spot={spot} /></Fragment>
                })}
              </p>
            ))}
          </div>
        )
      })}
      {attest && <p className="ed-keep ed-attest">{attestation}</p>}
    </div>
  )
}

const clampScroll = (el: HTMLElement, top: number) => Math.max(0, Math.min(top, el.scrollHeight - el.clientHeight))

/** A change as unchanged edges around the characters that differ, so a renumber marks one digit. */
export function split(seg: Exclude<Segment, string>) {
  const a = seg.prelim ?? ''
  const b = seg.final ?? ''
  let pre = 0
  while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++
  let post = 0
  while (post < a.length - pre && post < b.length - pre && a[a.length - 1 - post] === b[b.length - 1 - post]) post++
  return { pre: a.slice(0, pre), del: a.slice(pre, a.length - post), ins: b.slice(pre, b.length - post), post: a.slice(a.length - post) }
}

function Change({ seg, k, cls, typing, signed, spot }: {
  seg: Exclude<Segment, string>; k: number; cls: string; typing: Typing; signed: boolean; spot: boolean
}) {
  if (signed) return seg.final ? <span className={cls}>{seg.final}</span> : null
  if (k > typing.index) return seg.prelim ? <span className={cls}>{seg.prelim}</span> : null
  const { pre, del, ins, post } = split(seg)
  const done = k < typing.index
  const selecting = !done && typing.chars < 0
  const shown = done ? ins : ins.slice(0, Math.max(0, typing.chars))
  if (!pre && !post && !del && !shown && !selecting) return null
  return (
    <span className={spot && done && !seg.style ? `${cls} ed-hit` : cls}>
      {pre}
      {del && <del className={selecting ? 'ed-sel' : undefined}>{del}</del>}
      {shown && <ins>{shown}</ins>}
      {!done && <i className="ed-caret" />}
      {post}
    </span>
  )
}

export function countChanges(report: Report): number {
  return report.reduce((n, s) => n + s.lines.reduce((m, l) => m + l.filter((x) => typeof x !== 'string').length, 0), 0)
}

export function changeAt(report: Report, index: number): Exclude<Segment, string> | undefined {
  let n = 0
  for (const s of report) for (const l of s.lines) for (const x of l) if (typeof x !== 'string') if (n++ === index) return x
  return undefined
}
