import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import test from 'node:test'
import worker from '../worker/index.ts'

const origin = 'https://debrief.test'
const redirectUri = origin + '/api/sso/callback'
const clientId = 'debrief'
const clientSecret = 'test secret:1'
const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 })
const rotated = generateKeyPairSync('rsa', { modulusLength: 2048 })
const ec = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
const identity = { sub: 'resident-1', name: 'Demo Résident', email: 'resident@example.test' }

function request(path, env, cookie) {
  return worker.fetch(new Request(new URL(path, origin), { headers: cookie ? { Cookie: cookie } : {} }), env)
}

function mockProvider(t, { alg = 'RS256', auth = 'client_secret_basic' } = {}) {
  const issuer = 'https://idp.test/' + encodeURIComponent(t.name) + '/'
  const env = {
    OIDC_ISSUER: issuer, OIDC_CLIENT_ID: clientId, OIDC_REDIRECT_URI: redirectUri,
    OIDC_CLIENT_SECRET: auth === 'none' ? undefined : clientSecret,
    SSO_COOKIE_SECRET: 'a test key used only by the mock flow',
  }
  const initial = alg === 'RS256' ? rsa : ec
  const mock = {
    discovery: 0, jwks: 0, exchanges: 0, kid: 'initial', publicKey: initial.publicKey,
    privateKey: initial.privateKey, overrides: {},
  }
  let authorization
  function assertProvider(check) {
    try {
      return check()
    } catch (error) {
      t.diagnostic(error.stack)
      throw error
    }
  }
  const providerFetch = t.mock.method(globalThis, 'fetch', async (url, init) => assertProvider(() => {
    const endpoint = new URL(url)
    switch (endpoint.origin + endpoint.pathname) {
      case issuer + '.well-known/openid-configuration':
        mock.discovery++
        return Response.json({
          issuer, authorization_endpoint: issuer + 'authorize', token_endpoint: issuer + 'token',
          jwks_uri: issuer + 'jwks', token_endpoint_auth_methods_supported: [auth],
        })
      case issuer + 'authorize': {
        authorization = endpoint.searchParams
        assert.equal(authorization.get('response_type'), 'code')
        assert.equal(authorization.get('client_id'), clientId)
        assert.equal(authorization.get('redirect_uri'), redirectUri)
        assert.equal(authorization.get('scope'), 'openid profile email')
        assert.equal(authorization.get('code_challenge_method'), 'S256')
        for (const param of ['state', 'nonce', 'code_challenge']) {
          assert.match(authorization.get(param), /^[A-Za-z0-9_-]{43}$/)
        }
        const callback = new URL(redirectUri)
        callback.searchParams.set('state', authorization.get('state'))
        callback.searchParams.set('code', 'single-use-code')
        return Response.redirect(callback)
      }
      case issuer + 'token': {
        mock.exchanges++
        assert.equal(init.method, 'POST')
        assert.equal(init.body.get('grant_type'), 'authorization_code')
        assert.equal(init.body.get('code'), 'single-use-code')
        assert.equal(init.body.get('redirect_uri'), redirectUri)
        assert.equal(createHash('sha256').update(init.body.get('code_verifier')).digest('base64url'),
          authorization.get('code_challenge'))
        if (auth === 'client_secret_basic') {
          assert.equal(init.headers.get('Authorization'), 'Basic ' + btoa('debrief:test+secret%3A1'))
          assert.equal(init.body.has('client_secret'), false)
        } else {
          assert.equal(init.headers.has('Authorization'), false)
          assert.equal(init.body.get('client_id'), clientId)
          assert.equal(init.body.get('client_secret'), env.OIDC_CLIENT_SECRET ?? null)
        }
        const time = Math.floor(Date.now() / 1000)
        const claims = {
          ...identity, iss: issuer, aud: clientId, iat: time, exp: time + 300,
          nonce: authorization.get('nonce'), ...mock.overrides,
        }
        const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
        const message = encode({ alg, kid: mock.kid }) + '.' + encode(claims)
        const signature = sign('sha256', Buffer.from(message), { key: mock.privateKey, dsaEncoding: 'ieee-p1363' })
        return Response.json({ id_token: message + '.' + signature.toString('base64url') })
      }
      case issuer + 'jwks':
        mock.jwks++
        return Response.json({ keys: [{ ...mock.publicKey.export({ format: 'jwk' }), kid: mock.kid, alg, use: 'sig' }] })
      default:
        assert.fail('Unexpected provider request ' + endpoint)
    }
  }))

  async function flow(changeState = false) {
    const login = await request('/api/sso/login', env)
    assert.equal(login.status, 302)
    const [transaction] = login.headers.getSetCookie()
    assert.match(transaction, /; Max-Age=600; HttpOnly; Secure; SameSite=Lax$/)
    const authorization = await providerFetch(login.headers.get('Location'))
    const callback = new URL(authorization.headers.get('Location'))
    if (changeState) callback.searchParams.set('state', 'wrong-state')
    return request(callback, env, transaction.split(';')[0])
  }

  return { env, mock, flow }
}

