import { useSyncExternalStore } from 'react'

const base = import.meta.env.BASE_URL.replace(/\/$/, '')

if (location.hash.startsWith('#/')) history.replaceState(null, '', `${base}/${location.hash.slice(2)}`)

function read(): string {
  return location.pathname.slice(base.length) + location.search
}

export function useRoute(): string[] {
  const path = useSyncExternalStore(
    (l) => {
      addEventListener('popstate', l)
      addEventListener('route', l)
      return () => {
        removeEventListener('popstate', l)
        removeEventListener('route', l)
      }
    },
    read,
  )
  return path.split('?')[0]!.replace(/^\/+|\/+$/g, '').split('/')
}

export function go(path: string): void {
  history.pushState(null, '', `${base}/${path}`)
  dispatchEvent(new Event('route'))
}
