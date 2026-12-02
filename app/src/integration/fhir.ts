export interface ReportVersion {
  text: string
  versionId?: string
  timestamp?: string
}

export interface ReportPair {
  id: string
  patientRef?: string
  studyRef?: string
  prelim: ReportVersion
  final: ReportVersion
}

export interface DiagnosticReport {
  resourceType: 'DiagnosticReport'
  id: string
  status: string
  code?: { text: string }
  meta?: { versionId?: string; lastUpdated?: string }
  subject?: { reference: string }
  study?: { reference: string }[]
  imagingStudy?: { reference: string }[]
  conclusion?: string
  presentedForm?: { contentType?: string; data?: string }[]
  identifier?: { system: string; value: string }[]
}

export interface HistoryBundle {
  resourceType: 'Bundle'
  type: 'history'
  entry?: { resource?: DiagnosticReport }[]
}

export function reportVersion(report: DiagnosticReport): ReportVersion {
  const plain = report.presentedForm?.find((file) => file.contentType?.split(';')[0] === 'text/plain')
  return {
    text: plain?.data
      ? new TextDecoder().decode(Uint8Array.from(atob(plain.data), (char) => char.charCodeAt(0)))
      : report.conclusion ?? '',
    versionId: report.meta?.versionId,
    timestamp: report.meta?.lastUpdated,
  }
}

export function pairHistory(bundle: HistoryBundle): ReportPair | undefined {
  // Instance history is newest first. A final pairs with the preceding preliminary version.
  const reports = (bundle.entry ?? []).flatMap(({ resource }) =>
    resource?.resourceType === 'DiagnosticReport' ? [resource] : [],
  )
  const finalIndex = reports.findIndex((report) => report.status === 'final')
  const final = reports[finalIndex]
  if (!final) return
  const patientRef = final.subject?.reference
  const studyRef = (final.study ?? final.imagingStudy)?.[0]?.reference
  const prelim = reports.slice(finalIndex + 1).find((report) =>
    report.status === 'preliminary' && report.id === final.id &&
    report.subject?.reference === patientRef &&
    (report.study ?? report.imagingStudy)?.[0]?.reference === studyRef,
  )
  if (prelim) return { id: final.id, patientRef, studyRef, prelim: reportVersion(prelim), final: reportVersion(final) }
}