async function signedIn(response, env) {
  assert.equal(response.status, 302)
  assert.equal(response.headers.get('Location'), '/app')
  const [cleared, session] = response.headers.getSetCookie()
  assert.match(cleared, /^__Host-debrief-oidc=; Path=\/; Max-Age=0;/)
  assert.match(session, /; Max-Age=43200; HttpOnly; Secure; SameSite=Lax$/)
  const cookie = session.split(';')[0]
  const me = await request('/api/sso/me', env, cookie)
  assert.equal(me.status, 200)
  assert.deepEqual(await me.json(), identity)
  return cookie
}

test('signs in through the Worker, reads the session, and clears it on logout', async (t) => {
  const { env, flow } = mockProvider(t)
  assert.equal((await request('/api/sso/me', env)).status, 401)
  const cookie = await signedIn(await flow(), env)
  assert.equal((await request('/api/sso/me', env, cookie.replace(/=./, '=!'))).status, 401)
  const logout = await request('/api/sso/logout', env, cookie)
  assert.equal(logout.status, 204)
  const [cleared] = logout.headers.getSetCookie()
  assert.match(cleared, /^__Host-debrief-session=; Path=\/; Max-Age=0;/)
  assert.equal((await request('/api/sso/me', env, cleared.split(';')[0])).status, 401)
})

test('supports public clients with ES256 ID tokens', async (t) => {
  const { env, flow } = mockProvider(t, { alg: 'ES256', auth: 'none' })
  await signedIn(await flow(), env)
})

test('supports client_secret_post when advertised', async (t) => {
  const { env, flow } = mockProvider(t, { auth: 'client_secret_post' })
  await signedIn(await flow(), env)
})

test('rejects bad state before exchanging the code', async (t) => {
  const { mock, flow } = mockProvider(t)
  assert.equal((await flow(true)).status, 401)
  assert.equal(mock.exchanges, 0)
})

for (const [label, overrides] of [
  ['wrong nonce', { nonce: 'wrong' }],
  ['wrong audience', { aud: 'other-app' }],
  ['wrong issuer', { iss: 'https://other.test/' }],
  ['future issuance', { iat: Date.now() / 1000 + 120 }],
  ['expired token', { exp: Date.now() / 1000 - 120, iat: Date.now() / 1000 - 240 }],
]) {
  test('rejects ' + label, async (t) => {
    const { mock, flow } = mockProvider(t)
    mock.overrides = overrides
    const response = await flow()
    assert.equal(response.status, 401)
    assert.equal(await response.text(), 'Sign-in required')
    assert.equal(mock.exchanges, 1)
  })
}

test('rejects a bad signature', async (t) => {
  const { mock, flow } = mockProvider(t)
  mock.privateKey = rotated.privateKey
  assert.equal((await flow()).status, 401)
  assert.equal(mock.jwks, 1)
})

test('caches discovery and JWKS and refetches JWKS when the kid rotates', async (t) => {
  const { env, mock, flow } = mockProvider(t)
  await signedIn(await flow(), env)
  await signedIn(await flow(), env)
  assert.equal(mock.discovery, 1)
  assert.equal(mock.jwks, 1)
  Object.assign(mock, rotated, { kid: 'rotated' })
  await signedIn(await flow(), env)
  assert.equal(mock.discovery, 1)
  assert.equal(mock.jwks, 2)
})

test('returns 404 for every SSO route when disabled', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => assert.fail('SSO is disabled'))
  for (const path of ['login', 'callback', 'me', 'logout']) {
    assert.equal((await request('/api/sso/' + path, {})).status, 404)
  }
  assert.equal(fetch.mock.callCount(), 0)
})
