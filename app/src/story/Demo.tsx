import { useCallback, useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { ResidentApp } from '../app/ResidentApp'
import { ArrowRight, Pause, Play, Replay } from '../components/Icons'
import { Mark } from '../components/Mark'
import { byId, followed, hero } from '../data/cases'
import { chestStack, ctaStack, loadImage, preloadLater, preloadStack } from '../data/images'
import { total } from '../data/worklist'
import { go } from '../router'
import { store } from '../store'
import { changeAt, countChanges, split } from './Editor'
import { acceptMs, Arrival, arrivalStart, openToast, toastMs, type ArrivalState } from './Arrival'
import { Morning, morningStart, type MorningState } from './Morning'
import { Night, nightImages, nightStart, type NightState } from './Night'
import { easeInOut, Stopped, timeline } from './timeline'
import './Demo.css'

type Scene = 'title' | 'night' | 'morning' | 'arrive' | 'app' | 'end'
type Mode = 'play' | 'paused' | 'explore'

const chapters = [
  { time: '11 PM', label: 'Night', ms: 14400 },
  { time: '8 AM', label: 'Morning', ms: 27500 },
  { time: '6 PM', label: 'Next shift', ms: 47000 },
]

const speeds = [1, 0.5, 0.25]
/** Scenes where captions sit in a band over the top, so the screen stays readable under them. */
const bandScenes = new Set<Scene>(['morning', 'arrive', 'app'])

/** What a beat can do: set scene state, wait (pausable), narrate, and point and tap like a viewer would. */
interface Ctx {
  /** `update` gets progress from 0 to 1 every frame, paused and sped up with the demo. */
  sleep: (ms: number, update?: (p: number) => void) => Promise<void>
  /**
   * Narrates over a dimmed screen. `during` runs behind the dim, so motion never competes with reading.
   * `keep` leaves the dim up for a line that follows straight after; it slides in over this one.
   */
  tell: (line: string, during?: (ms: number) => Promise<void>, keep?: boolean) => Promise<void>
  pace: (from: number, to: number, ms: number, update: (n: number) => void) => Promise<void>
  /** Glides to a control and presses it. `stay` keeps the desktop pointer there afterwards. */
  tap: (sel: string, stay?: boolean) => Promise<void>
  point: (sel: string) => Promise<void>
  spot: (sel: string | null) => void
  hide: () => void
  night: Dispatch<SetStateAction<NightState>>
  morning: Dispatch<SetStateAction<MorningState>>
  arrive: Dispatch<SetStateAction<ArrivalState>>
  app: (path: string) => void
  wheel: (sel: string, steps: number) => Promise<void>
  phone: boolean
  present: boolean
}

/**
 * The demo is a list of beats. `sync` puts the screen in the state the beat starts from, so the demo can pick up
 * from any beat after the viewer has clicked around.
 */
interface Beat {
  ch: number
  pauseAfter?: true
  presentOnly?: true
  guidedOnlyCard?: true
  /** A control the narration invites the viewer to press. Pressing it counts as the scripted tap. */
  expects?: string
  /** A time card that covers the screen before `sync` swaps the scene underneath. */
  card?: [string, string]
  /** Card shown in presenter mode instead of `card`. */
  presentCard?: [string, string]
  /** Starts `run` as the card lifts, so a caption takes over from it with no gap. */
  overlap?: true
  scene?: Scene
  sync?: (x: Ctx) => void
  run: (x: Ctx) => Promise<void>
}

const typed = { index: countChanges(hero.report), chars: 0 }

/** Dictation lands in short phrases, with a breath after punctuation. */
function phrases(text: string) {
  const out: string[] = []
  let phrase = ''
  for (const word of text.match(/\S+\s*/g) ?? []) {
    phrase += word
    if (phrase.split(' ').length > 3 || /[,.]\s*$/.test(word)) {
      out.push(phrase)
      phrase = ''
    }
  }
  return phrase ? [...out, phrase] : out
}
const phraseMs = (p: string) => 90 + p.length * 3 + (/[,.]\s*$/.test(p) ? 160 : 0)

const nightLines = [
  'You make your best call. Some reads still leave you wondering.',
  'By day, you can ask an attending. Overnight, there may be no one to ask.',
  'Your reads get signed after you leave. Learning what changed is up to you.',
]
/** Worklist rows reached by the end of each line: the night runs at one steady rate under the words. */
const nightCuts = [0, 13, 27, total]
const sineInOut = (t: number) => (1 - Math.cos(Math.PI * t)) / 2
const keySlice = hero.key!.slice
const ready = { ...morningStart, slice: keySlice, arrow: 1, typing: typed }

const feedbackReady = { ...ready, spot: true, fold: true, note: true }
const locked = { ...arrivalStart, phase: 'locked' } as const

const script: Beat[] = [
  {
    ch: 0,
    scene: 'night',
    pauseAfter: true,
    card: ['11 PM', "Imagine you're the resident on call overnight."],
    sync: (x) => {
      store.reset()
      store.setFollowed(true)
      x.night(nightStart)
    },
    run: async (x) => {
      for (let i = 0; i < nightLines.length; i++) {
        const [from, to] = [nightCuts[i]!, nightCuts[i + 1]!]
        await x.tell(nightLines[i]!, (ms) => x.sleep(ms, (p) => x.night((s) => ({ ...s, at: from + p * (to - from) }))), i < nightLines.length - 1)
      }
    },
  },
  {
    ch: 1,
    scene: 'morning',
    pauseAfter: true,
    card: ['8 AM', 'Your attending co-signs your reads.'],
    presentCard: ['Attending view', 'The next morning, the attending signs the overnight reads.'],
    overlap: true,
    sync: (x) => {
      heroDraft()
      x.morning(morningStart)
    },
    run: (x) =>
      x.tell('They find a lung nodule you missed on your 2:47 AM chest CT.', async () => {
        await x.sleep(500)
        await x.sleep(2300, (p) => {
          const slice = Math.round(sineInOut(p) * keySlice)
          x.morning((s) => (s.slice === slice ? s : { ...s, slice }))
        })
        await x.sleep(250)
        await x.sleep(1100, (arrow) => x.morning((s) => ({ ...s, arrow })))
        await x.sleep(300)
      }, true),
  },
  {
    ch: 1,
    pauseAfter: true,
    sync: (x) => {
      heroDraft()
      x.morning({ ...morningStart, slice: keySlice, arrow: 1 })
    },
    run: (x) =>
      x.tell('They edit your report, like always.', async () => {
        await x.sleep(200)
        for (let k = 0; k < typed.index; k++) {
          const { del, ins } = split(changeAt(hero.report, k)!)
          x.morning((s) => ({ ...s, typing: { index: k, chars: -1 } }))
          await x.sleep(del ? 450 : 280)
          let chars = 0
          for (const p of phrases(ins)) {
            const from = chars
            let shown = -1
            await x.sleep(phraseMs(p), (t) => {
              const n = from + Math.round(t * p.length)
              if (n !== shown) {
                shown = n
                x.morning((s) => ({ ...s, typing: { index: k, chars: n } }))
              }
            })
            chars = from + p.length
          }
          await x.sleep(200)
        }
        x.morning((s) => ({ ...s, typing: typed }))
        await x.sleep(300)
      }, true),
  },
  {
    ch: 1,
    pauseAfter: true,
    sync: (x) => {
      heroDraft()
      x.morning(ready)
    },
    run: (x) =>
      x.tell('Debrief spots the edits that matter and drafts feedback for you.', async () => {
        await x.sleep(x.present ? 0 : 300)
        x.morning((s) => ({ ...s, spot: true, focus: true }))
        await x.sleep(700)
        x.morning((s) => ({ ...s, fold: true }))
        await x.sleep(900)
        x.morning((s) => ({ ...s, note: true }))
        await x.sleep(2400)
        x.morning((s) => ({ ...s, focus: false }))
      }, true),
  },
  {
    ch: 1,
    presentOnly: true,
    sync: (x) => x.morning(feedbackReady),
    run: async (x) => {
      await x.tap('[data-demo=attest]')
      await x.sleep(250)
    },
  },
  {
    ch: 1,
    pauseAfter: true,
    expects: '[data-demo=sign]',
    sync: (x) => {
      heroDraft()
      x.morning({ ...feedbackReady, attest: x.present })
    },
    run: (x) =>
      x.tell('When the report is signed, the feedback goes to you automatically.', async () => {
        await x.sleep(x.present ? 0 : 200)
        if (!x.present) {
          await x.tap('[data-demo=attest]', true)
          await x.sleep(250)
        }
        await x.tap('[data-demo=sign]')
        await x.sleep(600)
      }, true),
  },
  {
    ch: 1,
    sync: (x) => {
      heroDraft()
      x.morning({ ...ready, spot: true, fold: true, attest: true, note: true, signed: true, cosigned: 1 })
    },
    run: async (x) => {
      x.spot('.ws-count')
      await x.tell('They co-sign your other 39 reads. Two had substantive edits.', (ms) =>
        x.pace(1, total, ms - 300, (cosigned) => x.morning((s) => ({ ...s, cosigned }))))
      await x.sleep(200)
    },
  },
  {
    ch: 2,
    scene: 'arrive',
    card: ['Resident view', 'That evening, the resident starts their next shift.'],
    presentOnly: true,
    sync: (x) => {
      heroSent()
      x.arrive(locked)
    },
    run: async (x) => x.spot(null),
  },
  {
    ch: 2,
    scene: 'arrive',
    card: ['6 PM', 'Your next night shift starts.'],
    guidedOnlyCard: true,
    pauseAfter: true,
    expects: '[data-ar=badge]',
    sync: (x) => {
      heroSent()
      x.arrive(locked)
    },
    run: async (x) => {
      x.spot(null)
      await x.sleep(x.present ? 0 : 300)
      await x.tell("You badge into PACS. Debrief has last night's feedback ready.", async () => {
        await x.sleep(x.present ? 150 : 1100)
        await x.tap('[data-ar=badge]')
        await x.sleep(acceptMs - 700)
        x.arrive((s) => ({ ...s, phase: 'desktop' }))
        await x.sleep(toastMs)
        x.arrive(openToast)
        await x.sleep(600)
      })
      x.arrive((s) => ({ ...s, focus: true }))
    },
  },
  {
    ch: 2,
    expects: '[data-ar=review]',
    sync: (x) => {
      heroSent()
      x.arrive({ ...openToast({ ...arrivalStart, phase: 'desktop' }), focus: true })
    },
    run: async (x) => {
      await x.sleep(x.present ? 0 : 500)
      await x.tap('[data-ar=review]')
    },
  },
  {
    ch: 2,
    scene: 'app',
    pauseAfter: true,
    sync: (x) => {
      heroSent()
      x.app(`case/${hero.id}`)
    },
    run: async (x) => {
      await x.sleep(x.present ? 0 : 300)
      await x.tell('Debrief opens the scan at the relevant image, with the feedback.')
    },
  },
  {
    ch: 2,
    sync: (x) => {
      heroSent()
      x.app(`case/${hero.id}`)
    },
    pauseAfter: true,
    run: async (x) => {
      await x.sleep(x.present ? 0 : 500)
      await x.point('.cv-stack .stack-frame')
      await x.wheel('.cv-stack .stack-frame', 8)
      await x.wheel('.cv-stack .stack-frame', -8)
      x.hide()
      await x.sleep(300)
    },
  },
  {
    ch: 2,
    sync: (x) => {
      heroSent()
      x.app(`case/${hero.id}`)
    },
    pauseAfter: true,
    run: async (x) => {
      await x.tell('It also shows the edits they made to your report.', async () => {
        x.spot('.cv-edits')
        await x.sleep(900)
        await browseEdits(x, 2200)
      })
      await x.sleep(200)
    },
  },
  {
    ch: 2,
    expects: '[data-demo=gotit]',
    sync: (x) => {
      heroSent()
      x.app(`case/${hero.id}`)
    },
    run: async (x) => {
      x.spot(null)
      await x.tell('Smaller edits get captured too.')
      for (let i = 0; i < 2; i++) {
        await x.tap('[data-demo=gotit]', true)
        await x.sleep(500)
        await browseEdits(x, 1300)
        await x.sleep(300)
      }
      await x.tap('[data-demo=gotit]')
    },
  },
  {
    ch: 2,
    pauseAfter: true,
    sync: (x) => {
      heroSent(hero.id, 'cac', 'copd')
      x.app('done')
    },
    run: async (x) => {
      await x.tell('Done before your first case.')
      await x.sleep(600)
    },
  },
]

/** The hero case with Debrief's draft, as the resident receives it. */
function heroDraft() {
  store.setSeverity(hero.id, 'major')
  store.setSent(hero.id, true)
  store.setNote(hero.id, hero.note!)
}

/** The story's state at the resident's shift, with `done` already acknowledged. */
function heroSent(...done: string[]) {
  store.setFollowed(true)
  store.resetReview()
  store.setEdits(true)
  done.forEach(store.setReviewed)
}

/** Glides the report panel (the whole case on a phone) down to the end, so every edit passes through view. */
async function browseEdits(x: Ctx, ms: number) {
  const el = find(document.body, '.cv-report') ?? find(document.body, '.cv-scroll')
  if (!el) return
  const from = el.scrollTop
  const by = el.scrollHeight - el.clientHeight - from
  if (by > 0) await x.sleep(ms, (p) => { el.scrollTop = from + sineInOut(p) * by })
}

/** Captions name the product with its mark, as it appears in the app. */
function branded(line: string) {
  return line.split(/(Debrief)/).map((part, i) =>
    part === 'Debrief' ? (
      <b key={i} className="demo-brand">
        <Mark size={matchMedia('(max-width: 760px)').matches ? 18 : 28} />
        Debrief
      </b>
    ) : (
      part
    ),
  )
}

function sequence(beats: Beat[]) {
  let scene: Scene = 'title'
  return {
    beats,
    chapterStart: chapters.map((_, i) => beats.findIndex((b) => b.ch === i)),
    sceneAt: beats.map((b) => (scene = b.scene ?? scene)),
  }
}

const guided = sequence(script.filter((b) => !b.presentOnly))
const presenter = sequence(script.map((b) => b.guidedOnlyCard ? { ...b, card: undefined, scene: undefined } : { ...b, card: b.presentCard ?? b.card }))
const stops = presenter.beats.flatMap((b, i) => b.pauseAfter ? [i] : [])

function find(stage: HTMLElement | null, sel: string): HTMLElement | null {
  for (const el of stage?.querySelectorAll<HTMLElement>(sel) ?? []) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return el
  }
  return null
}

