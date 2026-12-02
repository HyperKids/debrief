const common = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

export const ArrowRight = () => (
  <svg viewBox="0 0 18 18" {...common}>
    <path d="M4 9h10M10 5l4 4-4 4" />
  </svg>
)

export const ArrowLeft = () => (
  <svg viewBox="0 0 18 18" {...common}>
    <path d="M14 9H4M8 5L4 9l4 4" />
  </svg>
)

export const Check = () => (
  <svg viewBox="0 0 18 18" {...common} strokeWidth={2.4}>
    <path d="M4 9.5l3.5 3.5L14 5.5" />
  </svg>
)

export const Chevron = () => (
  <svg viewBox="0 0 18 18" {...common}>
    <path d="M6 4l5 5-5 5" />
  </svg>
)

export const Close = () => (
  <svg viewBox="0 0 18 18" {...common}>
    <path d="M4.5 4.5l9 9M13.5 4.5l-9 9" />
  </svg>
)

export const Play = () => (
  <svg viewBox="0 0 18 18" fill="currentColor" aria-hidden>
    <path d="M5 3.5v11l9-5.5z" />
  </svg>
)

export const Pause = () => (
  <svg viewBox="0 0 18 18" fill="currentColor" aria-hidden>
    <rect x="4.5" y="3.5" width="3" height="11" rx="1" />
    <rect x="10.5" y="3.5" width="3" height="11" rx="1" />
  </svg>
)

export const Replay = () => (
  <svg viewBox="0 0 18 18" {...common}>
    <path d="M3.5 9a5.5 5.5 0 1 0 1.8-4.1M3.5 3.5v3.5H7" />
  </svg>
)

export const History = () => (
  <svg viewBox="0 0 18 18" {...common}>
    <path d="M3 9a6 6 0 1 0 1.8-4.3M3 3.5v3h3M9 6v3.2l2 1.3" />
  </svg>
)

export const Face = () => (
  <svg viewBox="0 0 24 24" {...common} strokeWidth={1.7}>
    <path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3m0 8v3a2 2 0 0 1-2 2h-3M3 16v3a2 2 0 0 0 2 2h3" />
    <path d="M8 9v1m8-1v1m-4-1v4h-1m-2 3a4.5 4.5 0 0 0 6 0" />
  </svg>
)
