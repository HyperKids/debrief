import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { DraftCounter, draft, draftQuota } from '../worker/draft.ts'

const input = { exam: 'XR chest', indication: 'Cough', prelim: 'Clear lungs.', final: 'Hyperinflation.' }

function post(body = JSON.stringify(input), headers = {}) {
  return new Request('https://example.test/api/draft', { method: 'POST', headers, body })
}

test('applies quota changes and resets by Pacific calendar day', () => {
  const quota = (iso) => draftQuota(Date.parse(iso))
  assert.equal(quota('2026-12-04T19:59:59.999Z').cap, 5000)
  assert.equal(quota('2026-12-04T20:00:00Z').cap, 300)
  assert.equal(quota('2026-12-07T07:59:59.999Z').cap, 300)
  assert.equal(quota('2026-12-07T08:00:00Z').cap, 0)
  assert.notEqual(quota('2026-12-04T07:59:59Z').day, quota('2026-12-04T08:00:00Z').day)
  assert.equal(quota('2026-12-04T19:59:59Z').day, quota('2026-12-04T20:00:00Z').day)
})

test('enforces the reduced cap using the same Pacific day count', async (t) => {
  const date = t.mock.method(Date, 'now', () => Date.parse('2026-12-04T19:59:59Z'))
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const counter = new DraftCounter({
    storage: {
      sql: { exec: (query, ...args) => {
        const rows = db.prepare(query).all(...args)
        return { toArray: () => rows }
      } },
    },
  })
  db.prepare('INSERT INTO daily VALUES (?, ?)').run(draftQuota(Date.now()).day, 299)
  assert.equal(await counter.fetch().json(), 'allowed')
  date.mock.mockImplementation(() => Date.parse('2026-12-04T20:00:00Z'))
  assert.equal(await counter.fetch().json(), 'daily_cap')
  date.mock.mockImplementation(() => Date.parse('2026-12-05T08:00:00Z'))
  assert.equal(await counter.fetch().json(), 'allowed')
})

test('rejects wrong methods, invalid objects, and oversized UTF-8 bodies', async (t) => {
  t.mock.method(Date, 'now', () => Date.parse('2026-12-03T17:00:00Z'))
  const response = await draft(new Request('https://example.test/api/draft'), {})
  assert.equal(response.status, 405)
  assert.equal(response.headers.get('Allow'), 'POST')
  for (const body of ['invalid', 'null', JSON.stringify({ ...input, exam: 4 }), JSON.stringify({ ...input, extra: '' })]) {
    assert.equal((await draft(post(body), {})).status, 400)
  }
  assert.equal((await draft(post(undefined, { 'Content-Length': '12289' }), {})).status, 413)
  assert.equal((await draft(post(JSON.stringify({ ...input, final: 'é'.repeat(6144) })), {})).status, 413)
  const exact = JSON.stringify({ ...input, final: '' }).padEnd(12288)
  assert.deepEqual(await (await draft(post(exact), {})).json(), { source: 'fallback', reason: 'missing_key' })
})

