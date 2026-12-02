type ImageTarget = { studyUID: string } | { accession: string } | { patientID: string }

export function iidUrl(base: string, target: ImageTarget): string {
  const url = new URL(base)
  for (const name of ['requestType', 'studyUID', 'accessionNumber', 'patientID']) url.searchParams.delete(name)
  if ('patientID' in target) {
    url.searchParams.set('requestType', 'PATIENT')
    url.searchParams.set('patientID', target.patientID)
  } else {
    url.searchParams.set('requestType', 'STUDY')
    if ('studyUID' in target) url.searchParams.set('studyUID', target.studyUID)
    else url.searchParams.set('accessionNumber', target.accession)
  }
  return url.href
}

export interface ImageFrame {
  studyUID: string
  seriesUID: string
  instanceUID: string
  frame: number
}

export function renderedFrameUrl(base: string, image: ImageFrame): string {
  const { studyUID, seriesUID, instanceUID, frame } = image
  const url = new URL(base)
  url.pathname = `${url.pathname.replace(/\/+$/, '')}/studies/${encodeURIComponent(studyUID)}/series/${encodeURIComponent(seriesUID)}/instances/${encodeURIComponent(instanceUID)}/frames/${frame}/rendered`
  return url.href
}
