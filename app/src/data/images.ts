export interface Window {
  key: string
  label: string
  prefix: string
}

export interface Stack {
  dir: string
  file?: string
  count: number
  windows: Window[]
  series: string
  thickness: string
}

const base = import.meta.env.BASE_URL

export function sliceUrl(stack: Stack, window: Window, index: number): string {
  if (stack.file) return `${base}siim/${stack.file}`
  return `${base}siim/${stack.dir}/${window.prefix}${String(index).padStart(3, '0')}.webp`
}

export const chestStack: Stack = {
  dir: 'chest-ct',
  count: 96,
  series: 'Series 2',
  thickness: '3 mm',
  windows: [
    { key: 'lung', label: 'Lung', prefix: 'lung-' },
    { key: 'med', label: 'Soft tissue', prefix: 'med-' },
  ],
}

export const ctaStack: Stack = {
  dir: 'cta',
  count: 24,
  series: 'Series 3',
  thickness: '5 mm',
  windows: [{ key: 'med', label: 'Soft tissue', prefix: 'med-' }],
}

export const cacStack: Stack = {
  dir: 'cac',
  count: 65,
  series: 'Series 2',
  thickness: '5 mm',
  windows: [
    { key: 'med', label: 'Soft tissue', prefix: 'med-' },
    { key: 'lung', label: 'Lung', prefix: 'lung-' },
  ],
}

export const abdStack: Stack = {
  dir: 'abd',
  count: 49,
  series: 'Series 6',
  thickness: '5 mm',
  windows: [{ key: 'med', label: 'Soft tissue', prefix: 'med-' }],
}

export const copdStack: Stack = {
  dir: 'cxr-copd',
  count: 1,
  series: 'PA',
  thickness: 'XR',
  windows: [{ key: 'xr', label: 'XR', prefix: 'xr-' }],
}

export const cxrStack: Stack = {
  ...copdStack,
  file: 'cxr.webp',
}

const cache = new Map<string, Promise<HTMLImageElement>>()
const loaded = new Map<string, HTMLImageElement>()

export function loadImage(url: string): Promise<HTMLImageElement> {
  let p = cache.get(url)
  if (!p) {
    p = new Promise((resolve, reject) => {
      let tries = 0
      const img = new Image()
      img.onload = () => {
        void img.decode().then(() => {
          loaded.set(url, img)
          resolve(img)
        }, (error) => {
          cache.delete(url)
          reject(error)
        })
      }
      img.onerror = () => {
        if (++tries > 2) {
          cache.delete(url)
          reject(new Error(url))
        } else setTimeout(() => (img.src = `${url}?r=${tries}`), 300 * tries)
      }
      img.src = url
    })
    cache.set(url, p)
  }
  return p
}

/** Loads the slices within `radius` of `from`, nearest first. */
export async function preloadStack(stack: Stack, from: number, radius = stack.count, windows = stack.windows): Promise<void> {
  const order: number[] = []
  for (let d = 0; d <= radius; d++) {
    if (from + d < stack.count) order.push(from + d)
    if (d > 0 && from - d >= 0) order.push(from - d)
  }
  const urls = windows.flatMap((w) => order.map((i) => sliceUrl(stack, w, i)))
  let next = 0
  const pump = async () => {
    while (next < urls.length) await loadImage(urls[next++]!)
  }
  await Promise.all(Array.from({ length: 4 }, pump))
}

/** Fetches the whole stack in the background once the page is idle. */
export function preloadLater(stack: Stack, from: number): void {
  const run = () => void preloadStack(stack, from).catch(() => undefined)
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 10000 })
  else setTimeout(run, 3000)
}

/** The decoded image if it has already arrived. */
export function getLoaded(url: string): HTMLImageElement | undefined {
  return loaded.get(url)
}
