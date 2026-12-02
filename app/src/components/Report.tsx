import type { ReactNode } from 'react'
import type { Report as ReportData, Segment } from '../data/reports'
import './Report.css'

type Mode = 'tracked' | 'prelim' | 'final'

/** `compact` keeps only edited lines, with one dimmed line of context either side. */
export function Report({ report, mode = 'tracked', compact, wordContext }: { report: ReportData; mode?: Mode; compact?: boolean; wordContext?: number }) {
  if (compact) return <Compact report={report} />
  return (
    <div className="report">
      {report.map((s) => (
        <section key={s.heading}>
          <h4>{s.heading}</h4>
          {s.lines.map((line, i) => (
            <p key={i}>{line.map((seg, j) => render(seg, mode, j === 0, j, wordContext))}</p>
          ))}
        </section>
      ))}
    </div>
  )
}

const CONTEXT = 1

type Item = { key: string; heading: string } | { key: string; line: Segment[] }

function Compact({ report }: { report: ReportData }) {
  const items: Item[] = report.flatMap((s) => [
    { key: s.heading, heading: s.heading },
    ...s.lines.map((line, i) => ({ key: `${s.heading}-${i}`, line })),
  ])
  const edited = items.flatMap((it, i) => ('line' in it && it.line.some((seg) => typeof seg !== 'string') ? [i] : []))
  const distance = (i: number) => Math.min(...edited.map((e) => Math.abs(e - i)))

  const out: ReactNode[] = []
  let last = -1
  items.forEach((it, i) => {
    const d = distance(i)
    if (d > CONTEXT) return
    if (i > last + 1) out.push(<p key={`gap-${i}`} className="report-gap" aria-hidden>…</p>)
    last = i
    const cls = d ? 'report-ctx' : undefined
    out.push(
      'heading' in it ? (
        <h4 key={it.key} className={cls}>{it.heading}</h4>
      ) : (
        <p key={it.key} className={cls}>{it.line.map((seg, j) => render(seg, 'tracked', j === 0, j))}</p>
      ),
    )
  })
  if (last < items.length - 1) out.push(<p key="gap-end" className="report-gap" aria-hidden>…</p>)
  return <div className="report report-compact">{out}</div>
}

function render(seg: Segment, mode: Mode, first: boolean, key: number, wordContext?: number) {
  if (typeof seg === 'string') return <Plain key={key} text={seg} label={first} />
  if (mode === 'prelim') return seg.prelim ? <Plain key={key} text={seg.prelim} label={first} /> : null
  if (mode === 'final') return seg.final ? <Plain key={key} text={seg.final} label={first} /> : null
  return (
    <span key={key} className={seg.style ? 'chg chg-style' : 'chg'}>
      {words(seg.prelim ?? '', seg.final ?? '', wordContext)}
      {seg.style && <small>style</small>}
    </span>
  )
}

/** Word-level diff: shared words stay plain, removed words are struck, added words are marked. */
function words(a: string, b: string, context?: number) {
  const x = a ? a.split(' ') : []
  const y = b ? b.split(' ') : []
  const lcs = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0))
  for (let i = x.length - 1; i >= 0; i--)
    for (let j = y.length - 1; j >= 0; j--)
      lcs[i]![j] = x[i] === y[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!)

  const runs: { kind: 'same' | 'del' | 'ins'; text: string[] }[] = []
  const push = (kind: 'same' | 'del' | 'ins', w: string) => {
    const r = runs[runs.length - 1]
    if (r?.kind === kind) r.text.push(w)
    else runs.push({ kind, text: [w] })
  }
  let i = 0
  let j = 0
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) {
      push('same', x[i++]!)
      j++
    } else if (i < x.length && (j === y.length || lcs[i + 1]![j]! >= lcs[i]![j + 1]!)) push('del', x[i++]!)
    else push('ins', y[j++]!)
  }
  return runs.map((r, k) => {
    let terms = r.text
    if (r.kind === 'same' && context !== undefined) {
      const start = k > 0 ? r.text.slice(0, context) : []
      const end = k < runs.length - 1 ? r.text.slice(-context) : []
      if (terms.length > start.length + end.length) terms = [...start, '…', ...end]
    }
    const text = terms.join(' ')
    if (r.kind === 'del') return <del key={k}>{text}</del>
    if (r.kind === 'ins') return <ins key={k}>{text}</ins>
    return <span key={k}>{text}</span>
  }).flatMap((el, k) => (k < runs.length - 1 ? [el, ' '] : [el]))
}

const LABEL = /^([A-Z][^:.]{1,40}):\s*(.*)$/

function Plain({ text, label }: { text: string; label: boolean }) {
  const m = label ? LABEL.exec(text) : null
  if (!m) return <span>{text}</span>
  return (
    <span>
      <b>{m[1]}:</b> {m[2]}
    </span>
  )
}
