import { Chip, type Kind } from '../components/Chip'
import { ArrowLeft, Chevron } from '../components/Icons'
import { Report } from '../components/Report'
import { StudyImage } from '../components/StudyImage'
import { studies, type StudyRow } from '../data/worklist'
import type { Night } from './useCases'
import './AllReports.css'

const order = ['major', 'minor', 'style', 'flagged', 'agree'] as const
const labels = { major: 'Major', minor: 'Minor', style: 'Wording', flagged: 'Flagged', agree: 'Signed as is' }
export const allReportsLabel = `All ${studies.length} reports`

export function AllReports({ night, selected, onOpen, onBack }: {
  night: Night
  selected?: number
  onOpen: (row: StudyRow) => void
  onBack: () => void
}) {
  const rows = studies.map((row) => ({
    row,
    kind: row.c && night.followed.includes(row.c) ? 'flagged' : row.c ? night.severityOf(row.c) : row.severity,
  } satisfies { row: StudyRow; kind: Kind }))
  return (
    <section className="all">
      <header className="all-header">
        <button className="home-back" onClick={onBack}><ArrowLeft /> Back to review</button>
        <h2>{allReportsLabel}</h2>
      </header>
      {order.map((kind) => {
        const group = rows.filter((item) => item.kind === kind)
        if (!group.length) return null
        return (
          <section key={kind} className="all-group">
            <h3>{labels[kind]} <span className="tnum muted">{group.length}</span></h3>
            <ul>
              {group.map(({ row }) => (
                <li key={row.index}>
                  <button className="all-row" data-study={row.caseId ?? row.index}
                    aria-current={selected === row.index} onClick={() => onOpen(row)}>
                    {row.image ? <img src={row.image} alt="" loading="lazy" /> : <span className="all-unavailable" aria-label="Image unavailable">CT</span>}
                    <span className="all-info">
                      <b>{row.exam}</b>
                      <small className="muted">{row.indication}</small>
                    </span>
                    <span className="all-meta">
                      <span className="tnum muted">{row.time}</span>
                      <Chip kind={kind} text={labels[kind]} />
                    </span>
                    <Chevron />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </section>
  )
}

export function SignedStudy({ row, onBack }: { row: StudyRow; onBack: () => void }) {
  return (
    <main className="signed-study">
      <header>
        <button className="cv-back" onClick={onBack} aria-label="Back to all reports"><ArrowLeft /></button>
        <div>
          <h2>{row.exam}</h2>
          <p className="muted tnum">{row.time} · {row.indication}</p>
        </div>
      </header>
      <div className="signed-body">
        <div className="signed-image"><StudyImage image={row.key} title={row.exam} /></div>
        <section className="signed-report">
          <div className="cv-rhead"><b>Signed report</b><Chip kind="agree" text="Signed as is" /></div>
          <Report report={row.report} mode="final" />
        </section>
      </div>
    </main>
  )
}
