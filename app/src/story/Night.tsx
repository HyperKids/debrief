import type { CSSProperties } from 'react'
import { studies, total, worklist } from '../data/worklist'
import './Night.css'

export interface NightState {
  /** Prelims sent so far. Fractional while the night runs, so the next row slides in at a steady rate. */
  at: number
}

export const nightStart: NightState = { at: 0 }

export const nightImages = [...new Set(studies.flatMap((study) => study.image ? [study.image] : []))]

export function Night({ s, startTime, imageSources }: { s: NightState; startTime?: string; imageSources?: ReadonlyMap<string, string> }) {
  const sent = s.at >= total ? total : Math.min(total - 1, Math.ceil(s.at))
  const done = sent >= total
  const time = done ? '7:00 AM' : (sent === 0 && startTime) || worklist[sent]!.time
  const image = done ? undefined : studies[sent]?.image
  const shown = worklist.slice(0, Math.min(total, sent + 1))

  return (
    <section className="nt" aria-label="Overnight shift">
      <div className="nt-pacs" aria-hidden="true">
        <div className="nt-bar">
          <b>PACS</b>
          <span>Night worklist</span>
        </div>
        <div className="nt-view">
          {!done && !image && <span className="nt-noimg">Image unavailable</span>}
          {nightImages.map((url) => {
            const src = imageSources ? imageSources.get(url) : url
            return src && <img key={url} src={src} alt="" className={url === image ? 'nt-on' : undefined} />
          })}
        </div>
        <div className="nt-wl">
          <div className="nt-list" style={{ '--at': Math.min(s.at, total - 1) } as CSSProperties}>
            {shown.map((r, i) => (
              <div key={i} className={i < sent ? 'nt-row' : 'nt-row nt-row-open'}>
                <span className="tnum">{r.time}</span>
                <b>{r.exam}</b>
                <span>{r.indication}</span>
                <i>{i < sent ? 'Prelim sent' : 'Reading'}</i>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="nt-clock">
        <span>{time.endsWith('PM') ? 'Mon Nov 30' : 'Tue Dec 1'}</span>
        <b className="tnum">{time}</b>
        <small className="tnum">{sent} {sent === 1 ? 'prelim' : 'prelims'} sent</small>
      </div>
    </section>
  )
}
