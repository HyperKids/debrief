import { ArrowRight, Check, History } from '../components/Icons'
import { Mark } from '../components/Mark'
import { Report } from '../components/Report'
import { Stack } from '../components/Stack'
import { byId } from '../data/cases'
import { loadImage, sliceUrl } from '../data/images'
import type { Report as ReportData } from '../data/reports'
import { Overnight, nightImages } from './Overnight'
import { Mail } from './Mail'
import qr from './site-qr.webp?inline'

const chest = byId.get('chest')!
const image = chest.key!
const lung = image.stack.windows[0]!
const finding = chest.report.find((section) => section.heading === 'Findings')!.lines[0]!
const chestEdit = finding.find((segment) => typeof segment !== 'string' && !segment.style)!
const chestExcerpt: ReportData = [{ heading: 'Prelim → Final', lines: [[chestEdit]] }]
const ignoreSlice = () => undefined

const keyUrl = sliceUrl(image.stack, lung, image.slice)

export async function loadSlideImages() {
  const urls = await Promise.all([...new Set([...nightImages, keyUrl])].map(async (url) => {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`Could not load ${url}`)
    const blobUrl = URL.createObjectURL(await response.blob())
    await loadImage(blobUrl)
    return [url, blobUrl] as const
  }))
  return new Map(urls)
}

function KeyImage({ sources }: { sources: ReadonlyMap<string, string> }) {
  const url = sources.get(keyUrl)
  return url && (
    <Stack stack={image.stack} slice={image.slice} keySlice={image.slice} arrow={image.arrow}
      window={lung} onSlice={ignoreSlice} title={chest.short} interactive={false} preload={false} imageUrl={url} />
  )
}

const standards: [string, [string, string][]][] = [
  ['EHR reports', [['FHIR', 'Prelim and final report versions'], ['HL7 v2', 'The report feed hospitals already send']]],
  ['Imaging', [['DICOMweb', 'Images, straight from PACS'], ['IHE Invoke Image Display', 'Opens your own PACS viewer at the study']]],
  ['Sign-in', [['OpenID Connect', 'Your hospital’s SSO: Okta, Entra ID, Duo, Auth0'], ['Passkeys', 'Biometrics and hardware security keys, including Face ID']]],
  ['AI model', [['OpenAI-compatible API', 'Any on-premises or approved cloud model']]],
]

// [model, major vs minor, feedback backed by the report, time per draft, cost per year, used in the demo]
const models: [string, string, string, string, string, boolean][] = [
  ['Claude Sonnet 5.5', '100%', '98%', '1.6 s', '$111', true],
  ['Claude Opus 5.5', '99%', '100%', '1.8 s', '$223', false],
  ['Claude Haiku 5.5', '98%', '90%', '1.2 s', '$6', false],
  ['GPT-6.2 Sol', '96%', '100%', '7 s', 'about $111', false],
  ['Gemini 4 Neon', '98%', '100%', '14 s', 'about $166', false],
]

const fresh = [
  'The attending’s own edit drafts the note',
  'Signing the report sends it',
  'It opens at the image, next login',
  'Good calls and flagged scans come back too',
]


