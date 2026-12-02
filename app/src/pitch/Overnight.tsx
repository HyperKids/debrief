import { useEffect, useState, type CSSProperties } from 'react'
import { studies } from '../data/worklist'
import './Overnight.css'

const exams = studies.filter((study, index) => study.image && study.image !== studies[index - 1]?.image)
  .slice(0, 25)
export const nightImages = [...new Set(exams.flatMap(({ image }) => image ? [image] : []))]

const startMinute = 5 * 60 + 25

function clockTime(minute: number) {
  const hour = Math.floor(minute / 60)
  return `${hour}:${String(minute % 60).padStart(2, '0')}`
}

export function Overnight({ sources }: { sources: ReadonlyMap<string, string> }) {
  const [minute, setMinute] = useState(startMinute)
  const [sent, setSent] = useState(1)

  useEffect(() => {
    const elapsedMinutes = 45
    let tick = 0
    let timer: number
    function nextMinute() {
      tick += 1
      setMinute(startMinute + tick)
      if (tick < elapsedMinutes) timer = window.setTimeout(nextMinute, 820 + tick * 5)
    }
    timer = window.setTimeout(nextMinute, 820)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (sent >= exams.length) return
    const timer = window.setTimeout(() => setSent(sent + 1), 1450 + sent * 20)
    return () => clearTimeout(timer)
  }, [sent])

  const currentImage = exams[sent - 1]?.image
  const time = clockTime(minute)
  const previous = clockTime(Math.max(startMinute, minute - 1))
  return (
    <section className="pitch-night" aria-label="Overnight call">
      <div className="pitch-night-bar" aria-hidden="true"><b>PACS</b><span>Night worklist</span></div>
      <div className="pitch-night-view" aria-hidden="true">
        {nightImages.map((url) => (
          <img key={url} src={sources.get(url) ?? url} alt="" data-current={url === currentImage} />
        ))}
      </div>
      <div className="pitch-night-list" aria-hidden="true">
        <div className="pitch-night-rows" style={{ '--sent': sent } as CSSProperties}>
          {exams.map((study, index) => (
            <div key={study.index} data-sent={index < sent}>
              <b>{study.exam}</b><span>{study.indication}</span><span>Prelim sent</span>
            </div>
          ))}
        </div>
      </div>
      <div className="pitch-night-status">
        <b className="pitch-night-clock tnum" aria-label={`${time} AM`}>
          {[...time].map((digit, index) => (
            <span key={`${index}-${digit}`} className="pitch-night-digit" aria-hidden="true">
              {digit === previous[index] ? digit : (
                <>
                  <span className="pitch-digit-out">{previous[index]}</span>
                  <span className="pitch-digit-in">{digit}</span>
                </>
              )}
            </span>
          ))}
          <span className="pitch-night-period" aria-hidden="true">AM</span>
        </b>
        <span>{sent} {sent === 1 ? 'prelim' : 'prelims'} sent</span>
      </div>
    </section>
  )
}
