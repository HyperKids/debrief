import { useEffect, useState } from 'react'
import { Home, reviewLabel } from './Home'
import { NextShift } from './NextShift'
import { useStore } from '../store'
import { AllReports, SignedStudy } from './AllReports'
import { studies } from '../data/worklist'
import { CaseView } from './CaseView'
import { Done } from './Done'
import { Shifts } from './Shifts'
import { shiftNight, useNight } from './useCases'
import { byId, type Case } from '../data/cases'
import { shiftById } from '../data/past'
import { go } from '../router'
import { Mark } from '../components/Mark'
import { History } from '../components/Icons'
import { night as nightDate, nextDay, resident } from '../data/people'
import './ResidentApp.css'

interface Props {
  path: string[]
  /** The story drives an embedded copy through its own path instead of the URL. */
  nav?: (path: string) => void
}

export function ResidentApp({ path, nav }: Props) {
  const tonight = useNight()
  const s = useStore()
  const [view, id, sub] = path
  const shift = view === 'shift' && id ? shiftById.get(id) : undefined
  const past = shift && shiftNight(shift)
  const night = past ?? tonight
  const left = past ? [] : night.queue.filter((c) => !s.reviewed[c.id])
  const next = left[0]
  const reports = view === 'reports'
  const study = reports ? studies.find((row) => String(row.index) === id) : undefined
  const current: Case | undefined =
    study?.c ?? (view === 'case' && id ? byId.get(id) : shift && sub ? shift.cases.find((c) => c.id === sub) : undefined)
  const done = view === 'done'
  const [drawer, setDrawer] = useState(false)

  const [shown, setShown] = useState(current)
  const [enter, setEnter] = useState<1 | -1 | 0>(0)
  if (current !== shown) {
    const from = shown ? night.queue.indexOf(shown) : -1
    const to = current ? night.queue.indexOf(current) : -1
    setShown(current)
    setEnter(from >= 0 && to >= 0 ? (to > from ? 1 : -1) : 0)
  }

  const to = nav ?? ((p: string) => go(p ? `app/${p}` : 'app'))
  useEffect(() => {
    if ((view === 'case' && !current) || (reports && id && !study) || (view === 'shift' && (!shift || (sub && !current)))) to('')
  })

  const open = (c: Case) => {
    const row = reports && studies.find((r) => r.c === c)
    to(row ? `reports/${row.index}` : shift ? `shift/${shift.id}/${c.id}` : `case/${c.id}`)
  }
  const home = () => to(reports ? 'reports' : shift ? `shift/${shift.id}` : '')
  const finish = () => to('done')
  const pick = (shiftId?: string) => {
    setDrawer(false)
    to(shiftId ? `shift/${shiftId}` : '')
  }

  const [desktop, setDesktop] = useState(() => matchMedia('(min-width: 1000px)').matches)
  useEffect(() => {
    const mq = matchMedia('(min-width: 1000px)')
    const on = () => setDesktop(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  const showHome = desktop || (!current && !study && !done)

  return (
    <div className={`ra${desktop ? ' ra-desktop' : ''}${nav ? ' ra-embedded' : ''}`}>
      {(showHome || reports) && (
        <aside className="ra-side" hidden={!showHome} key={reports ? 'reports' : 'review'}>
          <header className="ra-chrome">
            <Mark />
            <b>Debrief</b>
            <span className="muted">{resident.role}</span>
            {!nav && (
              <button className="ra-past" onClick={() => setDrawer(true)} aria-expanded={drawer}>
                <History />
                Past shifts
              </button>
            )}
          </header>
          {reports ? (
            <AllReports night={night} selected={study?.index} onOpen={(row) => to(`reports/${row.index}`)} onBack={() => to('')} />
          ) : shift ? (
            <Home
              key={shift.id}
              night={night}
              title={shift.date}
              dates={`${shift.date} to ${shift.nextDay}`}
              current={current}
              onOpen={open}
              onBack={() => pick()}
            />
          ) : (
            <Home
              night={night}
              title="Last night"
              dates={`${nightDate} to ${nextDay}`}
              current={current}
              onOpen={open}
              footer={!nav && <NextShift count={night.queue.length} />}
              onAllReports={() => to('reports')}
            />
          )}
        </aside>
      )}
      {current && (
        <CaseView
          key={current.id}
          c={current}
          night={night}
          desktop={desktop}
          onBackLabel={reports ? 'Back to all reports' : undefined}
          enter={enter}
          readOnly={!!shift}
          onHome={home}
          onOpen={open}
          onDone={() => finish()}
        />
      )}
      {study && !current && <SignedStudy key={study.index} row={study} onBack={home} />}
      {done && <Done night={night} onHome={home} />}
      {desktop && !current && !study && !done && (
        <main className="ra-empty">
          <Mark size={28} />
          <p>{reports ? 'Pick a report on the left.' : shift || next ? 'Pick a case on the left.' : 'All reviewed.'}</p>
          {next && !reports && (
            <button className="primary" onClick={() => open(next)} data-demo="start">
              {reviewLabel(left.length, night.queue.length)}
            </button>
          )}
        </main>
      )}
      {!nav && <Shifts open={drawer} current={shift?.id} tonight={tonight} onPick={pick} onClose={() => setDrawer(false)} />}
    </div>
  )
}
