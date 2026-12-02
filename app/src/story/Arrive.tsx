import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Pause, Play, Replay } from '../components/Icons'
import { hero } from '../data/cases'
import { chestStack, loadImage, preloadStack, sliceUrl } from '../data/images'
import { go } from '../router'
import { store } from '../store'
import { Arrival, arrivalStart, type ArrivalState } from './Arrival'
import { Stopped, timeline } from './timeline'
import './Demo.css'

type Mode = 'play' | 'paused' | 'explore'

function find(stage: HTMLElement | null, sel: string): HTMLElement | null {
  for (const el of stage?.querySelectorAll<HTMLElement>(sel) ?? []) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return el
  }
  return null
}

export function Arrive() {
  const [s, setS] = useState(arrivalStart)
  const [leaving, setLeaving] = useState(false)
  const [mode, setMode] = useState<Mode>('play')
  const [cardOn, setCardOn] = useState(true)
  const [run, setRun] = useState(0)
  const stage = useRef<HTMLElement>(null)
  const cursor = useRef<HTMLDivElement>(null)
  const cursorY = useRef<HTMLDivElement>(null)
  const modeRef = useRef<Mode>('play')
  const snap = useRef<ArrivalState>(s)
  const stop = useRef<() => void>(() => undefined)

  useLayoutEffect(() => {
    snap.current = s
  })

  const setModeBoth = useCallback((m: Mode) => {
    modeRef.current = m
    setMode(m)
  }, [])

  useEffect(() => {
    store.reset()
    void preloadStack(chestStack, hero.key!.slice, 2).catch(() => undefined)
    return () => stop.current()
  }, [])

  const review = () => {
    if (leaving) return
    setLeaving(true)
    const key = sliceUrl(chestStack, chestStack.windows[0]!, hero.key!.slice)
    const wait = new Promise((r) => setTimeout(r, 520))
    void Promise.all([wait, loadImage(key).catch(() => undefined)]).then(() => go(`app/case/${hero.id}`))
  }

  const clearOverlays = useCallback(() => {
    cursor.current?.classList.remove('demo-cursor-on', 'demo-cursor-tap', 'demo-cursor-press', 'demo-cursor-seed')
    setCardOn(false)
  }, [])

  const play = useCallback(() => {
    stop.current()
    setModeBoth('play')
    const reduced = false as boolean // Always animate, even with Reduce Motion on
    const phone = matchMedia('(max-width: 760px)').matches
    const clockline = timeline(() => (modeRef.current === 'play' ? 1 : 0), () => undefined)
    const { sleep } = clockline
    stop.current = clockline.stop

    const c = () => cursor.current!
    const at = { x: 0, y: 0 }
    const glide = (x: number, y: number, ms: number) => {
      c().style.setProperty('--glide', `${ms}ms`)
      c().style.transform = `translateX(${x}px)`
      cursorY.current!.style.transform = `translateY(${y}px)`
      Object.assign(at, { x, y })
    }
    const hide = () => c().classList.remove('demo-cursor-on', 'demo-cursor-press')
    const tap = async (sel: string) => {
      const el = find(stage.current, sel)
      if (!el) return
      const b = el.getBoundingClientRect()
      const x = b.left + b.width / 2
      const y = b.top + b.height / 2
      if (!c().classList.contains('demo-cursor-on')) {
        c().classList.add('demo-cursor-seed')
        const reach = phone ? 0.5 : 1
        glide(x + (x < innerWidth * 0.6 ? 150 : -150) * reach, y + (y < innerHeight * 0.7 ? 120 : -120) * reach, 0)
        await sleep(32)
        c().classList.remove('demo-cursor-seed')
        c().classList.add('demo-cursor-on')
      }
      const ms = reduced ? 120 : Math.round(Math.min(1000, Math.max(560, 400 + Math.hypot(x - at.x, y - at.y) * 0.9)))
      glide(x, y, ms)
      await sleep(ms + (reduced ? 0 : 180))
      c().classList.add('demo-cursor-press', 'demo-cursor-tap')
      await sleep(100)
      el.click()
      await sleep(110)
      c().classList.remove('demo-cursor-press')
      await sleep(reduced ? 0 : 320)
      hide()
      await sleep(reduced ? 0 : 240)
      c().classList.remove('demo-cursor-tap')
    }
    const until = async (ok: (x: ArrivalState) => boolean) => {
      while (!ok(snap.current)) await sleep(80)
    }

    void (async () => {
      try {
        if (snap.current.phase === 'away') {
          await sleep(2000)
          setS((x) => ({ ...x, phase: 'locked' }))
          setCardOn(false)
          await sleep(1000)
        }
        if (snap.current.phase === 'locked') await tap('[data-ar=badge]')
        await until((x) => x.toast === 'open')
        await sleep(3000)
        await tap('[data-ar=review]')
      } catch (e) {
        if (!(e instanceof Stopped)) throw e
      }
    })()
  }, [setModeBoth])

  useEffect(() => {
    const id = requestAnimationFrame(play)
    return () => cancelAnimationFrame(id)
  }, [play, run])

  const replay = () => {
    stop.current()
    clearOverlays()
    store.reset()
    setS(arrivalStart)
    setLeaving(false)
    setCardOn(true)
    setRun((n) => n + 1)
  }

  const takeOver = (e: { isTrusted: boolean }) => {
    if (!e.isTrusted || modeRef.current === 'explore') return
    stop.current()
    clearOverlays()
    setModeBoth('explore')
    if (snap.current.phase === 'away') setS((x) => ({ ...x, phase: 'locked' }))
  }

  const toggle = useCallback(() => {
    if (modeRef.current === 'play') setModeBoth('paused')
    else if (modeRef.current === 'paused') setModeBoth('play')
    else play()
  }, [play, setModeBoth])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ') return
      e.preventDefault()
      toggle()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [toggle])

  const progress = leaving
    ? 1
    : s.phase === 'away'
      ? 0
      : s.phase !== 'desktop' || s.toast === 'off'
        ? 0.2
        : s.toast === 'pill'
          ? 0.6
          : s.snooze === null
            ? 0.4
            : 0.8

  return (
    <div className={`demo ar ar-${mode}`} data-ch="2">
      <main className="demo-stage" ref={stage} onPointerDownCapture={takeOver} onWheelCapture={takeOver}>
        <Arrival key={run} s={s} set={setS} stage={stage} auto out={leaving} onReview={review} />
      </main>

      <footer className="demo-bar">
        <button className="demo-pp" onClick={toggle} aria-label={mode === 'play' ? 'Pause' : 'Play'}>
          {mode === 'play' ? <Pause /> : <Play />}
        </button>
        <div className="demo-chapters">
          <button style={{ flex: 1 }} onClick={replay} aria-current>
            <span className="demo-track">
              <i className="ar-fill" style={{ transform: `scaleX(${progress})` }} />
            </span>
            <span className="demo-ch-label">
              <b>6 PM</b> <span>Next shift</span>
            </span>
          </button>
        </div>
        <button className="demo-skip" onClick={replay}>
          <Replay /> Replay
        </button>
      </footer>

      <div className={`demo-card${cardOn && s.phase === 'away' ? ' demo-card-on' : ''}`}>
        <b>6 PM</b>
        <span>Your next night shift starts.</span>
      </div>
      <div className="demo-cursor" ref={cursor} aria-hidden="true">
        <div className="demo-cursor-y" ref={cursorY}>
          <i className="demo-ripple" />
          <span className="demo-pointer">
            <svg viewBox="0 0 32 36">
              <path d="M1 1L1 28L8.7 21.3L14 33L19.2 30.6L13.9 19L24 18Z" />
            </svg>
          </span>
        </div>
      </div>
    </div>
  )
}
