/** A phrase in a report. A string is unchanged. An object is a tracked change. */
export type Segment =
  | string
  | { prelim?: string; final?: string; style?: true }

export interface Section {
  heading: string
  lines: Segment[][]
}

export type Report = Section[]

export function text(report: Report, version: 'prelim' | 'final'): string {
  return report
    .map((s) =>
      s.lines
        .map((line) =>
          line
            .map((seg) => (typeof seg === 'string' ? seg : seg[version] ?? ''))
            .filter(Boolean)
            .join(' '),
        )
        .join('\n'),
    )
    .join('\n')
}

export function impression(report: Report, version: 'prelim' | 'final'): string {
  const section = report.find((s) => s.heading === 'Impression')
  return section ? text([section], version).split('\n').filter(Boolean).join(' ') : ''
}

export const chestCt: Report = [
  { heading: 'Indication', lines: [['Fever, cough. Pneumonia?']] },
  { heading: 'Comparison', lines: [['None.']] },
  {
    heading: 'Technique',
    lines: [['Contrast-enhanced CT of the chest. 3 mm axial images with coronal and sagittal reformats.']],
  },
  {
    heading: 'Findings',
    lines: [
      [
        'Lungs and airways: No consolidation or',
        { prelim: 'ground glass', final: 'ground-glass', style: true },
        'opacity.',
        'Scarring and traction bronchiectasis at the right apex.',
        {
          final:
            '2.0 cm thick-walled cavitary nodule in the posterior left upper lobe (series 2, image 28). No other nodules.',
        },
        'Central airways are patent.',
      ],
      ['Pleura: No effusion or pneumothorax.'],
      ['Mediastinum and hila: No lymphadenopathy.', { prelim: 'Heart size normal.', final: 'Normal heart size.', style: true }, 'No pericardial effusion.'],
      ['Vessels: Thoracic aorta and pulmonary arteries are normal in caliber.'],
      ['Upper abdomen: Visualized liver, spleen and adrenal glands are unremarkable.'],
      ['Bones and soft tissues: No acute osseous abnormality.', { prelim: 'Mild thoracic spondylosis.', final: 'Mild degenerative changes of the thoracic spine.', style: true }],
    ],
  },
  {
    heading: 'Impression',
    lines: [
      ['1. No pneumonia.'],
      [
        {
          final:
            '2. 2.0 cm thick-walled nodule in the posterior left upper lobe (series 2, image 28), suspicious for malignancy. Recommend PET/CT or tissue sampling.',
        },
      ],
      [{ prelim: '2. Right apical scarring.', final: '3. Right apical scarring.', style: true }],
    ],
  },
]

export const cacCt: Report = [
  { heading: 'Indication', lines: [['Known left upper lobe mass. Cough, weight loss.']] },
  { heading: 'Comparison', lines: [['None.']] },
  { heading: 'Technique', lines: [['Noncontrast CT of the chest. 5 mm axial images.']] },
  {
    heading: 'Findings',
    lines: [
      ['Lungs: Known left upper lobe mass. No consolidation.'],
      ['Pleura: No effusion or pneumothorax.'],
      [
        'Heart and vessels: Normal heart size. No pericardial effusion.',
        { final: 'Dense coronary artery calcification along the LAD.' },
      ],
      ['Bones: No acute fracture.'],
    ],
  },
  {
    heading: 'Impression',
    lines: [
      ['1. Known left upper lobe mass. No acute finding.'],
      [{ final: '2. Coronary artery calcification.' }],
    ],
  },
]

export const copdXr: Report = [
  { heading: 'Indication', lines: [['Cough, wheeze.']] },
  { heading: 'Technique', lines: [['Single PA view of the chest.']] },
  {
    heading: 'Findings',
    lines: [
      [
        'Lungs: No focal consolidation.',
        { final: 'Hyperinflated lungs with flattened hemidiaphragms.' },
      ],
      ['Pleura: No effusion or pneumothorax.'],
      ['Heart and mediastinum: Normal size.'],
    ],
  },
  {
    heading: 'Impression',
    lines: [
      ['1. No acute cardiopulmonary process.'],
      [{ final: '2. Hyperinflation, compatible with COPD.' }],
    ],
  },
]

export const appendixCt: Report = [
  { heading: 'Indication', lines: [['Right lower quadrant pain.']] },
  { heading: 'Comparison', lines: [['None.']] },
  { heading: 'Technique', lines: [['CT of the abdomen and pelvis with IV contrast.']] },
  {
    heading: 'Findings',
    lines: [
      [
        {
          prelim: 'Appendix: Borderline 7 mm caliber. Possible early appendicitis.',
          final: 'Appendix: 6 mm, filled with oral contrast. No periappendiceal stranding.',
        },
      ],
      ['Bowel: No obstruction.'],
      ['Other: No free fluid or free air.'],
    ],
  },
  {
    heading: 'Impression',
    lines: [
      [
        {
          prelim: 'Possible early appendicitis.',
          final: 'Normal appendix. No acute abdominal process.',
        },
      ],
    ],
  },
]

