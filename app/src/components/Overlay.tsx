import type { Arrow, Flag } from '../data/cases'

/** The attending's arrow and the resident's flag, drawn in slice pixel space over a 512 px image. */
export function Overlay({ arrow, flag, opacity, draw }: { arrow?: Arrow; flag?: Flag; opacity: number; draw?: boolean }) {
  return (
    <svg className="overlay" viewBox="0 0 512 512" preserveAspectRatio="xMidYMid meet" style={{ opacity }} aria-hidden>
      {arrow && <ArrowPath arrow={arrow} draw={draw} />}
      {flag && (
        <circle className="flag" cx={flag.center[0]} cy={flag.center[1]} r={flag.radius} pathLength={1} />
      )}
    </svg>
  )
}

function ArrowPath({ arrow, draw }: { arrow: Arrow; draw?: boolean }) {
  const [x0, y0] = arrow.tail
  const [x1, y1] = arrow.tip
  const a = Math.atan2(y1 - y0, x1 - x0)
  const head = 14
  const hx = (d: number) => (x1 - Math.cos(a + d) * head).toFixed(1)
  const hy = (d: number) => (y1 - Math.sin(a + d) * head).toFixed(1)
  const d = `M${x0} ${y0}L${x1} ${y1}M${hx(0.5)} ${hy(0.5)}L${x1} ${y1}L${hx(-0.5)} ${hy(-0.5)}`
  return <path className={draw ? 'ann draw' : 'ann'} d={d} pathLength={1} />
}
