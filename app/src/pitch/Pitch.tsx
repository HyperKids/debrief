import { useEffect, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { ArrowLeft, ArrowRight } from '../components/Icons'
import { notes } from './notes'
import { loadSlideImages, Slide } from './Slides'
import './Pitch.css'

const count = notes.length
const demoSlide = 7
const valid = (number: unknown): number is number =>
  typeof number === 'number' && Number.isInteger(number) && number >= 1 && number <= count

const readSlide = () => {
  const number = Number(location.hash.slice(1))
  return valid(number) ? number : 1
}

const readNotes = () => new URLSearchParams(location.search).has('notes')

interface StageProps {
  number: number
  demo: Ref<HTMLIFrameElement>
  preview: boolean
  advance: () => void
  sources: ReadonlyMap<string, string>
}

function Stage({ number, demo, preview, advance, sources }: StageProps) {
  const frame = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)

  useLayoutEffect(() => {
    const element = frame.current!
    const resize = () => setScale(Math.min(element.clientWidth / 1920, element.clientHeight / 1080))
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={frame} className="pitch-frame" onClick={preview && number !== demoSlide ? undefined : advance}>
      <div className="pitch-stage" style={{ transform: `scale(${scale})` }}>
        {number !== demoSlide && (
          <div key={number} className="pitch-slide" aria-label={`Slide ${number} of ${count}`}>
            <Slide number={number} sources={sources} />
          </div>
        )}
        <div className="pitch-demo" hidden={number !== demoSlide} aria-label={`Slide ${demoSlide} of ${count}`}>
          <iframe ref={demo} title="Live demo" tabIndex={-1}
            src={`${import.meta.env.BASE_URL}story?present&from=morning&embed`} />
        </div>
      </div>
    </div>
  )
}

let images: ReturnType<typeof loadSlideImages> | undefined

export function Pitch() {
  const [number, setNumber] = useState(readSlide)
  const [showNotes, setShowNotes] = useState(readNotes)
  const [sources, setSources] = useState<ReadonlyMap<string, string>>(() => new Map())
  const root = useRef<HTMLElement>(null)
  const demo = useRef<HTMLIFrameElement>(null)
  const channel = useRef<BroadcastChannel | null>(null)

  function move(next: number, publish = true) {
    if (location.hash !== `#${next}`) history.replaceState(null, '', `#${next}`)
    setNumber(next)
    if (publish) channel.current?.postMessage(next)
  }

  useEffect(() => {
    images ??= loadSlideImages()
    let mounted = true
    void images.then((sources) => {
      if (mounted) setSources(sources)
    }, (error) => {
      images = undefined
      console.error('Could not preload pitch images', error)
    })
    if (!location.hash) history.replaceState(null, '', '#1')

    const sync = new BroadcastChannel('debrief-pitch')
    channel.current = sync
    sync.onmessage = ({ data }) => {
      if (data === 'current') {
        if (!readNotes()) sync.postMessage(readSlide())
      } else if (valid(data)) {
        move(data, false)
      }
    }
    if (readNotes()) sync.postMessage('current')
    else sync.postMessage(readSlide())

    const syncLocation = () => {
      setShowNotes(readNotes())
      move(readSlide())
    }
    addEventListener('hashchange', syncLocation)
    addEventListener('popstate', syncLocation)
    return () => {
      mounted = false
      sync.close()
      channel.current = null
      removeEventListener('hashchange', syncLocation)
      removeEventListener('popstate', syncLocation)
    }
  }, [])

  function sendDemo(message: string) {
    demo.current?.contentWindow?.postMessage(message, location.origin)
  }

  useEffect(() => {
    if (number === demoSlide) sendDemo('activate')
  }, [number])

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== demo.current?.contentWindow || readSlide() !== demoSlide) return
      if (event.data === 'ready') sendDemo('activate')
      else if (event.data === 'done') move(demoSlide + 1)
      else if (event.data === 'start') move(demoSlide - 1)
    }
    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (readSlide() === demoSlide && ['ArrowRight', 'ArrowLeft', ' '].includes(event.key)) {
        event.preventDefault()
        if (!event.repeat) sendDemo(event.key)
        return
      }
      if (event.key === ' ' && event.target instanceof HTMLButtonElement) return
      switch (event.key.toLowerCase()) {
        case 'arrowright':
        case ' ':
        case 'pagedown':
          move(Math.min(count, readSlide() + 1))
          break
        case 'arrowleft':
        case 'pageup':
          move(Math.max(1, readSlide() - 1))
          break
        case 'home':
          move(1)
          break
        case 'n': {
          if (event.repeat) return
          const url = new URL(location.href)
          if (readNotes()) url.searchParams.delete('notes')
          else url.searchParams.set('notes', '')
          history.replaceState(null, '', url)
          setShowNotes(readNotes())
          break
        }
        case 'f':
          if (event.repeat) return
          if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
          else void root.current?.requestFullscreen?.().catch(() => undefined)
          break
        default:
          return
      }
      event.preventDefault()
    }
    addEventListener('keydown', onKey)
    addEventListener('message', onMessage)
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('message', onMessage)
    }
  }, [])

  useEffect(() => {
    const element = root.current!
    let timeout: number
    function wake() {
      element.classList.remove('pitch-idle')
      clearTimeout(timeout)
      timeout = window.setTimeout(() => element.classList.add('pitch-idle'), 2000)
    }
    wake()
    element.addEventListener('pointermove', wake)
    return () => {
      clearTimeout(timeout)
      element.removeEventListener('pointermove', wake)
    }
  }, [])

  const current = notes[number - 1]!
  const next = notes[number]
  return (
    <main ref={root} className={showNotes ? 'pitch pitch-presenter' : 'pitch'}>
      <Stage number={number} demo={demo} preview={showNotes} sources={sources} advance={() => {
        if (number === demoSlide) sendDemo('ArrowRight')
        else move(Math.min(count, number + 1))
      }} />
      {showNotes && (
        <aside className="pitch-notes" aria-live="polite">
          <div className="pitch-note-bar">
            <span className="pitch-note-label">Slide {number} / {count}</span>
            <div className="pitch-note-nav">
              <button type="button" aria-label="Previous slide" disabled={number === 1} onClick={() => move(number - 1)}><ArrowLeft /></button>
              <button type="button" aria-label="Next slide" disabled={number === count} onClick={() => move(number + 1)}><ArrowRight /></button>
            </div>
          </div>
          <h2>{current.title}</h2>
          <ul>{current.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>
          {next && <footer><span className="pitch-note-label">Next</span><p>{next.title}</p></footer>}
        </aside>
      )}
    </main>
  )
}
