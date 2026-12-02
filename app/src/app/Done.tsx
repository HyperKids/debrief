import { SeverityIcon } from '../components/Chip'
import { total } from '../data/worklist'
import type { Night } from './useCases'
import './Done.css'

export function Done({ night, onHome }: { night: Night; onHome: () => void }) {
  const { counts } = night
  return (
    <main className="done">
      <svg className="done-tick" viewBox="0 0 52 52" aria-hidden>
        <circle cx="26" cy="26" r="26" />
        <path pathLength={1} d="M16 27l7 7 13-15" />
      </svg>
      <h1>All caught up</h1>
      <p className="muted">
        {night.queue.length} read{night.queue.length === 1 ? '' : 's'} reviewed.
      </p>
      <div className="done-counts">
        <b className="tnum">{total} reads</b>
        <span className="tnum"><SeverityIcon kind="agree" /> {counts.agree} agree</span>
        <span className="tnum"><SeverityIcon kind="minor" /> {counts.minor} minor</span>
        <span className="tnum"><SeverityIcon kind="major" /> {counts.major} major</span>
      </div>
      <button className="secondary" onClick={onHome} data-demo="home">
        Back to menu
      </button>
    </main>
  )
}