/** Scrolls only real scroll containers, so the embedded app never shifts inside its frame. */
function reveal(el: HTMLElement) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY
    if ((o !== 'auto' && o !== 'scroll') || p.scrollHeight <= p.clientHeight) continue
    const a = p.getBoundingClientRect()
    const b = el.getBoundingClientRect()
    if (b.top < a.top) p.scrollTop -= a.top - b.top + 12
    else if (b.bottom > a.bottom) p.scrollTop += b.bottom - a.bottom + 12
    return
  }
}

interface DemoProps {
  home?: boolean
  autoplay?: boolean
  present?: boolean
  dev?: boolean
  fromMorning?: boolean
  embedded?: boolean
}

export function Demo({ home = false, autoplay = false, present = false, dev = false, fromMorning = false, embedded = false }: DemoProps) {
  const { beats, chapterStart, sceneAt } = present ? presenter : guided
  const firstBeat = fromMorning ? chapterStart[1]! : 0
  const firstStep = stops.findIndex((end) => end >= firstBeat)
  const [held, setHeld] = useState(false)
  const advance = useRef<(() => void) | null>(null)
  const rush = useRef(false)
  const [scene, setScene] = useState<Scene>('title')
  const [card, setCard] = useState({ when: '', line: '' })
  const [cardOn, setCardOn] = useState(false)
  const [told, setTold] = useState({ n: 0, line: '', gone: '' })
  const [tellOn, setTellOn] = useState(false)
  const [chapter, setChapter] = useState(0)
  const [beatNo, setBeatNo] = useState(0)
  const [speed, setSpeed] = useState(dev ? 0.5 : 1)
  const speedRef = useRef(speed)
  const [mode, setMode] = useState<Mode>('play')
  const [nightState, setNight] = useState(nightStart)
  const [morningState, setMorning] = useState(morningStart)
  const [arrival, setArrival] = useState(arrivalStart)
  const [appPath, setAppPath] = useState('')
  const [sceneKey, setSceneKey] = useState(0)
  const [sceneOut, setSceneOut] = useState(false)
  /** A copy of the title screen that fades out over the first chapter card. */
  const [ghost, setGhost] = useState<'title' | 'end' | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLElement>(null)
  const view = useRef<Scene>('title')
  const path = useRef('')
  const cursor = useRef<HTMLDivElement>(null)
  const cursorY = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const fills = useRef<(HTMLElement | null)[]>([])
  const modeRef = useRef<Mode>('play')
  const beat = useRef(0)
  const viewerDid = useRef<string | null>(null)
  const stop = useRef<() => void>(() => undefined)
  const scroll = useRef<ReturnType<typeof timeline>['scroll'] | null>(null)
  const signed = useRef(false)
  const captureNav = useRef<((p: string) => void) | null>(null)
  const imageWarmup = useRef<Promise<void> | null>(null)
  const suspended = useRef(new WeakSet<Animation>())
  const tellHeld = useRef(false)

  const prepareImages = useCallback(() => {
    const preload = async () => {
      await Promise.all([
        preloadStack(chestStack, hero.key!.slice, present ? undefined : 1),
        preloadStack(ctaStack, followed.key!.slice, present ? undefined : 1),
        ...(fromMorning ? [] : nightImages.map(loadImage)),
        ...(present ? ['cac', 'copd'].map((id) => {
          const { stack, slice } = byId.get(id)!.key!
          return preloadStack(stack, slice)
        }) : []),
      ])
      if (present) return
      const lung = chestStack.windows.slice(0, 1)
      void preloadStack(chestStack, hero.key!.slice, hero.key!.slice, lung)
        .then(() => preloadStack(ctaStack, followed.key!.slice, 4))
        .then(() => {
          preloadLater(chestStack, hero.key!.slice)
          preloadLater(ctaStack, followed.key!.slice)
        }, () => undefined)
    }
    imageWarmup.current ??= preload().catch((error) => {
      imageWarmup.current = null
      throw error
    })
    return imageWarmup.current
  }, [fromMorning, present])

  const show = useCallback((s: Scene) => {
    view.current = s
    setScene(s)
  }, [])

  const navigate = useCallback((p: string) => {
    if (captureNav.current) {
      captureNav.current(p)
    } else {
      path.current = p
      setAppPath(p)
    }
  }, [])

  const scrollTo = useCallback((el: HTMLElement, top: number, ms: number) => {
    if (scroll.current && modeRef.current !== 'explore') scroll.current(el, top, ms)
    else el.scrollTop = top
  }, [])

  const setModeBoth = useCallback((m: Mode) => {
    modeRef.current = m
    setMode(m)
  }, [])

  const clearOverlays = useCallback(() => {
    cursor.current?.classList.remove('demo-cursor-on', 'demo-cursor-tap', 'demo-cursor-press', 'demo-cursor-scroll', 'demo-cursor-seed')
    ring.current?.classList.remove('demo-ring-on')
    tellHeld.current = false
    setTellOn(false)
    setCardOn(false)
  }, [])

  const play = useCallback(
    (from: number) => {
      stop.current()
      rush.current = false
      setModeBoth('play')
      setHeld(false)
      clearOverlays()
      viewerDid.current = null
      const reduced = false as boolean // Always animate, even with Reduce Motion on
      const phone = matchMedia('(max-width: 760px)').matches
      const fadeOut = reduced ? 80 : present ? 260 : 480
      const fadeIn = reduced ? 80 : present ? 340 : 640
      const tellOut = reduced ? 80 : 280
      const cardOut = reduced ? 80 : 660
      let chapterAt = 0
      let current = beats[from]!.ch
      chapterAt -= (from - chapterStart[current]!) * 5000
      const fill = (now: number) => {
        const el = fills.current[current]
        if (el) el.style.transform = `scaleX(${Math.min(1, (now - chapterAt) / chapters[current]!.ms)})`
      }
      const resetFills = () => fills.current.forEach((el, i) => {
        if (el) el.style.transform = `scaleX(${i < current ? 1 : 0})`
      })
      const clock = timeline(() => modeRef.current === 'play' && !advance.current ? (rush.current ? 30 : speedRef.current) : 0, fill)
      const { sleep } = clock
      scroll.current = clock.scroll
      let cancelHold: (() => void) | undefined
      stop.current = () => {
        cancelHold?.()
        clock.stop()
        scroll.current = null
      }
      resetFills()

      const stageFade = async (out: boolean) => {
        setSceneOut(out)
        await sleep(out ? fadeOut : fadeIn)
      }

      const routeTo = async (p: string) => {
        if (p === path.current) return
        await stageFade(true)
        navigate(p)
        await sleep(32)
        setSceneOut(false)
        await sleep(reduced ? 80 : 420)
      }

      const c = () => cursor.current!
      const at = { x: 0, y: 0 }
      const glide = (x: number, y: number, ms: number) => {
        c().style.setProperty('--glide', `${ms}ms`)
        c().style.transform = `translateX(${x}px)`
        cursorY.current!.style.transform = `translateY(${y}px)`
        Object.assign(at, { x, y })
      }
      const target = (sel: string) => find(stage.current, sel)
      const move = async (el: HTMLElement) => {
        reveal(el)
        await sleep(80)
        const b = el.getBoundingClientRect()
        const field = el.matches('textarea')
        const x = field ? b.right - 16 : b.left + b.width / 2
        const y = field ? b.bottom - 4 : b.top + b.height / 2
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
      }

      let nextPath: string | undefined
      const ctx: Ctx = {
        sleep,
        phone,
        present,
        pace: (from, to, ms, update) => {
          let previous = from
          return sleep(ms, (p) => {
            const n = from + Math.floor(easeInOut(p) * (to - from))
            if (n !== previous) update((previous = n))
          })
        },
        night: setNight,
        morning: setMorning,
        arrive: setArrival,
        app: (p) => { nextPath = p },
        hide: () => c().classList.remove('demo-cursor-on', 'demo-cursor-scroll', 'demo-cursor-press'),
        tell: async (line, during, keep) => {
          if (present) {
            await during?.(3000)
            return
          }
          const swap = tellHeld.current
          setTold((t) => (swap ? { n: t.n + 1, line, gone: t.line } : { n: t.n, line, gone: '' }))
          setTellOn(true)
          const ms = 1000 + line.length * 38
          await Promise.all([sleep(ms), during?.(ms)])
          tellHeld.current = !!keep
          if (keep) return
          setTellOn(false)
          await sleep(tellOut)
        },
        point: async (sel) => {
          const el = target(sel)
          if (el) await move(el)
        },
        tap: async (sel, stay) => {
          if (viewerDid.current === sel) {
            viewerDid.current = null
            return
          }
          const el = target(sel)
          if (!el) return
          await move(el)
          if (viewerDid.current === sel) {
            viewerDid.current = null
            ctx.hide()
            return
          }
          c().classList.add('demo-cursor-press', 'demo-cursor-tap')
          await sleep(100)
          nextPath = undefined
          captureNav.current = ctx.app
          try {
            if (viewerDid.current !== sel) el.click()
            else viewerDid.current = null
          } finally {
            captureNav.current = null
          }
          await sleep(110)
          c().classList.remove('demo-cursor-press')
          if (!stay || phone) {
            await sleep(reduced ? 0 : 320)
            ctx.hide()
          }
          await sleep(reduced ? 0 : 240)
          c().classList.remove('demo-cursor-tap')
          if (nextPath !== undefined) await routeTo(nextPath)
        },
        spot: (sel) => {
          const r = ring.current!
          const el = sel ? target(sel) : null
          if (!el) {
            r.classList.remove('demo-ring-on')
            return
          }
          reveal(el)
          const b = el.getBoundingClientRect()
          const left = Math.max(2, b.left - 6)
          const right = Math.min(innerWidth - 2, b.right + 6)
          Object.assign(r.style, { left: `${left}px`, top: `${b.top - 6}px`, width: `${right - left}px`, height: `${b.height + 12}px` })
          r.classList.add('demo-ring-on')
        },
        wheel: async (sel, steps) => {
          const el = target(sel)
          if (!el) return
          const b = el.getBoundingClientRect()
          c().classList.add('demo-cursor-scroll')
          for (let i = 0; i < Math.abs(steps); i++) {
            el.dispatchEvent(new WheelEvent('wheel', { deltaY: Math.sign(steps) * 24, bubbles: true, cancelable: true }))
            cursorY.current!.style.transform = `translateY(${b.top + b.height / 2 + Math.sign(steps) * (i + 1) * 6}px)`
            await sleep(110)
          }
        },
      }

      void (async () => {
        try {
          for (let i = from; i < beats.length; i++) {
            const b = beats[i]!
            const nextScene = sceneAt[i]!
            if (b.ch !== current) {
              current = b.ch
              chapterAt = clock.now()
              resetFills()
            }
            beat.current = i
            setBeatNo(i)
            setChapter(b.ch)
            if (b.card) {
              ring.current?.classList.remove('demo-ring-on')
              setCard({ when: b.card[0], line: b.card[1] })
              setCardOn(true)
              if (view.current === 'title' || view.current === 'end') {
                if (!embedded) setGhost(view.current)
                // Let the card cover the stage before the scene appears under it.
                if (present) await sleep(620)
              }
              else await sleep(reduced ? 80 : 600)
            } else if (nextScene !== view.current || i === from) {
              await stageFade(true)
            }
            if (nextScene === 'night' || nextScene === 'morning') signed.current = false
            else if (b.ch === 2 && !signed.current) {
              heroDraft()
              signed.current = true
            }
            nextPath = undefined
            b.sync?.(ctx)
            if (nextScene === 'app' && nextPath !== undefined) {
              if (view.current === 'app' && i !== from && !b.card) await routeTo(nextPath)
              else navigate(nextPath)
            }
            if (i === from) setSceneKey((k) => k + 1)
            show(nextScene)
            await sleep(64)
            setSceneOut(false)
            if (b.card) {
              await sleep(present ? 1300 : 2100)
              setCardOn(false)
              if (!b.overlap) await sleep(cardOut)
            } else if (b.scene) {
              await sleep(fadeIn)
            }
            await b.run(ctx)
            if (present && b.pauseAfter) {
              await new Promise<void>((resolve, reject) => {
                const release = () => {
                  advance.current = null
                  cancelHold = undefined
                }
                cancelHold = () => {
                  release()
                  reject(new Stopped())
                }
                advance.current = () => {
                  release()
                  setHeld(false)
                  resolve()
                }
                rush.current = false
                setHeld(true)
              })
            }
          }
          clearOverlays()
          await stageFade(true)
          setSceneOut(false)
          show('end')
          stop.current()
        } catch (e) {
          if (!(e instanceof Stopped)) throw e
        }
      })()
    },
    [beats, chapterStart, sceneAt, embedded, present, setModeBoth, clearOverlays, navigate, show],
  )

  useEffect(() => () => stop.current(), [])

  const playing = scene !== 'title' && scene !== 'end'
  useEffect(() => {
    void prepareImages().catch((error) => console.error('Could not preload demo images', error))
  }, [prepareImages])

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const rate = mode === 'explore' ? 1 : speed
    const paused = suspended.current
    const rates = new WeakSet<Animation>()
    const sync = () => {
      for (const animation of el.getAnimations({ subtree: true })) {
        if (!rates.has(animation)) {
          rates.add(animation)
          if (mode === 'paused') {
            if (animation.playState !== 'paused' && animation.playState !== 'finished') {
              animation.pause()
              paused.add(animation)
            }
          } else {
            if (animation.playbackRate !== rate) animation.updatePlaybackRate(rate)
            if (paused.delete(animation)) animation.play()
          }
        }
      }
    }
    let id = 0
    const queue = () => {
      if (!id) id = requestAnimationFrame(() => { id = 0; sync() })
    }
    sync()
    if (mode !== 'paused' && rate === 1) return
    el.addEventListener('animationstart', queue)
    el.addEventListener('transitionrun', queue)
    return () => {
      cancelAnimationFrame(id)
      el.removeEventListener('animationstart', queue)
      el.removeEventListener('transitionrun', queue)
    }
  }, [mode, speed, playing])

  /** Any real click or scroll on the stage hands control to the viewer. */
  const takeOver = useCallback(
    (e: { isTrusted: boolean; target: EventTarget | null }) => {
      if (!e.isTrusted || modeRef.current === 'explore') return
      const want = beats[beat.current]?.expects
      if (want && e.target instanceof Element && e.target.closest(want)) {
        viewerDid.current = want
        return
      }
      stop.current()
      clearOverlays()
      setSceneOut(false)
      setModeBoth('explore')
    },
    [beats, clearOverlays, setModeBoth],
  )

  const resume = useCallback(() => {
    if (modeRef.current === 'explore') {
      play(beat.current)
    }
    else setModeBoth('play')
  }, [play, setModeBoth])

  useEffect(() => {
    if (!playing || present) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches('textarea, input')) return
      if (e.key === ' ') {
        e.preventDefault()
        if (modeRef.current === 'play') setModeBoth('paused')
        else resume()
      }
    }
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  }, [playing, present, resume, setModeBoth])

  const explore = () => {
    stop.current()
    store.reset()
    go('app')
  }

  /** While the script plays, its own beats take Review to the case. A viewer exploring gets there directly. */
  const review = useCallback(() => {
    if (modeRef.current !== 'explore') return
    setSceneOut(true)
    setTimeout(() => {
      navigate(`case/${hero.id}`)
      show('app')
      setSceneOut(false)
    }, 480)
  }, [navigate, show])
  const attest = useCallback(() => setMorning((s) => ({ ...s, attest: true })), [])
  const sign = useCallback(() => {
    signed.current = true
    store.setSent(hero.id, true)
    setMorning((s) => ({ ...s, signed: true, cosigned: 1 }))
  }, [])

  const start = useCallback(() => {
    if (home) {
      go('story?play')
      return
    }
    if (loading) return
    setLoading(true)
    setLoadError(false)
    let active = true
    stop.current = () => { active = false }
    void prepareImages().then(() => {
      if (!active) return
      setLoading(false)
      play(firstBeat)
    }, (error) => {
      if (!active) return
      console.error('Could not start demo', error)
      setLoading(false)
      setLoadError(true)
    })
  }, [firstBeat, home, loading, prepareImages, play])

  const autoStarted = useRef(false)
  useEffect(() => {
    if (!autoplay || autoStarted.current) return
    autoStarted.current = true
    start()
  }, [autoplay, start])

  const presenterStep = stops.findIndex((end) => end >= beatNo)
  useEffect(() => {
    if (!present) return
    const step = (key: string) => {
      if (key === 'ArrowLeft') {
        if (scene === 'end') play(stops.at(-2)! + 1)
        else if (playing && presenterStep > firstStep) play((stops[presenterStep - 2] ?? -1) + 1)
        else if (embedded && (held || scene === 'title')) window.parent.postMessage('start', location.origin)
      } else if (scene === 'title') start()
      else if (embedded && held && presenterStep === stops.length - 1) window.parent.postMessage('done', location.origin)
      else if (advance.current) advance.current()
      else if (playing) rush.current = true
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== ' ') return
      if (!embedded && e.key === ' ' && e.target instanceof Element && e.target.closest('button')) return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (!e.repeat) step(e.key)
    }
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== window.parent) return
      if (e.data === 'activate' && scene === 'title' && !loadError) start()
      else if (e.data === 'ArrowRight' || e.data === 'ArrowLeft' || e.data === ' ') step(e.data)
    }
    addEventListener('keydown', onKey, true)
    if (embedded) addEventListener('message', onMessage)
    return () => {
      removeEventListener('keydown', onKey, true)
      if (embedded) removeEventListener('message', onMessage)
    }
  }, [embedded, firstStep, held, loadError, play, playing, present, presenterStep, scene, start])

  useEffect(() => {
    if (embedded) window.parent.postMessage('ready', location.origin)
  }, [embedded])

  const titleScreen = (end: boolean, ghosted = false) => (
      <div
        className={ghosted ? 'demo-title demo-title-ghost' : `demo-title${end ? ' demo-title-end' : ''}${sceneOut ? ' demo-title-out' : ''}`}
        ref={ghosted ? undefined : root}
        inert={ghosted}
        aria-hidden={ghosted || undefined}
        onAnimationEnd={ghosted ? (e) => { if (e.target === e.currentTarget) setGhost(null) } : undefined}
      >
        {home || ghosted ? <Mark size={48} /> : (
          <button className="demo-home" aria-label="Debrief home" onClick={() => go('')}><Mark size={48} /></button>
        )}
        <h1>Debrief</h1>
        {!present && <p>
          {end
            ? '40 prelims overnight. Five minutes on the 3 your attending changed.'
            : "Your attending's edits to your overnight prelims, waiting at your next shift."}
        </p>}
        <div className="demo-title-actions">
          {end ? (
            <>
              <button className="primary" onClick={explore}>
                Explore the app <ArrowRight />
              </button>
              <button className="secondary" onClick={start}>
                <Replay /> Replay the demo
              </button>
            </>
          ) : (
            <>
              <button className="primary" onClick={start} aria-busy={loading}>
                <Play /> Play the demo
              </button>
              <button className="secondary" onClick={explore}>
                Skip to the resident app <ArrowRight />
              </button>
            </>
          )}
        </div>
        {home && (
          <nav className="demo-links" aria-label="Other views">
            <button onClick={() => go('attending')}>Attending view with live drafting</button>
            <button onClick={() => go('tour')}>Walkthrough</button>
            <button onClick={() => go('integration')}>Live FHIR and DICOMweb</button>
          </nav>
        )}
        <span className="demo-title-note" role="status">{loadError ? 'Images could not load. Try again.' : loading ? 'Preparing images…' : end || home || present ? '' : '2-minute demo'}</span>
        <button className="demo-about" onClick={() => go('about')}>
          About and image credits
        </button>
      </div>
  )

  if (embedded && scene === 'title') return (
    <div className="demo-title" role="status">{loadError && 'Images could not load. Press Right to try again.'}</div>
  )

  if (scene === 'title' || scene === 'end') return titleScreen(scene === 'end')

  return (
    <div className={`demo demo-${mode}${present ? ' demo-presenting' : ''}`} data-ch={chapter} data-held={held || undefined} ref={root}>
      <main className="demo-stage" inert={present} ref={stage} onPointerDownCapture={takeOver} onWheelCapture={takeOver}>
        <div className={`demo-view${sceneOut ? ' demo-view-out' : ''}`} key={sceneKey} inert={sceneOut}>
          {scene === 'night' && <Night s={nightState} />}
          {scene === 'morning' && <Morning s={morningState} stage={stage} onSign={sign} onAttest={attest} scrollTo={scrollTo} />}
          {scene === 'arrive' && (
            <Arrival s={arrival} set={setArrival} stage={stage} auto={mode === 'explore'} onReview={review} />
          )}
          {scene === 'app' && (
            <div className="demo-app">
              <ResidentApp path={appPath ? appPath.split('/') : []} nav={navigate} />
            </div>
          )}
        </div>
      </main>
      {mode !== 'play' && (
        <div className="demo-resume">
          <button className="primary" onClick={resume}>
            <Play /> {mode === 'explore' ? 'Continue the demo' : 'Resume'}
          </button>
        </div>
      )}
      <footer className="demo-bar">
        {!embedded && <button className="demo-home" aria-label="Debrief home" onClick={() => go('')}><Mark size={20} /></button>}
        {present ? (
          <div className="demo-present-controls">
            <span className="tnum">{chapters[chapter]!.label} · {presenterStep - firstStep + 1}/{stops.length - firstStep}</span>
            <button className="demo-skip" aria-disabled={!held} onClick={() => advance.current?.()}>Next <ArrowRight /></button>
          </div>
        ) : (
          <>
            <button
              className="demo-pp"
              onClick={() => (mode === 'play' ? setModeBoth('paused') : resume())}
              aria-label={mode === 'play' ? 'Pause' : 'Play'}
            >
              {mode === 'play' ? <Pause /> : <Play />}
            </button>
            <nav className="demo-chapters" aria-label="Chapters">
              {chapters.map((c, i) => (
                <button key={c.time} style={{ flex: c.ms }} onClick={() => play(chapterStart[i]!)} aria-current={i === chapter}>
                  <span className="demo-track">
                    <i
                      ref={(el) => {
                        fills.current[i] = el
                      }}
                    />
                  </span>
                  <span className="demo-ch-label">
                    <b>{c.time}</b> <span>{c.label}</span>
                  </span>
                </button>
              ))}
            </nav>
            {dev && (
              <div className="demo-dev">
                <button onClick={() => play(Math.max(0, beat.current - 1))}>‹</button>
                <b className="tnum">{beatNo + 1}</b>
                <button onClick={() => play(Math.min(beats.length - 1, beat.current + 1))}>›</button>
                <button
                  onClick={() => {
                    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length]!
                    speedRef.current = next
                    setSpeed(next)
                  }}
                >
                  {speed}×
                </button>
              </div>
            )}
            <button className="demo-skip" onClick={explore}>
              Skip to app
            </button>
          </>
        )}
      </footer>
      <div className={`demo-card${cardOn ? ' demo-card-on' : ''}`}>
        <b>{card.when}</b>
        {!present && <span>{card.line}</span>}
      </div>
      {!present && <div className={`demo-tell${tellOn ? ' demo-tell-on' : ''}${scene === 'night' ? ' demo-tell-night' : bandScenes.has(scene) ? ' demo-tell-band' : ''}`} aria-live="polite">
        {told.gone && <span key={told.n - 1} className="demo-tell-gone" aria-hidden="true">{branded(told.gone)}</span>}
        <span key={told.n} className={told.gone ? 'demo-tell-in' : undefined}>{branded(told.line)}</span>
      </div>}
      <div className="demo-ring" ref={ring} />
      {ghost && titleScreen(ghost === 'end', true)}
      <div className="demo-cursor" ref={cursor} aria-hidden="true">
        <div className="demo-cursor-y" ref={cursorY}>
          <i className="demo-ripple" />
          <span className="demo-pointer">
            <svg viewBox="0 0 32 36"><path d="M1 1L1 28L8.7 21.3L14 33L19.2 30.6L13.9 19L24 18Z" /></svg>
          </span>
        </div>
      </div>
    </div>
  )
}
