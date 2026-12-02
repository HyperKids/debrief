import assert from 'node:assert/strict'
import test from 'node:test'
import { pairHistory } from '../src/integration/fhir.ts'
import { pairOru } from '../src/integration/hl7v2.ts'
import { iidUrl, renderedFrameUrl } from '../src/integration/viewer-link.ts'
import { finalOru, preliminaryOru } from './sample-oru.mjs'

test('pairs newest final with the preceding preliminary from the same study', () => {
  const resource = {
    resourceType: 'DiagnosticReport',
    id: 'demo',
    subject: { reference: 'Patient/demo' },
    study: [{ reference: 'ImagingStudy/demo' }],
  }
  const prelim = { ...resource, status: 'preliminary', meta: { versionId: 'pre' }, conclusion: 'Clear.' }
  const final = {
    ...resource,
    status: 'final',
    meta: { versionId: 'signed', lastUpdated: '2026-12-01T14:00:00Z' },
    presentedForm: [{ contentType: 'text/plain; charset=utf-8', data: Buffer.from('Opacité.').toString('base64') }],
  }
  const history = (...reports) => ({ entry: reports.map((r) => r && { resource: r }).filter(Boolean) })
  const pair = pairHistory(history(undefined, final, { ...prelim, id: 'other' }, prelim))
  assert.deepEqual(pair, {
    id: 'demo',
    patientRef: 'Patient/demo',
    studyRef: 'ImagingStudy/demo',
    prelim: { text: 'Clear.', versionId: 'pre', timestamp: undefined },
    final: { text: 'Opacité.', versionId: 'signed', timestamp: '2026-12-01T14:00:00Z' },
  })
  assert.equal(pairHistory(history(prelim, final)), undefined)
})

test('pairs ORU messages by order and patient, using OBR-25', () => {
  const pairs = pairOru([finalOru.replaceAll('\r', '\r\n'), preliminaryOru])
  assert.equal(pairs.length, 1)
  assert.deepEqual(pairs[0], {
    id: 'DEMO-A1',
    patientRef: 'DEMO-1',
    prelim: { text: 'No focal opacity.', versionId: 'Demo-1', timestamp: '20261201040500' },
    final: {
      text: 'No focal opacity.\nHyperinflation & flattened diaphragms.',
      versionId: 'Demo-2',
      timestamp: '20261201083100',
    },
  })
  assert.deepEqual(pairOru([preliminaryOru, finalOru.replace('DEMO-1^^^', 'DEMO-2^^^')]), [])
})

test('uses the appropriate IID parameter and encodes the identifier', () => {
  const base = 'https://viewer.example/iid?lang=en&accessionNumber=old'
  assert.equal(iidUrl(base, { studyUID: '1.2.3' }), 'https://viewer.example/iid?lang=en&requestType=STUDY&studyUID=1.2.3')
  assert.equal(iidUrl(base, { accession: 'A 1' }), 'https://viewer.example/iid?lang=en&requestType=STUDY&accessionNumber=A+1')
  assert.equal(iidUrl(base, { patientID: 'P1^^^H' }), 'https://viewer.example/iid?lang=en&requestType=PATIENT&patientID=P1%5E%5E%5EH')
})

test('targets a specific WADO-RS rendered frame', () => {
  assert.equal(
    renderedFrameUrl('https://images.example/dicomweb/', { studyUID: '1.2', seriesUID: '1.3', instanceUID: '1.4', frame: 2 }),
    'https://images.example/dicomweb/studies/1.2/series/1.3/instances/1.4/frames/2/rendered',
  )
})