export const chestXr: Report = [
  { heading: 'Indication', lines: [['Shortness of breath.']] },
  { heading: 'Technique', lines: [['Single frontal view of the chest.']] },
  {
    heading: 'Findings',
    lines: [
      [
        { prelim: 'No focal consolidation.', final: 'Lungs are clear.', style: true },
        'No pleural effusion or pneumothorax. Heart size and mediastinal contours are normal.',
      ],
    ],
  },
  { heading: 'Impression', lines: [['No acute cardiopulmonary process.']] },
]

export const chestPainXr: Report = [
  { heading: 'Indication', lines: [['Chest pain.']] },
  { heading: 'Technique', lines: [['Single frontal view of the chest.']] },
  { heading: 'Findings', lines: [['No focal airspace opacity. No pleural effusion or pneumothorax.']] },
  { heading: 'Impression', lines: [[
    { prelim: 'No acute cardiopulmonary process.', final: 'No acute cardiopulmonary abnormality.', style: true },
  ]] },
]

export const abdomenCt: Report = [
  { heading: 'Indication', lines: [['Right upper quadrant pain.']] },
  { heading: 'Technique', lines: [['Contrast-enhanced CT of the abdomen and pelvis, portal venous phase.']] },
  {
    heading: 'Findings',
    lines: [
      [
        'Liver:',
        { prelim: 'Simple cyst in the right hepatic lobe.', final: 'Right hepatic lobe simple cyst.', style: true },
        'No other focal lesion.',
      ],
      ['Gallbladder and biliary tree: No stones, wall thickening or ductal dilation.'],
      ['Pancreas, spleen, adrenals and kidneys: Unremarkable.'],
      ['Bowel: Normal appendix. No obstruction or inflammatory change.'],
      ['Bones and soft tissues: Unremarkable.'],
    ],
  },
  { heading: 'Impression', lines: [['No acute abnormality.']] },
]

export const ctaChest: Report = [
  { heading: 'Indication', lines: [['Pleuritic chest pain. Elevated D-dimer.']] },
  { heading: 'Comparison', lines: [['CT chest 3 months ago.']] },
  { heading: 'Technique', lines: [['CT pulmonary angiogram. 5 mm axial images.']] },
  {
    heading: 'Findings',
    lines: [
      [
        'Pulmonary arteries: Good contrast opacification to the segmental level. No central or lobar filling defect.',
        {
          prelim: 'Possible filling defect in a right lower lobe subsegmental artery versus mixing artifact.',
          final: 'Flow artifact in the right lower lobe segmental arteries on the arterial phase. No embolus.',
        },
      ],
      ['Lungs: Known left lower lobe mass, unchanged. Fibrotic change in both lower lobes, unchanged.'],
      ['Heart and mediastinum: Heart size normal. No pericardial effusion. No lymphadenopathy.'],
      ['Bones: No acute abnormality.'],
    ],
  },
  {
    heading: 'Impression',
    lines: [
      [
        {
          prelim: '1. Possible right lower lobe subsegmental pulmonary embolism versus mixing artifact.',
          final: '1. No pulmonary embolism. Flow artifact in the right lower lobe segmental arteries.',
        },
      ],
      ['2. Known left lower lobe mass and fibrotic lung disease, unchanged.'],
    ],
  },
]

export const rllNoduleCt: Report = [
  { heading: 'Indication', lines: [['Hemoptysis. Former smoker.']] },
  { heading: 'Comparison', lines: [['None.']] },
  { heading: 'Technique', lines: [['Contrast-enhanced CT of the chest. 3 mm axial images with coronal and sagittal reformats.']] },
  {
    heading: 'Findings',
    lines: [
      [
        'Lungs and airways: 7 mm solid nodule in the superior segment of the right lower lobe (series 2, image 40). No consolidation.',
        { prelim: 'Airways are patent.', final: 'Central airways are patent.', style: true },
      ],
      ['Pleura: No effusion or pneumothorax.'],
      ['Mediastinum and hila: No lymphadenopathy. Heart size normal.'],
      ['Bones and soft tissues: No acute osseous abnormality.'],
    ],
  },
  {
    heading: 'Impression',
    lines: [['7 mm right lower lobe nodule. In a patient with hemoptysis, recommend follow-up CT chest in 3 months or PET/CT.']],
  },
]