test('drafts with the requested SDK options and handles refused or capped calls', async (t) => {
  const date = t.mock.method(Date, 'now', () => Date.parse('2026-12-03T17:00:00Z'))
  const result = { severity: 'minor', change: 'Added hyperinflation', feedback: 'Call the hyperinflation.' }
  const create = t.mock.fn(async () => ({
    model: 'mock-model', stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(result) }], usage: { input_tokens: 900, output_tokens: 60 },
  }))
  const Client = t.mock.fn(function () { return { beta: { messages: { create } } } })
  const limit = t.mock.fn(async () => ({ success: true }))
  const reserve = t.mock.fn(async () => Response.json('allowed'))
  const env = {
    ANTHROPIC_API_KEY: 'mock',
    DRAFT_RATE_LIMIT: { limit },
    DRAFT_COUNTER: { idFromName: (name) => name, get: () => ({ fetch: reserve }) },
  }
  const send = () => draft(post(undefined, { 'CF-Connecting-IP': '192.0.2.1' }), env, Client)
  const { ms, ...response } = await (await send()).json()
  assert.ok(ms >= 0)
  assert.deepEqual(response, { source: 'live', model: 'mock-model', ...result, usage: { input: 900, output: 60 } })
  assert.deepEqual(limit.mock.calls[0].arguments, [{ key: '192.0.2.1' }])
  assert.deepEqual(Client.mock.calls[0].arguments, [{ apiKey: 'mock', maxRetries: 0, timeout: 8000, logLevel: 'off' }])
  const [params] = create.mock.calls[0].arguments
  assert.equal(params.model, 'claude-sonnet-5-5')
  assert.equal(params.max_tokens, 1024)
  assert.equal(params.fallbacks, 'default')
  assert.deepEqual(params.betas, ['server-side-fallback-2026-07-01'])
  assert.equal(params.output_config.effort, 'low')
  assert.deepEqual(JSON.parse(params.messages[0].content), input)
  for (const field of ['thinking', 'temperature', 'top_p', 'top_k']) assert.ok(!Object.hasOwn(params, field))
  for (const reason of ['refusal', 'max_tokens']) {
    create.mock.mockImplementationOnce(async () => ({ stop_reason: reason }))
    assert.deepEqual(await (await send()).json(), { source: 'fallback', reason })
  }
  reserve.mock.mockImplementationOnce(async () => Response.json('daily_cap'))
  assert.deepEqual(await (await send()).json(), { source: 'fallback', reason: 'daily_cap' })
  limit.mock.mockImplementationOnce(async () => ({ success: false }))
  assert.deepEqual(await (await send()).json(), { source: 'fallback', reason: 'rate_limited' })
  date.mock.mockImplementation(() => Date.parse('2026-12-07T08:00:00Z'))
  assert.deepEqual(await (await send()).json(), { source: 'fallback', reason: 'disabled' })
  assert.equal(create.mock.callCount(), 3)
  assert.equal(reserve.mock.callCount(), 4)
})

test('skips the model when the attending signs unedited or only attests', async () => {
  const send = (prelim, final) => draft(post(JSON.stringify({ ...input, prelim, final })), {})
  const unchanged = await (await send('Clear lungs.', 'Clear lungs.')).json()
  assert.equal(unchanged.severity, 'none')
  assert.deepEqual(unchanged.usage, { input: 0, output: 0 })
  const attested = await (await send('Clear lungs.', 'Clear lungs.\n\nI have personally reviewed the images and agree with the report as amended.')).json()
  assert.equal(attested.severity, 'wording')
  assert.deepEqual(await (await send('Clear lungs.', 'Clear lungs. Small effusion.')).json(), { source: 'fallback', reason: 'missing_key' })
})

test('drafts through any OpenAI-compatible server when configured', async (t) => {
  t.mock.method(Date, 'now', () => Date.parse('2026-12-03T17:00:00Z'))
  const result = { severity: 'major', change: 'Missed: pneumothorax', feedback: 'Missed small right pneumothorax.' }
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({
    model: 'local-model', choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(result) } }],
    usage: { prompt_tokens: 1200, completion_tokens: 40 },
  }))
  const env = {
    LLM_BASE_URL: 'http://llm.hospital.local/v1/', LLM_API_KEY: 'k', LLM_MODEL: 'local-model',
    DRAFT_RATE_LIMIT: { limit: async () => ({ success: true }) },
    DRAFT_COUNTER: { idFromName: (name) => name, get: () => ({ fetch: async () => Response.json('allowed') }) },
  }
  const { ms, ...response } = await (await draft(post(), env)).json()
  assert.ok(ms >= 0)
  assert.deepEqual(response, { source: 'live', model: 'local-model', ...result, usage: { input: 1200, output: 40 } })
  const [url, init] = fetch.mock.calls[0].arguments
  assert.equal(url, 'http://llm.hospital.local/v1/chat/completions')
  assert.equal(init.headers.Authorization, 'Bearer k')
  const body = JSON.parse(init.body)
  assert.equal(body.model, 'local-model')
  assert.equal(body.messages[0].role, 'system')
  assert.deepEqual(JSON.parse(body.messages[1].content), input)
  assert.equal(body.response_format.json_schema.strict, true)
  fetch.mock.mockImplementationOnce(async () => Response.json({ choices: [{ finish_reason: 'length', message: { content: '' } }] }))
  assert.deepEqual(await (await draft(post(), env)).json(), { source: 'fallback', reason: 'max_tokens' })
})
