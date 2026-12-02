import { cacCt, chestCt, copdXr, text } from '../data/reports.ts'
import type { DiagnosticReport, HistoryBundle, ReportPair } from './fhir'
import { pairHistory } from './fhir.ts'
import type { ImageFrame } from './viewer-link'

const dicomRoot = '1.3.6.1.4.1.14519.5.2.1'
const marker = 'https://debrief.iyk.gg/fhir/demo-case'

export const demoReports = [
  {
    id: 'debrief-chest', exam: 'CT chest with contrast', report: chestCt, patient: 'siimravi',
    study: 'a819497684894128',
    image: {
      studyUID: `${dicomRoot}.6279.6001.314138616411061948052843767346`,
      seriesUID: `${dicomRoot}.6279.6001.254176853278710432756285662989`,
      instanceUID: `${dicomRoot}.6279.6001.323268977026273149821280702856`,
      frame: 1,
    },
  },
  {
    id: 'debrief-cac', exam: 'CT chest without contrast', report: cacCt, patient: 'siimandy',
    study: 'a508258761846499',
    image: {
      studyUID: `${dicomRoot}.6450.9002.339372202011004731829363267423`,
      seriesUID: `${dicomRoot}.6450.9002.323744164395727327590329158420`,
      instanceUID: `${dicomRoot}.6450.9002.205126961058106061118420272608`,
      frame: 1,
    },
  },
  {
    id: 'debrief-copd', exam: 'XR chest 1 view', report: copdXr, patient: 'siimravi',
    study: 'a819497684894127',
    image: {
      studyUID: `${dicomRoot}.6279.6001.300027087262813745730072134723`,
      seriesUID: `${dicomRoot}.6279.6001.513114548408601984123939083099`,
      instanceUID: `${dicomRoot}.6279.6001.197993217821785409800235232773`,
      frame: 1,
    },
  },
]

export type DemoReport = (typeof demoReports)[number]

export interface IntegrationCase {
  exam: string
  pair: ReportPair
  history: HistoryBundle
  image?: ImageFrame
}

export interface CasesResponse {
  source: 'live' | 'cached'
  cases: IntegrationCase[]
}

export function makeReport(demo: DemoReport, status: 'preliminary' | 'final', study?: string): DiagnosticReport {
  return {
    resourceType: 'DiagnosticReport',
    id: demo.id,
    identifier: [{ system: marker, value: demo.id }],
    status,
    code: { text: `Debrief synthetic demo: ${demo.exam}` },
    subject: { reference: `Patient/${demo.patient}` },
    study: study ? [{ reference: study }] : undefined,
    conclusion: text(demo.report, status === 'final' ? 'final' : 'prelim').replace(/\n{2,}/g, '\n'),
  }
}

export function savedCases(): CasesResponse {
  return {
    source: 'cached',
    cases: demoReports.map((demo) => {
      const ref = `ImagingStudy/${demo.study}`
      const history: HistoryBundle = {
        resourceType: 'Bundle',
        type: 'history',
        entry: [{ resource: makeReport(demo, 'final', ref) }, { resource: makeReport(demo, 'preliminary', ref) }],
      }
      return { exam: demo.exam, pair: pairHistory(history)!, history, image: demo.image }
    }),
  }
}
