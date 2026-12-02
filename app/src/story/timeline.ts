export class Stopped extends Error {}

export const easeInOut = (t: number) => t * t * (3 - 2 * t)
const easeOut = (t: number) => 1 - (1 - t) ** 3

export function timeline(rate: () => number, tick: (now: number) => void) {
  let now = 0
  let last = performance.now()
  let alive = true
  const pending = new Set<{ start: number; ms: number; update?: (p: number) => void; done: () => void; stop: () => void }>()
  const scrolls = new Map<HTMLElement, { start: number; from: number; to: number; ms: number }>()

  const frame = (time: number) => {
    const dt = Math.max(0, time - last) * rate()
    last = time
    if (dt) {
      now += dt
      tick(now)
      for (const task of pending) {
        const p = Math.min(1, (now - task.start) / task.ms)
        task.update?.(p)
        if (p === 1) {
          pending.delete(task)
          task.done()
        }
      }
      for (const [el, { start, from, to, ms }] of scrolls) {
        const p = Math.min(1, (now - start) / ms)
        el.scrollTop = from + (to - from) * easeOut(p)
        if (p === 1 || !el.isConnected) scrolls.delete(el)
      }
    }
    id = requestAnimationFrame(frame)
  }
  let id = requestAnimationFrame(frame)

  return {
    now: () => now,
    sleep: (ms: number, update?: (p: number) => void) =>
      new Promise<void>((done, reject) => {
        if (!alive) reject(new Stopped())
        else pending.add({ start: now, ms, update, done, stop: () => reject(new Stopped()) })
      }),
    scroll: (el: HTMLElement, to: number, ms: number) => {
      if (!alive) return
      const from = el.scrollTop
      if (from === to) scrolls.delete(el)
      else scrolls.set(el, { start: now, from, to, ms })
    },
    stop: () => {
      alive = false
      cancelAnimationFrame(id)
      pending.forEach((task) => task.stop())
      pending.clear()
      scrolls.clear()
    },
  }
}
