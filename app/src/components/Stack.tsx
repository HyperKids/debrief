import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { Arrow, Flag } from '../data/cases'
import { getLoaded, loadImage, preloadLater, preloadStack, sliceUrl, type Stack as StackData, type Window } from '../data/images'
import { Replay } from './Icons'
import { Overlay } from './Overlay'
import './Stack.css'

interface Props {
  stack: StackData
  slice: number
  onSlice: (n: number) => void
  window: Window
  onWindow?: (w: Window) => void
  keySlice?: number
  arrow?: Arrow
  flag?: Flag
  title: string
  interactive?: boolean
  onSwipe?: (dir: 1 | -1) => void
  className?: string
  /** Animates the arrow in on mount. Off when the caller draws it frame by frame. */
  drawArrow?: boolean
  preload?: boolean
  imageUrl?: string
}

const PX_PER_SLICE = 4
const WHEEL_PER_SLICE = 24
const FADE = [1, 0.55, 0.25]

export function Stack({
  stack,
  slice,
  onSlice,
  window: win,
  onWindow,
  keySlice,
  arrow,
  flag,
  title,
  interactive = true,
  onSwipe,
  className = '',
  drawArrow = true,
  preload = true,
  imageUrl,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const url = imageUrl ?? sliceUrl(stack, win, slice)
  const latest = useRef(url)
  const [drawn, setDrawn] = useState<StackData | null>(null)
  const onSliceRef = useRef(onSlice)
  useEffect(() => {
    onSliceRef.current = onSlice
  })

  const first = useRef(slice)
  useEffect(() => {
    if (!preload) return
    const from = first.current
    void preloadStack(stack, from, 8, [win]).then(
      () => preloadLater(stack, from),
      (error) => console.error('Could not preload stack', error),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stack, preload])

  useLayoutEffect(() => {
    latest.current = url
    const draw = (img: HTMLImageElement) => {
      if (latest.current !== url) return
      canvas.current?.getContext('2d')?.drawImage(img, 0, 0, 512, 512)
      setDrawn(stack)
    }
    const ready = getLoaded(url)
    if (ready) draw(ready)
    else void loadImage(url).then(draw, (error) => console.error('Could not draw slice', error))
  }, [url, stack])

  const count = stack.count
  const clamp = (n: number) => Math.max(0, Math.min(count - 1, n))
  const sliceRef = useRef(slice)
  useEffect(() => {
    sliceRef.current = slice
  })

  useEffect(() => {
    const el = frame.current
    if (!el || !interactive) return
    let acc = 0
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      acc += e.deltaY
      const steps = Math.trunc(acc / WHEEL_PER_SLICE)
      if (steps) {
        acc -= steps * WHEEL_PER_SLICE
        onSliceRef.current(Math.max(0, Math.min(count - 1, sliceRef.current + steps)))
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [interactive, count])

  const gesture = useRef<{ x: number; y: number; slice: number; mode?: 'scroll' | 'swipe' } | null>(null)

  const down = (e: ReactPointerEvent) => {
    if (!interactive) return
    e.currentTarget.setPointerCapture(e.pointerId)
    gesture.current = { x: e.clientX, y: e.clientY, slice }
  }
  const move = (e: ReactPointerEvent) => {
    const g = gesture.current
    if (!g) return
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    if (!g.mode && Math.hypot(dx, dy) > 8) g.mode = Math.abs(dx) > Math.abs(dy) && onSwipe ? 'swipe' : 'scroll'
    if (g.mode === 'scroll') onSlice(clamp(g.slice + Math.round(dy / PX_PER_SLICE)))
  }
  const up = (e: ReactPointerEvent) => {
    const g = gesture.current
    gesture.current = null
    if (g?.mode === 'swipe') {
      const dx = e.clientX - g.x
      if (Math.abs(dx) > 50) onSwipe?.(dx < 0 ? 1 : -1)
    }
  }

  const track = useRef<HTMLDivElement>(null)
  const slide = (e: ReactPointerEvent) => {
    const r = track.current?.getBoundingClientRect()
    if (!r) return
    const f = (e.clientY - r.top) / r.height
    onSlice(clamp(Math.round(f * (stack.count - 1))))
  }

  const dist = keySlice === undefined ? 0 : Math.abs(slice - keySlice)
  const opacity = FADE[dist] ?? 0

  return (
    <div className={`stack ${className}`}>
      <div
        ref={frame}
        className="stack-frame"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <canvas ref={canvas} width={512} height={512} />
        {drawn === stack && <Overlay arrow={arrow} flag={flag} opacity={opacity} draw={drawArrow} />}
      </div>
      <div className="hud hud-tl">
        {title}
        <br />
        {stack.series} · {stack.thickness}
      </div>
      <div className="hud hud-tr">
        Im {slice + 1} / {stack.count}
      </div>
      {interactive && stack.windows.length > 1 && (
        <div className="hud-seg" role="group" aria-label="Window">
          {stack.windows.map((w) => (
            <button key={w.key} aria-pressed={w.key === win.key} onClick={() => onWindow?.(w)}>
              {w.label}
            </button>
          ))}
        </div>
      )}
      {interactive && stack.count > 1 && keySlice !== undefined && (
        <button
          className={`hud-key${slice === keySlice ? ' hud-key-on' : ''}`}
          onClick={() => onSlice(keySlice)}
          aria-label="Back to key image"
          title="Back to key image"
        >
          <Replay />
        </button>
      )}
      {interactive && stack.count > 1 && (
        <div
          ref={track}
          className="stack-track"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            slide(e)
          }}
          onPointerMove={(e) => e.buttons && slide(e)}
          role="slider"
          aria-label="Slice"
          aria-valuemin={1}
          aria-valuemax={stack.count}
          aria-valuenow={slice + 1}
        >
          <i style={{ top: `${(slice / (stack.count - 1)) * 100}%` }} />
        </div>
      )}
    </div>
  )
}
