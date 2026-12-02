import { demoReports, makeReport, savedCases } from '../src/integration/cases.ts'
import type { CasesResponse, DemoReport, IntegrationCase } from '../src/integration/cases'
import { pairHistory } from '../src/integration/fhir.ts'
import { renderedFrameUrl } from '../src/integration/viewer-link.ts'
import type { DiagnosticReport, HistoryBundle } from '../src/integration/fhir'

import { draft, type DraftEnv } from './draft.ts'

import { push, type PushContext, type PushEnv } from './push.ts'

import { sso, type SsoEnv } from './sso.ts'

export { DraftCounter } from './draft.ts'

interface Env extends DraftEnv, PushEnv, SsoEnv {
  SIIM_API_KEY?: string
}

const fhirBase = 'https://hackathon.siim.org/fhir/'
const dicomwebBase = 'https://hackathon.siim.org/dicomweb/'
const mime = 'application/fhir+json'
let pending: Promise<CasesResponse> | undefined

function retryDelay(header: string | null): number {
  if (!header) return 1000
  return /^\d+$/.test(header) ? Number(header) * 1000 : Math.max(0, Date.parse(header) - Date.now())
}

function sameDemo(report: DiagnosticReport, demo: DemoReport): boolean {
  if (report.status !== 'preliminary' && report.status !== 'final') return false
  const study = report.study?.[0]?.reference
  const expected = makeReport(demo, report.status, study)
  return report.resourceType === 'DiagnosticReport' && report.id === demo.id &&
    report.subject?.reference === expected.subject?.reference &&
    (!study || study === `ImagingStudy/${demo.study}`) &&
    report.conclusion === expected.conclusion && !report.presentedForm &&
    report.identifier?.some(({ system, value }) => system === expected.identifier?.[0]?.system && value === demo.id) === true
}

async function loadCases(key: string, record: (method: string, path: string, status: number) => void): Promise<CasesResponse> {
  const signal = AbortSignal.timeout(18_000)
  async function call<T>(path: string, init?: RequestInit): Promise<T | undefined> {
    const requestInit = {
      ...init,
      signal,
      redirect: 'manual' as const,
      headers: { Accept: mime, apikey: key, ...init?.headers },
    }
    for (let attempt = 0; ; attempt++) {
      const response = await fetch(fhirBase + path, requestInit)
      record(init?.method ?? 'GET', path, response.status)
      if (response.status === 404 || (response.status === 410 && !init)) return
      if (response.ok) return response.json() as Promise<T>
      const delay = retryDelay(response.headers.get('Retry-After'))
      if (response.status !== 429 || attempt > 0 || !(delay <= 3000)) throw new Error('FHIR request failed')
      await response.body?.cancel()
      await new Promise((resolve) => setTimeout(resolve, delay))
    }
  }

  const patients = new Set<string>()
  const cases: IntegrationCase[] = []
  for (const demo of demoReports) {
    const path = `DiagnosticReport/${demo.id}`
    const historyPath = path + '/_history?_count=10'
    let history = await call<HistoryBundle>(historyPath)
    const reports = history?.entry?.flatMap(({ resource }) => resource ? [resource] : []) ?? []
    const latest = reports[0]
    if (reports.some((report) => !sameDemo(report, demo))) throw new Error('Unexpected report history')
    if (!history || !pairHistory(history)) {
      if (latest && (latest.status !== 'preliminary' || !latest.meta?.versionId)) throw new Error('Incomplete history')
      let study = latest?.study?.[0]?.reference
      if (!latest) {
        if (!patients.has(demo.patient)) {
          const patient = await call<{ resourceType: string; id: string }>(`Patient/${demo.patient}?_elements=id`)
          if (patient?.resourceType !== 'Patient' || patient.id !== demo.patient) throw new Error('Demo patient missing')
          patients.add(demo.patient)
        }
        const ref = `ImagingStudy/${demo.study}`
        const match = await call<{ subject?: { reference: string } }>(ref + '?_elements=subject')
        if (match?.subject?.reference === `Patient/${demo.patient}`) study = ref
      }

      async function write(status: 'preliminary' | 'final', condition: Record<string, string>) {
        return call<DiagnosticReport>(path, {
          method: 'PUT',
          headers: { 'Content-Type': mime, Prefer: 'return=representation', ...condition },
          body: JSON.stringify(makeReport(demo, status, study)),
        })
      }

      const prelim = latest ?? await write('preliminary', { 'If-None-Match': '*' })
      if (!prelim?.meta?.versionId) throw new Error('Missing preliminary version ID')
      await write('final', { 'If-Match': `W/"${prelim.meta.versionId}"` })
      history = await call<HistoryBundle>(historyPath)
    }
    const pair = history && pairHistory(history)
    if (!history || !pair || !pair.prelim.versionId || !pair.final.versionId ||
      !pair.prelim.timestamp || !pair.final.timestamp ||
      history.entry?.some(({ resource }) => resource && !sameDemo(resource, demo))) {
      throw new Error('Missing report versions')
    }
    cases.push({ exam: demo.exam, pair, history, image: pair.studyRef ? demo.image : undefined })
  }
  return { source: 'live', cases }
}

