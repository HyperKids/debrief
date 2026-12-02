import type { ReportPair, ReportVersion } from './fhir'

interface OruReport {
  id: string
  patientRef?: string
  status: 'P' | 'F'
  version: ReportVersion
}

function parseOru(message: string): OruReport[] {
  const segments = message.trim().split(/\r\n|\r|\n/)
  const msh = segments[0]
  const field = msh?.[3]
  if (!field || !msh.startsWith('MSH')) return []
  const header = msh.split(field)
  const [component = '^', repetition = '~', escape = '\\', subcomponent = '&'] = header[1] ?? ''
  if (header[8]?.split(component).slice(0, 2).join('^') !== 'ORU^R01') return []
  const escaped: Record<string, string> = { F: field, S: component, R: repetition, E: escape, T: subcomponent, '.br': '\n' }
  const decode = (value: string) => value.split(escape).map((part, i) =>
    i % 2 === 0 ? part : (escaped[part] ?? escape + part + escape),
  ).join('')
  const reports: OruReport[] = []
  let patientRef: string | undefined
  let current: OruReport | undefined
  for (const segment of segments.slice(1)) {
    const fields = segment.split(field)
    if (fields[0] === 'PID') {
      patientRef = fields[3]?.split(repetition)[0]?.split(component)[0]
      current = undefined
    }
    if (fields[0] === 'OBR') {
      const id = fields[3] || fields[2]
      const status = fields[25]
      current = id && (status === 'P' || status === 'F')
        ? { id, status, patientRef, version: { text: '', timestamp: fields[22] || header[6], versionId: header[9] } }
        : undefined
      if (current) reports.push(current)
    }
    if (fields[0] === 'OBX' && current && ['TX', 'FT', 'ST'].includes(fields[2] ?? '') && fields[5]) {
      const value = fields[5].split(repetition).map(decode).join('\n')
      current.version.text = [current.version.text, value].filter(Boolean).join('\n')
    }
  }
  return reports
}

export function pairOru(messages: readonly string[]): ReportPair[] {
  const orders = new Map<string, Partial<Pick<ReportPair, 'prelim' | 'final'>> & Pick<ReportPair, 'id' | 'patientRef'>>()
  for (const { id, patientRef, status, version } of messages.flatMap(parseOru)) {
    if (!version.text) continue
    const key = JSON.stringify([patientRef, id])
    const order = orders.get(key) ?? { id, patientRef }
    order[status === 'P' ? 'prelim' : 'final'] = version
    orders.set(key, order)
  }
  return [...orders.values()].flatMap(({ id, patientRef, prelim, final }) =>
    prelim && final ? [{ id, patientRef, prelim, final }] : [],
  )
}
