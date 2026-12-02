import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { generateKeyPairSync } from 'node:crypto'
import { push } from '../worker/push.ts'
import { decode, encode, encryptPush, importReceiver, importVapid, vapidJwt } from '../worker/webPush.ts'

const receiverPublic = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4'
const auth = 'BTBZMqHH6r4Tts7J_aSIgg'
const secret = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' })
const endpoint = 'https://fcm.googleapis.com/fcm/send/test'

test('matches the complete RFC 8291 ciphertext and record header', async () => {
  const senderPublic = decode('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8')
  const privateKey = await crypto.subtle.importKey('jwk', {
    kty: 'EC', crv: 'P-256', x: encode(senderPublic.slice(1, 33)), y: encode(senderPublic.slice(33)),
    d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  }, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits'])
  const result = await encryptPush(
    decode('V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24'),
    await importReceiver(decode(receiverPublic)),
    decode(auth),
    { privateKey, publicKey: await importReceiver(senderPublic) },
    decode('DGv6ra1nlYgDCS1FRnbzlw'),
  )
  assert.equal(encode(result),
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN')
})

async function verifyJwt(token, publicKey, now) {
  const [header, claims, signature] = token.split('.')
  const parse = (value) => JSON.parse(new TextDecoder().decode(decode(value)))
  assert.deepEqual(parse(header), { typ: 'JWT', alg: 'ES256' })
  const { aud, exp, sub } = parse(claims)
  assert.equal(aud, new URL(endpoint).origin)
  assert.equal(sub, 'https://debrief.iyk.gg')
  assert.ok(exp > now / 1000 && exp <= now / 1000 + 86400)
  assert.equal(decode(signature).length, 64)
  const verifier = await crypto.subtle.importKey(
    'raw', decode(publicKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'],
  )
  assert.ok(await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' }, verifier, decode(signature),
    new TextEncoder().encode(`${header}.${claims}`),
  ))
}

test('signs an RFC 8292 ES256 token with an origin audience and bounded expiry', async () => {
  const { key, publicKey } = await importVapid(JSON.stringify(secret))
  const now = Date.UTC(2026, 11, 2)
  await verifyJwt(await vapidJwt(key, new URL(endpoint).origin, now), publicKey, now)
})

test('queues a delayed encrypted push and rejects invalid or rate-limited requests', async (t) => {
  let allowed = true
  const env = {
    VAPID_PRIVATE_KEY: JSON.stringify(secret),
    PUSH_RATE_LIMIT: { limit: async ({ key }) => {
      assert.equal(key, '192.0.2.1')
      return { success: allowed }
    } },
  }
  const root = 'https://example.test/api/push/'
  let pending
  const ctx = { waitUntil: (promise) => { pending = promise } }
  const request = (target, delay) => push(new Request(root + 'demo', {
    method: 'POST',
    headers: { 'CF-Connecting-IP': '192.0.2.1' },
    body: JSON.stringify({ subscription: { endpoint: target, keys: { p256dh: receiverPublic, auth } }, delay, count: 3 }),
  }), env, ctx)

  const { publicKey } = await (await push(new Request(root + 'key'), env, ctx)).json()
  for (const target of ['http://fcm.googleapis.com/send', 'https://fcm.googleapis.com.evil.test/', 'https://fcm.googleapis.com:444/']) {
    assert.equal((await request(target)).status, 400)
  }
  assert.equal((await request(endpoint, 30)).status, 400)
  allowed = false
  assert.equal((await request(endpoint)).status, 429)
  assert.equal(pending, undefined)
  allowed = true

  t.mock.timers.enable({ apis: ['setTimeout'] })
  const send = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 201 }))
  const accepted = await request(endpoint)
  assert.equal(accepted.status, 202)
  assert.deepEqual(await accepted.json(), { delay: 10 })
  t.mock.timers.tick(9999)
  assert.equal(send.mock.callCount(), 0)
  t.mock.timers.tick(1)
  await pending
  assert.equal(send.mock.callCount(), 1)
  const [url, options] = send.mock.calls[0].arguments
  assert.equal(url.href, endpoint)
  assert.equal(options.method, 'POST')
  assert.equal(options.redirect, 'error')
  assert.equal(options.headers['Content-Encoding'], 'aes128gcm')
  assert.equal(options.headers.TTL, '60')
  const [, token, sender] = /^vapid t=([^,]+), k=(.+)$/.exec(options.headers.Authorization)
  assert.equal(sender, publicKey)
  await verifyJwt(token, sender, Date.now())
  assert.equal(new DataView(options.body.buffer).getUint32(16), 4096)
  assert.equal(options.body[20], 65)
  assert.ok(options.body.length > 103 && options.body.length <= 4096)
})


test('service worker shows the notice and opens the resident app on tap', async () => {
  const handlers = new Map()
  const shown = []
  const opened = []
  const self = {
    location: { origin: 'https://example.test' },
    addEventListener: (name, handler) => handlers.set(name, handler),
    registration: { showNotification: async (title, options) => shown.push([title, options.body, options.icon]) },
    clients: { matchAll: async () => [], openWindow: async (url) => opened.push(url) },
  }
  runInNewContext(readFileSync(new URL('../../assets/sw.js', import.meta.url), 'utf8'), { self, URL })
  assert.deepEqual([...handlers.keys()], ['push', 'notificationclick'])
  let pending
  const waitUntil = (promise) => { pending = promise }
  const body = 'Your attending sent feedback on 3 reads from last night.'
  handlers.get('push')({ waitUntil, data: { json: () => ({ body }) } })
  await pending
  assert.deepEqual(shown, [['Debrief', body, '/debrief-192.png']])

  let closed = false
  handlers.get('notificationclick')({ waitUntil, notification: { close: () => { closed = true } } })
  await pending
  assert.ok(closed)
  assert.deepEqual(opened, ['https://example.test/app'])
})
