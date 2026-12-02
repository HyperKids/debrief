import { generateKeyPairSync } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const directory = new URL('../../scratch/', import.meta.url)
const file = new URL('vapid-private.jwk', directory)
const { x, y } = publicKey.export({ format: 'jwk' })
mkdirSync(directory, { recursive: true })
writeFileSync(file, JSON.stringify(privateKey.export({ format: 'jwk' })), { mode: 0o600, flag: 'wx' })
console.log(Buffer.concat([Buffer.of(4), Buffer.from(x, 'base64url'), Buffer.from(y, 'base64url')]).toString('base64url'))
