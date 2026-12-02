self.addEventListener('push', (event) => {
  let body = 'Open Debrief to review last night’s reads.'
  try {
    const message = event.data?.json()
    if (typeof message?.body === 'string') body = message.body
  } catch {
    // Show the default notice if the payload cannot be read.
  }
  event.waitUntil(self.registration.showNotification('Debrief', {
    body,
    icon: '/debrief-192.png',
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL('/app', self.location.origin)
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const app = windows.find((window) => {
      const current = new URL(window.url)
      return current.origin === url.origin && (current.pathname === '/app' || current.pathname.startsWith('/app/'))
    })
    if (app) {
      const home = app.url === url.href ? app : await app.navigate(url.href)
      if (home) return home.focus()
    }
    return self.clients.openWindow(url.href)
  })())
})