async function keyImage(request: Request, env: Env, id: string): Promise<Response> {
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET' } })
  const demo = demoReports.find((report) => report.id === id)
  if (!demo || !env.SIIM_API_KEY) return new Response('Not found', { status: 404 })
  const cache = (caches as CacheStorage & { default: Cache }).default
  const key = new URL(request.url)
  key.search = ''
  const cached = await cache.match(key.href).catch(() => undefined)
  if (cached) return cached
  try {
    const response = await fetch(`${renderedFrameUrl(dicomwebBase, demo.image)}?viewport=640,640`, {
      headers: { Accept: 'image/jpeg', apikey: env.SIIM_API_KEY },
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    })
    console.info(`DICOMweb GET ${demo.id} ${response.status}`)
    if (!response.ok || response.headers.get('Content-Type')?.split(';')[0] !== 'image/jpeg') throw new Error('DICOMweb request failed')
    const image = new Response(await response.arrayBuffer(), {
      headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=600', 'X-Content-Type-Options': 'nosniff' },
    })
    await cache.put(key.href, image.clone()).catch(() => undefined)
    return image
  } catch {
    return new Response('Image server unavailable', { status: 502, headers: { 'Cache-Control': 'no-store' } })
  }
}

export default {
  async fetch(request: Request, env: Env, ctx: PushContext): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/sso/')) return sso(request, env)
    if (url.pathname === '/api/push/key' || url.pathname === '/api/push/demo') return push(request, env, ctx)
    if (url.pathname === '/api/draft') return draft(request, env)
    const image = url.pathname.match(/^\/api\/dicomweb\/key\/([a-z-]+)$/)
    if (image) return keyImage(request, env, image[1]!)
    if (url.pathname !== '/api/fhir/cases') return new Response('Not found', { status: 404 })
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET' } })
    const respond = (data: CasesResponse, headers?: HeadersInit) =>
      Response.json(data, { headers: { 'Cache-Control': 'no-store', ...headers } })
    if (!env.SIIM_API_KEY) return respond(savedCases())

    url.search = ''
    const cache = (caches as CacheStorage & { default: Cache }).default
    const cached = await cache.match(url.href).catch(() => undefined)
    if (cached) return respond(await cached.json() as CasesResponse, { 'X-FHIR-Cache': 'HIT' })

    try {
      pending ??= (async () => {
        const data = await loadCases(env.SIIM_API_KEY!, (method, path, status) => {
          console.info(`FHIR ${method} ${path} ${status}`)
        })
        await cache.put(url.href, Response.json(data, { headers: { 'Cache-Control': 'public, max-age=600' } }))
          .catch(() => undefined)
        return data
      })().finally(() => { pending = undefined })
      return respond(await pending, { 'X-FHIR-Cache': 'MISS' })
    } catch {
      return respond(savedCases(), { 'X-FHIR-Cache': 'MISS' })
    }
  },
}
