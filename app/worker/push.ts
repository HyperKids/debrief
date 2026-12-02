import { decode, encryptPush, importReceiver, importVapid, vapidJwt } from './webPush.ts'

export interface PushEnv {
  VAPID_PRIVATE_KEY?: string
  PUSH_RATE_LIMIT: { limit(input: { key: string }): Promise<{ success: boolean }> }
}

export interface PushContext {
  waitUntil(promise: Promise<unknown>): void
}

function pushEndpoint(value: unknown) {
  if (typeof value !== 'string') return
  const url = URL.canParse(value) ? new URL(value) : undefined
  if (!url || url.protocol !== 'https:' || url.port || url.username || url.password || url.hash) return
  const host = url.hostname
  if (host === 'web.push.apple.com' || host === 'fcm.googleapis.com' ||
      host === 'updates.push.services.mozilla.com' || host.endsWith('.notify.windows.com')) return url
}

function readKey(value: unknown, length: number) {
  if (typeof value !== 'string' || !/^[\w-]+={0,2}$/.test(value)) throw new Error('Invalid subscription key')
  const key = decode(value)
  if (key.length !== length) throw new Error('Invalid subscription key size')
  return key
}

async function readDemo(request: Request) {
  const reader = request.body?.pipeThrough(new TextDecoderStream()).getReader()
  if (!reader) throw new Error('Missing body')
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    text += value
    if (text.length > 4096) {
      await reader.cancel()
      throw new Error('Body too large')
    }
  }
  const { subscription, delay = 10, count } = JSON.parse(text)
  const endpoint = pushEndpoint(subscription?.endpoint)
  if (!endpoint || ![5, 10, 20].includes(delay) || !Number.isInteger(count) || count < 0 || count > 40) {
    throw new Error('Invalid demo request')
  }
  const receiver = await importReceiver(readKey(subscription.keys?.p256dh, 65))
  const auth = readKey(subscription.keys?.auth, 16)
  return { endpoint, receiver, auth, delay, count }
}

export async function push(request: Request, env: PushEnv, ctx: PushContext) {
  const isKey = new URL(request.url).pathname === '/api/push/key'
  const method = isKey ? 'GET' : 'POST'
  const respond = (body: object, status = 200, headers?: HeadersInit) =>
    Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
  if (request.method !== method) return respond({ error: 'Method not allowed' }, 405, { Allow: method })
  if (!env.VAPID_PRIVATE_KEY) return respond({ error: 'Notifications unavailable' }, 503)
  if (!isKey) {
    const key = request.headers.get('CF-Connecting-IP') ?? 'unknown'
    if (!(await env.PUSH_RATE_LIMIT.limit({ key })).success) {
      return respond({ error: 'Try again in a minute' }, 429, { 'Retry-After': '60' })
    }
  }

  try {
    const { key, publicKey } = await importVapid(env.VAPID_PRIVATE_KEY)
    if (isKey) return respond({ publicKey })

    const demo = await readDemo(request).catch(() => undefined)
    if (!demo) return respond({ error: 'Invalid demo request' }, 400)
    const { endpoint, receiver, auth, delay, count } = demo
    const message = count > 0
      ? `Your attending sent feedback on ${count} ${count === 1 ? 'read' : 'reads'} from last night.`
      : 'Open Debrief to review last night’s reads.'
    const body = await encryptPush(new TextEncoder().encode(JSON.stringify({ body: message })), receiver, auth)
    const token = await vapidJwt(key, endpoint.origin)
    ctx.waitUntil((async () => {
      await new Promise((resolve) => setTimeout(resolve, delay * 1000))
      const response = await fetch(endpoint, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
        headers: {
          Authorization: `vapid t=${token}, k=${publicKey}`,
          'Content-Encoding': 'aes128gcm',
          'Content-Type': 'application/octet-stream',
          TTL: '60',
          Urgency: 'high',
        },
        body,
      })
      if (!response.ok) console.warn('Push delivery rejected', response.status)
      await response.body?.cancel()
    })().catch(() => console.warn('Push delivery failed')))
    return respond({ delay }, 202)
  } catch {
    return respond({ error: 'Notifications unavailable' }, 503)
  }
}
