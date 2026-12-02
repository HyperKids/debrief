import type { KeyImage } from '../data/cases'
import { sliceUrl } from '../data/images'
import { Overlay } from './Overlay'
import './KeyThumb.css'

/** A small crop of the key slice, centered on the arrow tip, with the arrow drawn on it. */
export function KeyThumb({ k, width, height, zoom = 0.4 }: { k: KeyImage; width: number; height: number; zoom?: number }) {
  const size = 512 * zoom
  const [cx, cy] = k.arrow?.tip ?? k.flag?.center ?? [256, 256]
  const clamp = (v: number, min: number) => Math.min(0, Math.max(min, v))
  const left = clamp(width / 2 - cx * zoom, width - size)
  const top = clamp(height / 2 - cy * zoom, height - size)
  const box = { width: size, height: size, left, top }
  return (
    <div className="keythumb" style={{ width, height }}>
      <img src={sliceUrl(k.stack, k.stack.windows[0]!, k.slice)} decoding="async" alt="" style={box} />
      <div className="keythumb-ov" style={box}>
        <Overlay arrow={k.arrow} flag={k.flag} opacity={1} />
      </div>
    </div>
  )
}
