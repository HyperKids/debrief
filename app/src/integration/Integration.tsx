import { useEffect, useState } from 'react'
import { Mark } from '../components/Mark'
import { Report } from '../components/Report'
import { go } from '../router'
import { savedCases } from './cases'
import type { CasesResponse, IntegrationCase } from './cases'
import { iidUrl, renderedFrameUrl } from './viewer-link'
import './Integration.css'

const viewer = import.meta.env.VITE_IID_URL || 'https://viewer.example/iid'
const dicomweb = 'https://hackathon.siim.org/dicomweb/'
const timestampFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric',
  hour: 'numeric', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short',
})

function KeyImage({ id, exam }: { id: string; exam: string }) {
  const [state, setState] = useState<'loading' | 'live' | 'failed'>('loading')
  return (
    <figure className="integration-image">
      <div className="integration-frame">
        {state !== 'failed' && (
          <img src={`${import.meta.env.BASE_URL}api/dicomweb/key/${id}`} alt={`Key image for ${exam}`}
            onLoad={() => setState('live')} onError={() => setState('failed')} />
        )}
        {state !== 'live' && <span role="status">{state === 'loading' ? 'Loading key image…' : 'Key image unavailable'}</span>}
      </div>
      <figcaption>{state === 'live' ? 'Live from PACS · DICOMweb' : 'PACS · DICOMweb'}</figcaption>
    </figure>
  )
}

function TechnicalDetails({ item }: { item: IntegrationCase }) {
  const { pair, history, image } = item
  const iid = image && iidUrl(viewer, { studyUID: image.studyUID })
  const wado = image && renderedFrameUrl(dicomweb, image)
  return (
    <details className="integration-details">
      <summary>Technical details</summary>
      <dl>
        <dt>Patient</dt>
        <dd>{pair.patientRef ?? 'Unavailable'}</dd>
        <dt>Study</dt>
        <dd>{pair.studyRef ?? 'Unavailable'}</dd>
        {iid && wado && (
          <>
            <dt>{import.meta.env.VITE_IID_URL ? 'IID launch URL' : 'IID launch URL example'}</dt>
            <dd>{import.meta.env.VITE_IID_URL ? <a href={iid}>{iid}</a> : <code>{iid}</code>}</dd>
            <dt>WADO-RS URL</dt>
            <dd><a href={wado} target="_blank" rel="noreferrer">{wado}</a></dd>
          </>
        )}
      </dl>
      <h3>Raw FHIR JSON</h3>
      <pre tabIndex={0} aria-label="Raw FHIR JSON">{JSON.stringify(history, null, 2)}</pre>
    </details>
  )
}

function Case({ item, source }: { item: IntegrationCase; source: CasesResponse['source'] }) {
  const { exam, pair, image } = item
  const prelim = pair.prelim.text.replace(/\s+/g, ' ').trim()
  const final = pair.final.text.replace(/\s+/g, ' ').trim()
  const timestamp = pair.final.timestamp
  const finalTime = timestamp ? new Date(timestamp) : undefined
  return (
    <article className="integration-case">
      <div className="integration-case-body">
        <div className="integration-report">
          <header>
            <h2>{exam}</h2>
            <span className={`integration-badge ${source}`}>{source === 'live' ? 'Live' : 'Saved copy'}</span>
          </header>
          <div className="integration-edits">
            {prelim === final
              ? <p>No report edits</p>
              : <Report wordContext={6} report={[{ heading: 'Report edit', lines: [[{ prelim, final }]] }]} />}
          </div>
          <p className="integration-meta">
            FHIR DiagnosticReport ·{' '}
            {pair.prelim.versionId && `version ${pair.prelim.versionId} `}prelim →{' '}
            {pair.final.versionId && `version ${pair.final.versionId} `}final
            {finalTime && Number.isFinite(finalTime.getTime()) && (
              <> · <time dateTime={timestamp}>{timestampFormat.format(finalTime)}</time></>
            )}
          </p>
        </div>
        {image && <KeyImage id={pair.id} exam={exam} />}
      </div>
      <TechnicalDetails item={item} />
    </article>
  )
}

export function Integration() {
  const [data, setData] = useState(savedCases)
  useEffect(() => {
    const controller = new AbortController()
    void fetch(`${import.meta.env.BASE_URL}api/fhir/cases`, { signal: controller.signal })
      .then(async (response) => {
        if (response.ok) {
          const result: CasesResponse = await response.json()
          if (!controller.signal.aborted) setData(result)
        }
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [])
  return (
    <main className="integration">
      <nav><button className="secondary" onClick={() => go('about')}>← About Debrief</button><Mark size={22} /></nav>
      <header className="integration-title">
        <h1>Live over FHIR and DICOMweb</h1>
        <p>Three overnight reports from a FHIR server, with key images from PACS over DICOMweb.</p>
      </header>
      <div className="integration-cases">
        {data.cases.map((item) => <Case key={item.pair.id} item={item} source={data.source} />)}
      </div>
      <section className="integration-flow">
        <h2>How Debrief plugs in</h2>
        <ol>
          <li><b>Report sign-off</b><span>HL7 v2 ORU messages or DiagnosticReport updates via FHIR Subscription.</span></li>
          <li><b>Debrief</b><span>Compares reports and drafts feedback for review.</span></li>
          <li><b>PACS</b><span>Opens the study via IID or retrieves a key image over DICOMweb.</span></li>
        </ol>
      </section>
    </main>
  )
}
