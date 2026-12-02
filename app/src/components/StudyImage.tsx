import { useState } from 'react'
import type { KeyImage } from '../data/cases'
import { Stack } from './Stack'

export function StudyImage({ image, title }: { image?: KeyImage; title: string }) {
  const [slice, setSlice] = useState(image?.slice ?? 0)
  const [win, setWin] = useState(image?.stack.windows[0])

  if (!image || !win) return <p className="muted">Image unavailable</p>

  return (
    <>
      <Stack stack={image.stack} slice={slice} onSlice={setSlice} window={win} onWindow={setWin}
        keySlice={image.slice} flag={image.flag} title={title} />
      <small className="credit">SIIM Hackathon Dataset · CC BY 3.0</small>
    </>
  )
}
