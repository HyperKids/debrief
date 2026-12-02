import type { ReactNode } from 'react'
import type { Severity } from '../data/cases'
import './Chip.css'

export type Kind = Severity | 'great' | 'flagged'

const label: Record<Kind, string> = {
  major: 'Major',
  minor: 'Minor',
  style: 'Wording',
  agree: 'Agree',
  great: 'Good call',
  flagged: 'Flagged',
}

const shape: Record<Kind, ReactNode> = {
  major: <path d="M6 1.2 11.2 10.4H.8z" />,
  minor: <path d="M6 1 11 6 6 11 1 6z" />,
  style: <rect x="1.8" y="1.8" width="8.4" height="8.4" rx="1.6" />,
  agree: <path d="M2.2 6.3 4.8 8.9 9.8 3.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />,
  great: <path d="M6 .8l1.6 3.3 3.6.5-2.6 2.5.6 3.6L6 9l-3.2 1.7.6-3.6L.8 4.6l3.6-.5z" />,
  flagged: <path d="M2.5 11V1.5h6.8L8 4l1.3 2.5H3.8V11z" />,
}

/** Severity as color plus a distinct shape, so it reads without color. */
export function SeverityIcon({ kind }: { kind: Kind }) {
  return (
    <svg className={`sev sev-${kind}`} viewBox="0 0 12 12" fill="currentColor" aria-hidden>
      {shape[kind]}
    </svg>
  )
}

export function Chip({ kind, text }: { kind: Kind; text?: string }) {
  return (
    <span className={`chip chip-${kind}`}>
      <SeverityIcon kind={kind} />
      {text ?? label[kind]}
    </span>
  )
}
