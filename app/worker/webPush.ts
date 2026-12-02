const p256 = { name: 'ECDH', namedCurve: 'P-256' }
const es256 = { name: 'ECDSA', namedCurve: 'P-256' }
const utf8 = (text: string) => new TextEncoder().encode(text)

function join(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(parts.reduce((size, part) => size + part.length, 0))
  let offset = 0
  for (const part of parts) {
    bytes.set(part, offset)
    offset += part.length
  }
  return bytes
}

export function decode(value: string) {
  return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0))
}

export function encode(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export async function importVapid(secret: string) {
  const jwk: JsonWebKey = JSON.parse(secret)
  const key = await crypto.subtle.importKey('jwk', jwk, es256, false, ['sign'])
  const publicKey = encode(join(Uint8Array.of(4), decode(jwk.x!), decode(jwk.y!)))
  return { key, publicKey }
}

export async function vapidJwt(key: CryptoKey, audience: string, now = Date.now()) {
  const header = encode(utf8(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const claims = encode(utf8(JSON.stringify({
    aud: audience,
    exp: Math.floor(now / 1000) + 3600,
    sub: 'https://debrief.iyk.gg',
  })))
  const input = `${header}.${claims}`
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8(input))
  return `${input}.${encode(new Uint8Array(signature))}`
}

export function importReceiver(publicKey: Uint8Array<ArrayBuffer>) {
  return crypto.subtle.importKey('raw', publicKey, p256, true, [])
}

async function hkdf(input: ArrayBuffer, salt: Uint8Array<ArrayBuffer>, info: Uint8Array<ArrayBuffer>, bits: number) {
  const key = await crypto.subtle.importKey('raw', input, 'HKDF', false, ['deriveBits'])
  return crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bits)
}

export async function encryptPush(
  plaintext: Uint8Array,
  receiver: CryptoKey,
  auth: Uint8Array<ArrayBuffer>,
  sender?: CryptoKeyPair,
  salt = crypto.getRandomValues(new Uint8Array(16)),
) {
  const recordSize = 4096
  if (plaintext.length > recordSize - 86 - 17) throw new RangeError('Push payload too large')
  const { privateKey, publicKey } = sender ?? await crypto.subtle.generateKey(p256, true, ['deriveBits'])
  const senderBytes = new Uint8Array(await crypto.subtle.exportKey('raw', publicKey))
  const receiverBytes = new Uint8Array(await crypto.subtle.exportKey('raw', receiver))
  const secret = await crypto.subtle.deriveBits({ name: 'ECDH', public: receiver }, privateKey, 256)
  const info = join(utf8('WebPush: info\0'), receiverBytes, senderBytes)
  const ikm = await hkdf(secret, auth, info, 256)
  const cek = await hkdf(ikm, salt, utf8('Content-Encoding: aes128gcm\0'), 128)
  const nonce = await hkdf(ikm, salt, utf8('Content-Encoding: nonce\0'), 96)
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce }, key, join(plaintext, Uint8Array.of(2)),
  )
  const header = new Uint8Array(5)
  new DataView(header.buffer).setUint32(0, recordSize)
  header[4] = senderBytes.length
  return join(salt, header, senderBytes, new Uint8Array(ciphertext))
}
