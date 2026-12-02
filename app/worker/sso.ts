export interface SsoEnv {
  OIDC_ISSUER?: string
  OIDC_CLIENT_ID?: string
  OIDC_CLIENT_SECRET?: string
  OIDC_REDIRECT_URI?: string
  SSO_COOKIE_SECRET?: string
}

interface Discovery {
  issuer: string
  authorization_endpoint: string
  token_endpoint: string
  jwks_uri: string
  token_endpoint_auth_methods_supported?: string[]
}

interface SigningKey extends JsonWebKey {
  kid?: string
}

interface Identity {
  sub: string
  name: string | null
  email: string | null
}

interface Session extends Identity {
  exp: number
}

interface Login {
  state: string
  nonce: string
  verifier: string
  exp: number
}

interface Cached<T> {
  data: T
  expires: number
}

const discoveryCache = new Map<string, Cached<Discovery>>()
const jwksCache = new Map<string, Cached<{ keys: SigningKey[] }>>()
const loginCookie = '__Host-debrief-oidc'
const sessionCookie = '__Host-debrief-session'
const loginAge = 600
const sessionAge = 12 * 60 * 60
const leeway = 60
const encoder = new TextEncoder()
const decoder = new TextDecoder()
const now = () => Math.floor(Date.now() / 1000)
const responseHeaders = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }

function base64url(bytes: Uint8Array): string {
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function decode(value: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('Invalid encoding')
  return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), (char) => char.charCodeAt(0))
}

function random() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)))
}

function cookie(name: string, value: string, age: number) {
  return `${name}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`
}

async function seal(value: Login | Session, key: CryptoKey, context: string) {
  const payload = base64url(encoder.encode(JSON.stringify(value)))
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(context + '.' + payload))
  return payload + '.' + base64url(new Uint8Array(signature))
}

async function unseal<T extends Login | Session>(request: Request, name: string, key: CryptoKey, context: string): Promise<T> {
  const prefix = name + '='
  const [payload, signature, extra] = (request.headers.get('Cookie') ?? '').split(';')
    .map((part) => part.trim()).find((part) => part.startsWith(prefix))?.slice(prefix.length).split('.') ?? []
  if (!payload || !signature || extra !== undefined ||
    !await crypto.subtle.verify('HMAC', key, decode(signature), encoder.encode(context + '.' + payload))) {
    throw new Error('Invalid cookie')
  }
  const value = JSON.parse(decoder.decode(decode(payload))) as T
  if (value.exp <= now()) throw new Error('Expired cookie')
  return value
}

function httpsUrl(value: string): URL {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) throw new Error('Invalid URL')
  return url
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(httpsUrl(url), { ...init, redirect: 'error', signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error('Provider request failed')
  return response.json() as Promise<T>
}

async function cachedJson<T>(cache: Map<string, Cached<T>>, url: string, refresh = false): Promise<T> {
  const cached = cache.get(url)
  if (!refresh && cached && cached.expires > now()) return cached.data
  const data = await fetchJson<T>(url)
  cache.set(url, { data, expires: now() + 300 })
  return data
}

async function exchange(provider: Discovery, code: string, login: Login, clientId: string, redirectUri: string, secret?: string) {
  const body = new URLSearchParams({
    grant_type: 'authorization_code', code, redirect_uri: redirectUri, code_verifier: login.verifier,
  })
  const headers = new Headers({ 'Content-Type': 'application/x-www-form-urlencoded' })
  const methods = provider.token_endpoint_auth_methods_supported ?? ['client_secret_basic']
  if (secret && methods.includes('client_secret_basic')) {
    const formEncode = (value: string) => new URLSearchParams({ '': value }).toString().slice(1)
    headers.set('Authorization', 'Basic ' + btoa(formEncode(clientId) + ':' + formEncode(secret)))
  } else {
    body.set('client_id', clientId)
    if (secret) {
      if (!methods.includes('client_secret_post')) throw new Error('Unsupported client authentication')
      body.set('client_secret', secret)
    }
  }
  return fetchJson<{ id_token: string }>(provider.token_endpoint, { method: 'POST', headers, body })
}

async function verifyToken(token: string, provider: Discovery, clientId: string, nonce: string): Promise<Identity> {
  const [header, payload, signature, extra] = token.split('.')
  if (!header || !payload || !signature || extra !== undefined) throw new Error('Invalid token')
  const { alg, kid, crit } = JSON.parse(decoder.decode(decode(header)))
  const rsa = alg === 'RS256'
  if ((!rsa && alg !== 'ES256') || crit !== undefined || (kid !== undefined && typeof kid !== 'string')) {
    throw new Error('Invalid token header')
  }

  const findKey = ({ keys }: { keys: SigningKey[] }) => {
    const matches = keys.filter((key) => (kid === undefined || key.kid === kid) &&
      key.kty === (rsa ? 'RSA' : 'EC') && (rsa || key.crv === 'P-256') &&
      (key.alg === undefined || key.alg === alg) && (key.use === undefined || key.use === 'sig'))
    return matches.length === 1 ? matches[0] : undefined
  }
  const uri = provider.jwks_uri
  const jwk = findKey(await cachedJson(jwksCache, uri)) ?? findKey(await cachedJson(jwksCache, uri, true))
  if (!jwk) throw new Error('Signing key unavailable')
  const algorithm = rsa ? 'RSASSA-PKCS1-v1_5' : 'ECDSA'
  const key = await crypto.subtle.importKey('jwk', jwk, {
    name: algorithm, hash: 'SHA-256', ...(rsa ? {} : { namedCurve: 'P-256' }),
  }, false, ['verify'])
  if (!await crypto.subtle.verify({ name: algorithm, hash: 'SHA-256' }, key, decode(signature),
    encoder.encode(header + '.' + payload))) throw new Error('Invalid signature')

  const claims = JSON.parse(decoder.decode(decode(payload)))
  const audiences: unknown[] = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
  const time = now()
  if (claims.iss !== provider.issuer || !audiences.includes(clientId) ||
    audiences.some((aud) => typeof aud !== 'string' || !aud) ||
    ((audiences.length > 1 || claims.azp !== undefined) && claims.azp !== clientId) ||
    !Number.isFinite(claims.exp) || !Number.isFinite(claims.iat) ||
    claims.exp <= time - leeway || claims.iat > time + leeway || claims.iat > claims.exp ||
    (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > time + leeway)) ||
    claims.nonce !== nonce || typeof claims.sub !== 'string' || !claims.sub) {
    throw new Error('Invalid claims')
  }
  return {
    sub: claims.sub,
    name: typeof claims.name === 'string' ? claims.name : null,
    email: typeof claims.email === 'string' ? claims.email : null,
  }
}

