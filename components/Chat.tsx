'use client'

import { useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '@/lib/chat'
import { direction } from './direction'
import { post } from './post'

const EXAMPLES = ['מה הכי דחוף השבוע?', 'למה ויתרת על המשרה האחרונה בארכיון?', 'מה כדאי לי ללמוד?', 'תסכם לי את ההכנה לראיון הקרוב']

export const Chat = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // בלי ערך מוחזר: בדפדפנים חדשים scrollIntoView מחזיר Promise, ו־React היה מתייחס אליו כאל פונקציית ניקוי.
    void end.current?.scrollIntoView({ block: 'nearest' })
  }, [messages, busy])

  const send = async (text: string) => {
    if (!text.trim() || busy) return
    const next: ChatMessage[] = [...messages, { role: 'user', text: text.trim() }]
    setMessages(next)
    setDraft('')
    setError('')
    setBusy(true)
    const { ok, data, message } = await post('/api/chat', { messages: next })
    setBusy(false)
    if (ok) return setMessages([...next, { role: 'assistant', text: data.answer }])
    // מחזירים את השאלה לתיבה, כדי שלא תאבד.
    setMessages(messages)
    setDraft(text)
    setError(message)
  }

  return (
    <div className="chat">
      <div className="messages" role="log" aria-live="polite" aria-label="השיחה עם עמית">
        {!messages.length && (
          <div className="examples">
            <p>אפשר להתחיל באחת השאלות:</p>
            {EXAMPLES.map((example) => (
              <button type="button" className="button quiet" key={example} onClick={() => send(example)}>{example}</button>
            ))}
          </div>
        )}
        {messages.map((message, index) => (
          <div key={index} className={`message ${message.role}`}>
            <strong>{message.role === 'user' ? 'אני' : 'עמית'}</strong>
            <p dir={direction(message.text)} className="prewrap">{message.text}</p>
          </div>
        ))}
        {busy && <p className="muted">עמית בודק בנתונים…</p>}
        <div ref={end} />
      </div>
      {error && <p className="error" role="alert">⚠️ {error}</p>}
      <form className="composer" onSubmit={(event) => { event.preventDefault(); void send(draft) }}>
        <label htmlFor="chat-input" className="visually-hidden">הודעה לעמית</label>
        <input id="chat-input" dir="auto" maxLength={4000} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="שאלו על המשרות, הראיונות או ההחלטות" />
        <button className="button" disabled={busy || !draft.trim()}>שלח</button>
      </form>
    </div>
  )
}
