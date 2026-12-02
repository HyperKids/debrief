import { byId, type KeyImage, type Severity } from './cases'
import { abdStack, chestStack, cxrStack, sliceUrl } from './images'
import type { Report } from './reports'

export interface Row {
  time: string
  exam: string
  indication: string
  severity: Severity
  caseId?: string
}

const r = (time: string, exam: string, indication: string, severity: Severity = 'agree', caseId?: string): Row => ({
  time,
  exam,
  indication,
  severity,
  caseId,
})

export const worklist: Row[] = [
  r('11:08 PM', 'XR chest', 'Cough, fever'),
  r('11:21 PM', 'CT A/P', 'Epigastric pain'),
  r('11:34 PM', 'XR chest', 'Cough'),
  r('11:50 PM', 'CT A/P', 'LLQ pain'),
  r('12:02 AM', 'CT chest', 'Blunt chest trauma'),
  r('12:15 AM', 'XR chest', 'Shortness of breath', 'style', 'cxr'),
  r('12:28 AM', 'XR chest', 'Dyspnea after syncope'),
  r('12:44 AM', 'CT A/P', 'Pelvic pain'),
  r('12:58 AM', 'CT A/P', 'Abdominal pain'),
  r('1:09 AM', 'XR chest', 'Fever'),
  r('1:20 AM', 'CT chest', 'Known LUL mass', 'minor', 'cac'),
  r('1:33 AM', 'XR chest', 'Pleuritic pain'),
  r('1:47 AM', 'CT A/P', 'Flank pain'),
  r('1:58 AM', 'CT chest', 'Chest wall pain after fall'),
  r('2:12 AM', 'XR chest', 'Chest pain'),
  r('2:21 AM', 'XR chest', 'Fever, aspiration?'),
  r('2:30 AM', 'CT A/P', 'RLQ pain', 'agree', 'appy'),
  r('2:47 AM', 'CT chest', 'Fever, cough. Pneumonia?', 'major', 'chest'),
  r('2:58 AM', 'XR chest', 'Chest wall pain'),
  r('3:08 AM', 'CT chest', 'Hemoptysis', 'agree', 'rll'),
  r('3:19 AM', 'XR chest', 'Hypoxia after seizure'),
  r('3:30 AM', 'CT A/P', 'Vomiting, distension'),
  r('3:40 AM', 'CT A/P', 'RUQ pain', 'style', 'liver'),
  r('3:52 AM', 'XR chest', 'Fever, cough'),
  r('4:05 AM', 'XR chest', 'Cough, wheeze', 'minor', 'copd'),
  r('4:18 AM', 'CT chest', 'Dyspnea'),
  r('4:20 AM', 'CTA chest', 'Pleuritic chest pain', 'agree', 'cta'),
  r('4:39 AM', 'CT A/P', 'Bowel obstruction?'),
  r('5:10 AM', 'XR chest', 'Hypoxia'),
  r('5:21 AM', 'CT A/P', 'RLQ pain'),
  r('5:30 AM', 'XR chest', 'Chest pain', 'style', 'lspine'),
  r('5:42 AM', 'CT A/P', 'Abdominal pain after fall'),
  r('5:55 AM', 'CT chest', 'Chest pain after fall'),
  r('6:06 AM', 'XR chest', 'Shortness of breath'),
  r('6:17 AM', 'XR chest', 'Wheezing'),
  r('6:28 AM', 'CT A/P', 'Abdominal pain'),
  r('6:39 AM', 'CT A/P', 'Lower abdominal pain'),
  r('6:48 AM', 'CT chest', 'Cough, hypoxia'),
  r('6:55 AM', 'CT chest', 'Persistent cough'),
  r('6:59 AM', 'XR chest', 'Dyspnea'),
]

const templates: Record<string, { stack: KeyImage['stack']; slices: number[]; findings: string; impression: string }> = {
  'XR chest': {
    stack: cxrStack, slices: [0],
    findings: 'No focal airspace opacity, pleural effusion or pneumothorax.',
    impression: 'No acute cardiopulmonary abnormality.',
  },
  'CT chest': {
    stack: chestStack, slices: [39, 51, 58, 65],
    findings: 'No focal consolidation, pleural effusion or pneumothorax. No acute osseous abnormality.',
    impression: 'No acute intrathoracic abnormality.',
  },
  'CT A/P': {
    stack: abdStack, slices: [18, 24, 36, 42],
    findings: 'No hydronephrosis. Bowel is normal in caliber. No focal inflammatory change or free fluid.',
    impression: 'No acute abdominopelvic abnormality.',
  },
}

export const studies = worklist.map((row, index) => {
  const c = row.caseId ? byId.get(row.caseId) : undefined
  const template = c ? undefined : templates[row.exam]!
  const key = c?.key ?? (template && {
    stack: template.stack,
    slice: template.slices[index % template.slices.length]!,
  })
  const report: Report = c?.report ?? [
    { heading: 'Indication', lines: [[row.indication]] },
    { heading: 'Findings', lines: [[template!.findings]] },
    { heading: 'Impression', lines: [[template!.impression]] },
  ]

  return {
    ...row,
    index,
    c,
    key,
    report,
    image: key && sliceUrl(key.stack, key.stack.windows[0]!, key.slice),
  }
})

export type StudyRow = (typeof studies)[number]

export const total = worklist.length
export const followedIndex = worklist.findIndex((w) => w.caseId === 'cta')
export const heroIndex = worklist.findIndex((w) => w.caseId === 'chest')
