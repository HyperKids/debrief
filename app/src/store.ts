import { useSyncExternalStore } from 'react'
import { cases, type Severity, type Tag } from './data/cases'

/** What the attending decided on each Debrief sheet, and what the resident has done since. */
export interface State {
  sent: Record<string, boolean>
  severity: Record<string, Severity>
  note: Record<string, string>
  change: Record<string, string>
  great: Record<string, boolean>
  reviewed: Record<string, boolean>
  asked: Record<string, string>
  followed: boolean
  /** The resident keeps report edits open or closed from case to case. */
  edits: boolean
}

const initial: State = {
  sent: Object.fromEntries(cases.map((c) => [c.id, true])),
  severity: Object.fromEntries(cases.map((c) => [c.id, c.severity])),
  note: Object.fromEntries(cases.filter((c) => c.note ?? c.goodCall).map((c) => [c.id, (c.note ?? c.goodCall)!])),
  great: Object.fromEntries(cases.map((c) => [c.id, !!c.goodCall])),
  change: {},
  reviewed: {},
  asked: {},
  followed: true,
  edits: true,
}

let state = initial
const listeners = new Set<() => void>()

function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export const store = {
  signFeedback: (id: string, severity: Severity, note: string, change: string) => set({
    severity: { ...state.severity, [id]: severity },
    note: { ...state.note, [id]: note },
    change: { ...state.change, [id]: change },
    sent: { ...state.sent, [id]: severity === 'major' || severity === 'minor' },
    great: { ...state.great, [id]: false },
    reviewed: { ...state.reviewed, [id]: false },
  }),
  setSent: (id: string, sent: boolean) => set({ sent: { ...state.sent, [id]: sent } }),
  setSeverity: (id: string, severity: Severity) => set({ severity: { ...state.severity, [id]: severity } }),
  /** A good call is a tag like Major or Minor; picking either clears it. */
  setTag: (id: string, tag: Tag) =>
    set({
      great: { ...state.great, [id]: tag === 'great' },
      severity: tag === 'great' ? state.severity : { ...state.severity, [id]: tag },
    }),
  setNote: (id: string, note: string) => set({ note: { ...state.note, [id]: note } }),
  setReviewed: (id: string) => set({ reviewed: { ...state.reviewed, [id]: true } }),
  setAsked: (id: string, text: string) => set({ asked: { ...state.asked, [id]: text } }),
  setFollowed: (followed: boolean) => set({ followed }),
  setEdits: (edits: boolean) => set({ edits }),
  resetReview: () => set({ reviewed: {}, asked: {} }),
  reset: () => set(initial),
}

export function useStore(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}