export async function sso(request: Request, env: SsoEnv): Promise<Response> {
  const { OIDC_ISSUER: issuer, OIDC_CLIENT_ID: clientId, OIDC_REDIRECT_URI: redirectUri,
    OIDC_CLIENT_SECRET: clientSecret, SSO_COOKIE_SECRET: cookieSecret } = env
  const url = new URL(request.url)
  const route = url.pathname
  if (!issuer || !['/api/sso/login', '/api/sso/callback', '/api/sso/me', '/api/sso/logout'].includes(route)) {
    return new Response('Not found', { status: 404 })
  }
  const headers = new Headers(responseHeaders)
  if (request.method !== 'GET') {
    headers.set('Allow', 'GET')
    return new Response('Method not allowed', { status: 405, headers })
  }
  if (route === '/api/sso/logout') {
    headers.append('Set-Cookie', cookie(sessionCookie, '', 0))
    headers.append('Set-Cookie', cookie(loginCookie, '', 0))
    return new Response(null, { status: 204, headers })
  }
  if (route === '/api/sso/callback') headers.append('Set-Cookie', cookie(loginCookie, '', 0))

  try {
    if (!clientId || !redirectUri || !cookieSecret) throw new Error('Missing configuration')
    const callback = httpsUrl(redirectUri)
    if (callback.origin !== url.origin || callback.pathname !== '/api/sso/callback') {
      throw new Error('Invalid callback')
    }
    const key = await crypto.subtle.importKey('raw', encoder.encode(cookieSecret),
      { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
    const context = JSON.stringify([issuer, clientId, redirectUri])
    if (route === '/api/sso/me') {
      const { sub, name, email } = await unseal<Session>(request, sessionCookie, key, sessionCookie + context)
      return Response.json({ sub, name, email }, { headers })
    }

    const provider = await cachedJson(discoveryCache, issuer.replace(/\/$/, '') + '/.well-known/openid-configuration')
    if (provider.issuer !== issuer) throw new Error('Issuer mismatch')
    if (route === '/api/sso/login') {
      const login = { state: random(), nonce: random(), verifier: random(), exp: now() + loginAge }
      const challenge = await crypto.subtle.digest('SHA-256', encoder.encode(login.verifier))
      const authorize = httpsUrl(provider.authorization_endpoint)
      for (const [name, value] of Object.entries({
        client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'openid profile email',
        code_challenge: base64url(new Uint8Array(challenge)), code_challenge_method: 'S256',
        state: login.state, nonce: login.nonce,
      })) authorize.searchParams.set(name, value)
      headers.append('Set-Cookie', cookie(loginCookie, await seal(login, key, loginCookie + context), loginAge))
      headers.set('Location', authorize.href)
      return new Response(null, { status: 302, headers })
    }

    const login = await unseal<Login>(request, loginCookie, key, loginCookie + context)
    const code = url.searchParams.get('code')
    if (!code || url.searchParams.has('error') || url.searchParams.get('state') !== login.state) {
      throw new Error('Invalid authorization response')
    }
    const { id_token } = await exchange(provider, code, login, clientId, redirectUri, clientSecret)
    const identity = await verifyToken(id_token, provider, clientId, login.nonce)
    const session = await seal({ ...identity, exp: now() + sessionAge }, key, sessionCookie + context)
    headers.append('Set-Cookie', cookie(sessionCookie, session, sessionAge))
    headers.set('Location', '/app')
    return new Response(null, { status: 302, headers })
  } catch {
    return new Response('Sign-in required', { status: 401, headers })
  }
}
