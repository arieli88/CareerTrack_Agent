'use client'

import { useEffect, useRef, useState } from 'react'
import { Chat } from './Chat'

/** עמית זמין מכל מסך. החלון רק מוסתר בסגירה, ולכן השיחה נשמרת גם במעבר בין עמודים. */
export const ChatWidget = () => {
  const [open, setOpen] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open) panel.current?.querySelector('input')?.focus()
  }, [open])

  const close = () => {
    setOpen(false)
    toggle.current?.focus()
  }

  return (
    <>
      <section
        ref={panel} id="chat-panel" className="chat-panel" hidden={!open} aria-label="שיחה עם עמית"
        onKeyDown={(event) => { if (event.key === 'Escape') close() }}
      >
        <header>
          <h2>עמית, יועץ הקריירה שלך</h2>
          <button type="button" className="chat-close" onClick={close} aria-label="סגור את הצ׳ט">✕</button>
        </header>
        <p className="abilities">
          <strong>אני יכול</strong> להסביר החלטות, לסדר עדיפויות ולעזור בהכנה לראיון.{' '}
          <strong>אני לא יכול</strong> לשלוח, לשנות או למחוק, ואני עלול לטעות.
        </p>
        <Chat />
      </section>
      <button
        ref={toggle} type="button" className="chat-toggle" onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open} aria-controls="chat-panel" aria-label={open ? 'סגור את הצ׳ט' : 'שאל את עמית'}
      >
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {open
            ? <path d="M6 6l12 12M18 6L6 18" />
            : <><path d="M20 4H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h3v4l5-4h8a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1z" /><path d="M8 9h8M8 12.500h5" /></>}
        </svg>
      </button>
    </>
  )
}
