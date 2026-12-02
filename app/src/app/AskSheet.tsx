import { useState } from 'react'
import { Check } from '../components/Icons'
import type { Case } from '../data/cases'
import { store } from '../store'
import './AskSheet.css'

const quick = ['Thanks, will do.', 'Can we look at it together?', 'Was it visible on my window?']

export function AskSheet({ c, onClose }: { c: Case; onClose: () => void }) {
  const [text, setText] = useState('')
  const [sent, setSent] = useState(false)

  const send = (msg: string) => {
    if (!msg.trim()) return
    store.setAsked(c.id, msg.trim())
    setSent(true)
    setTimeout(onClose, 900)
  }

  return (
    <>
      <div className="scrim scrim-on" onClick={onClose} />
      <div className="sheet sheet-open ask" role="dialog" aria-label="Ask your attending">
        <div className="sheet-top">
          <button className="sheet-grab" onClick={onClose} aria-label="Close">
            <i />
          </button>
          <button className="sheet-x" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="ask-body">
          <b>Ask your attending</b>
          <span className="muted">
            {c.exam} · {c.time}
          </span>
          {sent ? (
            <div className="ask-sent">
              <i>
                <Check />
              </i>
              Sent
            </div>
          ) : (
            <>
              <div className="ask-quick">
                {quick.map((q) => (
                  <button key={q} onClick={() => setText(q)} aria-pressed={text === q}>
                    {q}
                  </button>
                ))}
              </div>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Or write your own"
                rows={3}
              />
              <button className="primary" disabled={!text.trim()} onClick={() => send(text)}>
                Send
              </button>
            </>
          )}
        </div>
      </div>
    </>
  )
}
