import { byId, hero, patient, type Case } from './cases'
import { abdStack, ctaStack, cxrStack } from './images'
import type { Report } from './reports'

export interface Shift {
  id: string
  date: string
  nextDay: string
  reads: number
  /** Changed, flagged and great-call cases. Everything else that night was agree. */
  cases: Case[]
}

const peCt: Report = [
  { heading: 'Indication', lines: [['Pleuritic chest pain, tachycardia.']] },
  { heading: 'Comparison', lines: [['None.']] },
  { heading: 'Technique', lines: [['CT pulmonary angiogram. 1.25 mm axial images with MIP reformats.']] },
  {
    heading: 'Findings',
    lines: [
      [
        'Pulmonary arteries: Good opacification to the subsegmental level.',
        {
          prelim: 'Possible filling defect in a left lower lobe segmental artery.',
          final: 'No filling defect. Partial volume of a left lower lobe segmental artery on axial images, normal on reformats.',
        },
      ],
      ['Lungs: Clear. No effusion.'],
      ['Heart: Normal size. RV/LV ratio under 1.'],
    ],
  },
  {
    heading: 'Impression',
    lines: [
      [
        {
          prelim: 'Possible left lower lobe segmental pulmonary embolism.',
          final: 'No pulmonary embolism.',
        },
      ],
    ],
  },
]

const chestXr: Report = [
  { heading: 'Indication', lines: [['Chest pain after fall.']] },
  { heading: 'Comparison', lines: [['None.']] },
  { heading: 'Technique', lines: [['Single frontal view of the chest.']] },
  {
    heading: 'Findings',
    lines: [
      ['Lungs: Clear.'],
      [
        {
          prelim: 'Pleura: Possible small left apical pneumothorax.',
          final: 'Pleura: No pneumothorax or effusion.',
        },
      ],
      ['Heart and mediastinum: Normal.'],
      ['Bones: No displaced rib fracture.'],
    ],
  },
  {
    heading: 'Impression',
    lines: [
      [
        {
          prelim: 'Possible small left apical pneumothorax.',
          final: 'No acute cardiopulmonary abnormality.',
        },
      ],
    ],
  },
]

const obstructionCt: Report = [
  { heading: 'Indication', lines: [['Vomiting, abdominal distension. Prior appendectomy.']] },
  { heading: 'Comparison', lines: [['None.']] },
  { heading: 'Technique', lines: [['CT of the abdomen and pelvis with oral and IV contrast.']] },
  {
    heading: 'Findings',
    lines: [
      [
        {
          prelim: 'Bowel: Mildly prominent mid small bowel loops. Possible early small bowel obstruction.',
          final: 'Bowel: Small bowel loops are normal in caliber. Oral contrast reaches the colon.',
        },
      ],
      ['Solid organs: Unremarkable.'],
      ['Other: No free air or free fluid.'],
    ],
  },
  {
    heading: 'Impression',
    lines: [
      [
        {
          prelim: 'Possible early small bowel obstruction.',
          final: 'No bowel obstruction.',
        },
      ],
    ],
  },
]

export const shifts: Shift[] = [
  {
    id: 'nov29',
    date: 'Sun Nov 29',
    nextDay: 'Mon Nov 30',
    reads: 36,
    cases: [
      {
        ...byId.get('cac')!,
        id: 'stone',
        time: '1:52 AM',
        patient: patient('Omar', 45, 'M', 7731, 29152),
        signed: '8:06 AM',
      },
      {
        id: 'pe',
        patient: patient('Ned', 60, 'M', 8124, 29431),
        exam: 'CTA chest, PE protocol',
        short: 'CTA chest',
        time: '4:31 AM',
        indication: 'Pleuritic chest pain',
        severity: 'agree',
        change: 'Possible LLL segmental PE',
        outcome: 'Final: no PE.',
        followed: true,
        key: { stack: ctaStack, slice: 16 },
        report: peCt,
        signed: '8:40 AM',
      },
    ],
  },
  {
    id: 'nov28',
    date: 'Sat Nov 28',
    nextDay: 'Sun Nov 29',
    reads: 41,
    cases: [
      {
        id: 'ptx',
        patient: patient('Kai', 60, 'M', 8650, 28040),
        exam: 'XR chest 1 view',
        short: 'XR chest',
        time: '12:40 AM',
        indication: 'Chest pain after fall',
        severity: 'agree',
        change: 'Possible small left apical pneumothorax',
        outcome: 'Final: no pneumothorax.',
        followed: true,
        key: { stack: cxrStack, slice: 0 },
        report: chestXr,
        signed: '7:55 AM',
      },
    ],
  },
  {
    id: 'nov27',
    date: 'Fri Nov 27',
    nextDay: 'Sat Nov 28',
    reads: 39,
    cases: [
      {
        id: 'scaphoid',
        time: '2:14 AM',
        patient: patient('Lily', 22, 'F', 9012, 27214),
        exam: hero.exam,
        short: hero.short,
        indication: hero.indication,
        severity: 'agree',
        change: 'Called: 2.0 cm cavitary LUL nodule',
        goodCall: 'Good catch on the thick-walled cavitary nodule.',
        report: hero.report.map((section) => ({
          ...section,
          lines: section.lines.map((line) => line.map((segment) =>
            typeof segment === 'string' ? segment : segment.final ?? '',
          )),
        })),
        key: hero.key,
        signed: '8:12 AM',
      },
    ],
  },
  {
    id: 'nov26',
    date: 'Thu Nov 26',
    nextDay: 'Fri Nov 27',
    reads: 33,
    cases: [
      {
        ...byId.get('copd')!,
        id: 'shoulder',
        time: '11:46 PM',
        patient: patient('Ben', 41, 'M', 9377, 26146),
        signed: '7:49 AM',
      },
    ],
  },
  {
    id: 'nov25',
    date: 'Wed Nov 25',
    nextDay: 'Thu Nov 26',
    reads: 38,
    cases: [
      {
        id: 'sbo',
        patient: patient('Walt', 60, 'M', 9845, 25322),
        exam: 'CT abdomen/pelvis with contrast',
        short: 'CT A/P',
        time: '3:22 AM',
        indication: 'Vomiting, distension',
        severity: 'agree',
        change: 'Possible early small bowel obstruction',
        outcome: 'Final: no obstruction.',
        followed: true,
        key: { stack: abdStack, slice: 36 },
        report: obstructionCt,
        signed: '8:27 AM',
      },
    ],
  },
]

export const shiftById = new Map(shifts.map((s) => [s.id, s]))
