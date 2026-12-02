import { useLayoutEffect, useState, type RefObject } from 'react'

/** Scales a fixed-size device card down to fit its stage on desktop. Phones get the raw layout. */
export function useFit(stage: RefObject<HTMLElement | null>, width: number, height: number): number {
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const fit = () => {
      if (matchMedia('(max-width: 760px)').matches) return setScale(1)
      const r = el.getBoundingClientRect()
      setScale(Math.min(1, (r.width - 32) / width, (r.height - 16) / height))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [stage, width, height])
  return scale
}
