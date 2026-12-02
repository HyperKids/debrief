import { useEffect, useState, type ReactNode } from 'react'
import { Mark } from '../components/Mark'
import { Face } from '../components/Icons'
import { isStandalone, syncBadge } from './installed'
import { useNight } from './useCases'
import { useStore } from '../store'
import './ResidentLock.css'

const lockAfter = 5 * 60 * 1000
const credentialKey = 'debrief.passkey.credential'
const userKey = 'debrief.passkey.user'

function encode(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
}

function decode(value: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0))
}

async function signIn() {
  if (!window.PublicKeyCredential || !navigator.credentials) throw new Error('Passkeys unavailable')

  const challenge = crypto.getRandomValues(new Uint8Array(32))
  const rpId = location.hostname
  const savedCredential = localStorage.getItem(credentialKey)
  if (savedCredential) {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId,
        allowCredentials: [{ id: decode(savedCredential), type: 'public-key', transports: ['internal'] }],
        userVerification: 'required',
      },
    })
    if (!assertion) throw new Error('No assertion')
    return
  }

  const savedUser = localStorage.getItem(userKey)
  const id = savedUser ? decode(savedUser) : crypto.getRandomValues(new Uint8Array(32))
  if (!savedUser) localStorage.setItem(userKey, encode(id))

  const credential = await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { id: rpId, name: 'Debrief' },
      user: { id, name: 'resident', displayName: 'Resident' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        residentKey: 'preferred',
        userVerification: 'required',
      },
    },
  })
  if (!(credential instanceof PublicKeyCredential)) throw new Error('No credential')
  localStorage.setItem(credentialKey, encode(new Uint8Array(credential.rawId)))
}

function needsLock() {
  return isStandalone()
    || new URLSearchParams(location.search).has('lock')
}

export function ResidentLock({ children }: { children: ReactNode }) {
  const { reviewed } = useStore()
  const { queue } = useNight()
  const unread = queue.filter(({ id }) => !reviewed[id]).length
  useEffect(() => syncBadge(unread), [unread])

  const [enabled] = useState(needsLock)
  const [locked, setLocked] = useState(enabled)
  const [status, setStatus] = useState<'ready' | 'signing-in' | 'failed'>('ready')

  useEffect(() => {
    if (!enabled || locked) return

    let hiddenAt: number | undefined
    let timer: number | undefined
    const onVisibility = () => {
      window.clearTimeout(timer)
      if (document.hidden) {
        hiddenAt ??= Date.now()
        timer = window.setTimeout(() => setLocked(true), Math.max(0, lockAfter - (Date.now() - hiddenAt)))
      } else {
        // A suspended app may resume before its timers run.
        if (hiddenAt !== undefined && Date.now() - hiddenAt >= lockAfter) setLocked(true)
        hiddenAt = undefined
      }
    }

    document.addEventListener('visibilitychange', onVisibility)
    onVisibility()
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.clearTimeout(timer)
    }
  }, [enabled, locked])

  const unlock = () => {
    setStatus('ready')
    setLocked(false)
  }

  const authenticate = async () => {
    setStatus('signing-in')
    try {
      await signIn()
      unlock()
    } catch {
      setStatus('failed')
    }
  }

  if (!locked) return children

  return (
    <main className="resident-lock">
      <div className="resident-lock-content">
        <Mark size={52} />
        <h1>Debrief</h1>
        <p>Your feedback is private to you.</p>
        <button className="primary" onClick={authenticate} disabled={status === 'signing-in'}>
          <Face />
          {status === 'failed' ? 'Try again' : 'Sign in with Face ID'}
        </button>
        {status === 'failed' && (
          <button className="resident-lock-skip" onClick={unlock}>Continue without Face ID</button>
        )}
      </div>
    </main>
  )
}
