export function isStandalone() {
  return matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export function syncBadge(count: number) {
  if (!isStandalone()) return
  const update = count ? navigator.setAppBadge?.(count) : navigator.clearAppBadge?.()
  void update?.catch(() => {})
}