export function Slide({ number, sources }: { number: number; sources: ReadonlyMap<string, string> }) {
  switch (number) {
    case 1: return (
      <div className="pitch-center pitch-brand">
        <Mark size={120} />
        <h1>Debrief</h1>
        <p>Residents automatically get attending feedback on their overnight reads the next time they log in to PACS.</p>
        <div className="pitch-intro-byline">
          <p>Isaac Kim</p>
          <p>Medical Student, UCSF</p>
        </div>
        <a className="pitch-corner-qr" href="https://debrief.iyk.gg"><img src={qr} alt="Scan to open https://debrief.iyk.gg" /><span>Try it live<br /><b>debrief.iyk.gg</b></span></a>
      </div>
    )
    case 2: return (
      <div className="pitch-center pitch-disclosures">
        <h1>Disclosures</h1>
        <p>No financial disclosures.</p>
        <p>AI tools helped build this project and these slides: Claude, ChatGPT, Gemini.</p>
      </div>
    )
    case 3: return (
      <div className="pitch-overnight">
        <Overnight sources={sources} />
        <h1>Overnight call is where residents learn to read on their own.</h1>
      </div>
    )
    case 4: return (
      <div className="pitch-gap">
        <div>
          <p className="pitch-kicker">Next morning · Resident off duty</p>
          <h1>The edits rarely reach the resident.</h1>
          <div className="pitch-card"><Report report={chestExcerpt} /></div>
          <p className="pitch-cite">1.7% of scored prelims had a major discrepancy<br />(Weinberg et al., JACR 2015)</p>
        </div>
        <div className="pitch-image"><KeyImage sources={sources} /></div>
      </div>
    )
    case 5: return (
      <div className="pitch-center pitch-today">
        <h1>Feedback today</h1>
        <div className="pitch-today-cards">
          <div className="pitch-card"><Mail /><p>An email, usually without images</p></div>
          <div className="pitch-card"><History /><p>Digging through final reports by hand</p></div>
        </div>
        <p className="pitch-cite">Lip et al., Perspect Med Educ 2023</p>
      </div>
    )
    case 6: return (
      <div className="pitch-center pitch-how">
        <h1>How Debrief works</h1>
        <div className="pitch-flow pitch-steps">
          <div className="pitch-card pitch-step">
            <div className="pitch-step-visual"><Report report={[{ heading: 'Draft from your edit', lines: [[{ final: 'Cavitary LUL nodule' }]] }]} /><span className="pitch-sign"><Check /> Sign</span></div>
            <h2>Attending signs</h2>
          </div>
          <ArrowRight />
          <div className="pitch-card pitch-step">
            <div className="pitch-step-visual">
              <div className="pitch-filter"><del>Wording edits</del><strong>Clinical change</strong></div>
            </div>
            <h2>Debrief</h2>
          </div>
          <ArrowRight />
          <div className="pitch-card pitch-step">
            <div className="pitch-step-visual pitch-step-image"><KeyImage sources={sources} /></div>
            <h2>Next login to PACS</h2>
          </div>
        </div>
      </div>
    )
    case 8: return (
      <div className="pitch-center pitch-phone">
        <video src={`${import.meta.env.BASE_URL}pitch-faceid.mp4`} autoPlay muted playsInline loop />
        <div>
          <h1>On your phone</h1>
          <p>A notification when feedback is waiting.<br />Face ID keeps it private.</p>
        </div>
      </div>
    )
    case 9: return (
      <div className="pitch-data">
        <div className="pitch-data-head">
          <p className="pitch-kicker">Does it work?</p>
          <h1>Tested on 204 report pairs</h1>
          <p className="pitch-data-lede">Every model caught all 122 clinical edits. Of the 82 wording-only reports, Sonnet, Haiku and Neon sent feedback for none, and Opus and Sol for one each.</p>
        </div>
        <table className="pitch-models">
          <thead><tr><th>Model</th><th>Severity agreement</th><th>Feedback backed by the report</th><th>Time per draft</th><th>Cost per year*</th></tr></thead>
          <tbody>
            {models.map(([model, sev, backed, time, cost, demo], i) => (
              <tr key={model} className={demo ? 'pitch-models-demo' : undefined} style={{ animationDelay: `${300 + i * 180}ms` }}>
                <td>{model}{demo && <em>In the demo</em>}</td><td>{sev}</td><td>{backed}</td><td>{time}</td><td>{cost}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="pitch-cite">*200,000 reports a year, 10% edited; unedited reports cost nothing. Synthetic prelim and final reports written by GPT-6.2 Sol and Gemini 4 Neon, labels checked blind. Feedback counts as backed only when GPT-6.2 Sol and Gemini 4 Neon both judged it true to the final report. Sol and Neon ran through command-line tools, so their times include start-up.</p>
      </div>
    )
    case 10: return (
      <div className="pitch-new">
        <p className="pitch-kicker">What’s new</p>
        <h1>Teaching built into the sign-off</h1>
        <p className="pitch-new-today">Tools today count misses or show text changes.</p>
        <ol className="pitch-new-list">
          {fresh.map((line, i) => <li key={line} style={{ animationDelay: `${600 + i * 500}ms` }}><Check />{line}</li>)}
        </ol>
      </div>
    )
    case 11: return (
      <div className="pitch-center pitch-standards">
        <h1>Works with the standards your hospital already uses</h1>
        <div className="pitch-std">
          {standards.map(([group, items], g) => (
            <div className="pitch-std-row" key={group} style={{ animationDelay: `${300 + g * 700}ms` }}>
              <h2>{group}</h2>
              <ul>
                {items.map(([name, what], i) => (
                  <li key={name} style={{ animationDelay: `${500 + g * 700 + i * 250}ms` }}>
                    <Check /><b>{name}</b><span>{what}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    )
    case 12: return (
      <div className="pitch-center pitch-people">
        <h1>Who it’s for</h1>
        <div className="pitch-people-cards">
          <div className="pitch-card"><h2>Overnight residents</h2><p>Private to the resident.<br />Good calls too.</p></div>
          <div className="pitch-card"><h2>Attendings who sign prelims</h2><p>One check before Sign.</p></div>
        </div>
      </div>
    )
    case 13: return (
      <div className="pitch-center pitch-brand pitch-close">
        <Mark size={112} />
        <h1>Debrief</h1>
        <img src={qr} alt="Scan to open https://debrief.iyk.gg" />
        <p>debrief.iyk.gg</p>
        <p className="pitch-byline">Isaac Kim</p>
      </div>
    )
  }
}
