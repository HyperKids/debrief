import { cases, type Case, type Severity } from '../data/cases'
import type { Shift } from '../data/past'
import { total } from '../data/worklist'
import { useStore } from '../store'

export interface Night {
  reads: number
  /** Changed cases the attending sent, major first. */
  queue: Case[]
  counts: Record<Severity, number>
  great: Case[]
  followed: Case[]
  severityOf: (c: Case) => Severity
  noteOf: (c: Case) => string | undefined
}

const rank: Record<Severity, number> = { major: 0, minor: 1, style: 2, agree: 3 }
const changed = (s: Severity) => s === 'major' || s === 'minor'

interface Source {
  cases: Case[]
  reads: number
  severityOf: Night['severityOf']
  noteOf: Night['noteOf']
  isGreat: (c: Case) => boolean
  isSent: (c: Case) => boolean
  followed: Case[]
}

function build({ cases, reads, severityOf, noteOf, isGreat, isSent, followed }: Source): Night {
  const graded = cases.filter((c) => changed(severityOf(c)) && !isGreat(c))
  const counts: Record<Severity, number> = { major: 0, minor: 0, style: 0, agree: reads - graded.length }
  for (const c of graded) counts[severityOf(c)]++
  const queue = graded.filter(isSent).sort((a, b) => rank[severityOf(a)] - rank[severityOf(b)])
  const great = cases.filter((c) => isGreat(c) && isSent(c))
  return { reads, queue, counts, great, followed, severityOf, noteOf }
}

/** The night as the resident sees it: only what was sent, with the attending's final severity. */
export function useNight(): Night {
  const s = useStore()
  return build({
    cases: cases.map((c) => s.change[c.id] === undefined ? c : { ...c, change: s.change[c.id] }),
    reads: total,
    severityOf: (c) => s.severity[c.id] ?? c.severity,
    noteOf: (c) => s.note[c.id],
    isGreat: (c) => !!s.great[c.id],
    isSent: (c) => s.sent[c.id] !== false,
    followed: s.followed ? cases.filter((c) => c.followed) : [],
  })
}

/** An earlier night, already reviewed. */
export function shiftNight(shift: Shift): Night {
  return build({
    cases: shift.cases,
    reads: shift.reads,
    severityOf: (c) => c.severity,
    noteOf: (c) => c.note ?? c.goodCall,
    isGreat: (c) => !!c.goodCall,
    isSent: () => true,
    followed: shift.cases.filter((c) => c.followed),
  })
}
