function oru(status, control, time, findings) {
  const order = Array(26).fill('')
  order[0] = 'OBR'
  order[3] = 'DEMO-A1'
  order[4] = 'XR^Chest radiograph'
  order[22] = time
  order[25] = status
  return [
    String.raw`MSH|^~\&|REPORTS|DEMO|DEBRIEF|DEMO|${time}||ORU^R01|${control}|P|2.5.1`,
    'PID|1||DEMO-1^^^DEMO^MR',
    order.join('|'),
    `OBX|1|TX|FINDINGS||${findings}||||||${status}`,
  ].join('\r')
}

export const preliminaryOru = oru('P', 'Demo-1', '20261201040500', 'No focal opacity.')
export const finalOru = oru('F', 'Demo-2', '20261201083100', String.raw`No focal opacity.~Hyperinflation \T\ flattened diaphragms.`)
