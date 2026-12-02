import './Mark.css'

export function Mark({ size = 20 }: { size?: number }) {
  return (
    <span
      className="mark"
      style={{ width: size, height: size, borderRadius: size * 0.3, padding: `0 ${size * 0.2}px`, gap: size * 0.14 }}
      aria-hidden
    >
      <i />
      <i />
      <i />
    </span>
  )
}
