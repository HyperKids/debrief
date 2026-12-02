import { useState } from 'react'
import { isStandalone, syncBadge } from './installed'

export function NextShift({ count }: { count: number }) {
  const [delay, setDelay] = useState(10)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  if ((!isStandalone() && !new URLSearchParams(location.search).has('push')) ||
      !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return null

  async function schedule() {
    setBusy(true)
    setStatus('')
    try {
      if (await Notification.requestPermission() !== 'granted') {
        setStatus('Allow notifications in Settings.')
        return
      }
      syncBadge(count)
      const key = await fetch('/api/push/key')
      if (!key.ok) throw new Error('Push key unavailable')
      const { publicKey } = await key.json() as { publicKey: string }
      const applicationServerKey = Uint8Array.from(
        atob(publicKey.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0),
      )
      await navigator.serviceWorker.register('/sw.js', { scope: '/' })
      const { pushManager } = await navigator.serviceWorker.ready
      let subscription = await pushManager.getSubscription()
      if (subscription) {
        const previousKey = new Uint8Array(subscription.options.applicationServerKey ?? new ArrayBuffer(0))
        if (previousKey.length !== applicationServerKey.length ||
            previousKey.some((byte, index) => byte !== applicationServerKey[index])) {
          await subscription.unsubscribe()
          subscription = null
        }
      }
      subscription ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })
      const reply = await fetch('/api/push/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription, delay, count }),
      })
      setStatus(reply.ok ? `Scheduled in ${delay} seconds. Lock your phone.` :
        reply.status === 429 ? 'Try again in a minute.' : 'Couldn’t schedule notification.')
    } catch {
      setStatus('Couldn’t schedule notification.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="home-push">
      <button type="button" onClick={schedule} disabled={busy}>Notify me at my next shift</button>
      <select aria-label="Notification delay" value={delay} disabled={busy} onChange={(event) => setDelay(Number(event.target.value))}>
        <option value={5}>5 sec</option>
        <option value={10}>10 sec</option>
        <option value={20}>20 sec</option>
      </select>
      <p role="status">{busy ? 'Scheduling…' : status}</p>
    </div>
  )
}
