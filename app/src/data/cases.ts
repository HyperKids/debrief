import { abdomenCt, appendixCt, cacCt, chestCt, chestXr, copdXr, ctaChest, chestPainXr, rllNoduleCt, type Report } from './reports'
import { abdStack, cacStack, chestStack, copdStack, ctaStack, cxrStack, type Stack } from './images'

export type Severity = 'major' | 'minor' | 'style' | 'agree'

/** Pixel coordinates on the 512 px slice. `tail` is where the arrow starts; `tip` is where it points. */
export interface Arrow {
  tail: [number, number]
  tip: [number, number]
}

export interface Flag {
  center: [number, number]
  radius: number
}

export interface KeyImage {
  stack: Stack
  slice: number
  arrow?: Arrow
  flag?: Flag
}

export interface Patient {
  name: string
  age: number
  sex: 'F' | 'M'
  mrn: string
  acc: string
}

export const patient = (first: string, age: number, sex: Patient['sex'], mrn: number, acc: number): Patient => ({
  name: `DEMO, ${first}`,
  age,
  sex,
  mrn: `DEMO-${mrn}`,
  acc: `DEMO-A${acc}`,
})

export interface Case {
  id: string
  patient: Patient
  exam: string
  short: string
  time: string
  indication: string
  severity: Severity
  /** One line, what changed clinically. */
  change?: string
  note?: string
  report: Report
  signed: string
  key?: KeyImage
  followed?: true
  outcome?: string
  goodCall?: string
}

export const cases: Case[] = [
  {
    id: 'chest',
    patient: patient('Ravi', 60, 'M', 1032, 30247),
    exam: 'CT chest with contrast',
    short: 'CT chest',
    time: '2:47 AM',
    indication: 'Fever, cough. Pneumonia?',
    severity: 'major',
    change: 'Missed: 2.0 cm cavitary LUL nodule',
    note: 'Missed 2 cm thick-walled cavitary LUL nodule, im 28. Thick wall favors cancer over infection. Called ED to arrange PET/CT.',
    report: chestCt,
    signed: '8:14 AM',
    key: { stack: chestStack, slice: 27, arrow: { tail: [478, 438], tip: [430, 384] } },
  },
  {
    id: 'cac',
    patient: patient('Andy', 74, 'M', 5072, 30120),
    exam: 'CT chest without contrast',
    short: 'CT chest',
    time: '1:20 AM',
    indication: 'Known LUL mass. Weight loss.',
    severity: 'minor',
    change: 'Added: coronary artery calcification',
    note: 'Dense LAD calcium. Report it on every chest CT.',
    report: cacCt,
    signed: '7:58 AM',
    key: { stack: cacStack, slice: 31, arrow: { tail: [392, 136], tip: [330, 184] } },
  },
  {
    id: 'copd',
    patient: patient('Elliot', 60, 'M', 2213, 30405),
    exam: 'XR chest 1 view',
    short: 'XR chest',
    time: '4:05 AM',
    indication: 'Cough, wheeze',
    severity: 'minor',
    change: 'Added: hyperinflation, likely COPD',
    note: 'Flat hemidiaphragms, hyperlucent lungs. Call the hyperinflation.',
    report: copdXr,
    signed: '8:31 AM',
    key: { stack: copdStack, slice: 0, arrow: { tail: [118, 360], tip: [150, 430] } },
  },
  {
    id: 'cxr',
    patient: patient('Maya', 34, 'F', 3381, 30015),
    exam: 'XR chest 1 view',
    short: 'XR chest',
    time: '12:15 AM',
    indication: 'Shortness of breath',
    severity: 'style',
    change: '"No focal consolidation." to "Lungs are clear."',
    report: chestXr,
    signed: '7:52 AM',
    key: { stack: cxrStack, slice: 0 },
  },
  {
    id: 'lspine',
    patient: patient('Hank', 58, 'M', 4420, 30530),
    exam: 'XR chest 1 view',
    short: 'XR chest',
    time: '5:30 AM',
    indication: 'Chest pain',
    severity: 'style',
    change: '"No acute cardiopulmonary process." to "No acute cardiopulmonary abnormality."',
    report: chestPainXr,
    signed: '8:47 AM',
    key: { stack: cxrStack, slice: 0 },
  },
  {
    id: 'liver',
    patient: patient('Luis', 60, 'M', 1758, 30340),
    exam: 'CT abdomen/pelvis with contrast',
    short: 'CT A/P',
    time: '3:40 AM',
    indication: 'RUQ pain',
    severity: 'style',
    change: '"Simple cyst in the right hepatic lobe." to "Right hepatic lobe simple cyst."',
    report: abdomenCt,
    signed: '8:22 AM',
    key: { stack: abdStack, slice: 14 },
  },
  {
    id: 'cta',
    patient: patient('Joe', 60, 'M', 1705, 30420),
    exam: 'CTA chest, PE protocol',
    short: 'CTA chest',
    time: '4:20 AM',
    indication: 'Pleuritic chest pain',
    severity: 'agree',
    change: 'Possible RLL subsegmental PE vs mixing artifact',
    outcome: 'Final: flow artifact. No PE.',
    report: ctaChest,
    signed: '8:19 AM',
    followed: true,
    key: { stack: ctaStack, slice: 16, flag: { center: [196, 296], radius: 30 } },
  },
  {
    id: 'appy',
    patient: patient('Theo', 60, 'M', 2964, 30230),
    exam: 'CT abdomen/pelvis with contrast',
    short: 'CT A/P',
    time: '2:30 AM',
    indication: 'RLQ pain',
    severity: 'agree',
    change: 'Possible early appendicitis',
    outcome: 'Final: normal appendix.',
    report: appendixCt,
    signed: '8:10 AM',
    followed: true,
    key: { stack: abdStack, slice: 42 },
  },
  {
    id: 'rll',
    patient: patient('Ruth', 71, 'F', 6107, 30308),
    exam: 'CT chest with contrast',
    short: 'CT chest',
    time: '3:08 AM',
    indication: 'Hemoptysis',
    severity: 'agree',
    change: 'Called: 7 mm RLL nodule',
    goodCall: 'good catch, subtle. 7 mm RLL nodule against a vessel, im 40.',
    report: rllNoduleCt,
    signed: '8:02 AM',
    key: { stack: chestStack, slice: 39, arrow: { tail: [52, 444], tip: [94, 390] } },
  },
]

export const byId = new Map(cases.map((c) => [c.id, c]))

export const followed = cases.find((c) => c.followed)!
export const goodCall = cases.find((c) => c.goodCall)!
export const hero = byId.get('chest')!

export type Tag = 'major' | 'minor' | 'great'

export const tagLabel: Record<Tag, string> = { major: 'Major', minor: 'Minor', great: 'Good call' }
