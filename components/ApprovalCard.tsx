'use client'

import { useRouter } from 'next/navigation'
import { useId, useState } from 'react'
import type { Approval, WithId } from '@/lib/types'
import { direction } from './direction'
import { post } from './post'
import { Tag } from './Tag'

export const ApprovalCard = ({ approval, title }: { approval: WithId<Approval>; title: string }) => {
  const router = useRouter()
  const id = useId()
  const [editing, setEditing] = useState(false)
  const [subject, setSubject] = useState(approval.subject)
  const [body, setBody] = useState(approval.body)
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null)
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)

  const decide = async (action: 'approve' | 'reject') => {
    setBusy(action)
    const { ok, message } = await post(`/api/approvals/${approval.id}`, { action, subject, body })
    setBusy(null)
    setEditing(false)
    setResult({ ok, message })
    router.refresh()
  }
  const closed = Boolean(busy || result?.ok)

  return (
    <article className="paper approval">
      <header className="split">
        <h2>{title}</h2>
        <Tag status={approval.status} />
      </header>
      <p className="external">🔒 יישלח לגורם חיצוני: <bdi>{approval.to}</bdi></p>
      <p><strong>למה:</strong> {approval.why}</p>
      {editing ? (
        <div className="form">
          <label htmlFor={`${id}-subject`}>נושא</label>
          <input id={`${id}-subject`} dir="auto" value={subject} onChange={(event) => setSubject(event.target.value)} />
          <label htmlFor={`${id}-body`}>תוכן המייל</label>
          <textarea id={`${id}-body`} dir="auto" rows={12} value={body} onChange={(event) => setBody(event.target.value)} />
        </div>
      ) : (
        <div className="mail" dir={direction(body)}>
          <p><strong>{subject}</strong></p>
          <p className="prewrap">{body}</p>
        </div>
      )}
      {approval.error && !result && <p className="error">⚠️ {approval.error}</p>}
      <div className="row">
        <button type="button" className="button" disabled={closed || !subject.trim() || !body.trim()} onClick={() => decide('approve')}>
          {busy === 'approve' ? 'שולח…' : 'אשר ושלח'}
        </button>
        <button type="button" className="button quiet" disabled={closed} onClick={() => setEditing(!editing)}>
          {editing ? 'סיום עריכה' : 'ערוך'}
        </button>
        <button type="button" className="button danger" disabled={closed} onClick={() => decide('reject')}>
          {busy === 'reject' ? 'דוחה…' : 'דחה'}
        </button>
        <span role="status" className={result && !result.ok ? 'error' : ''}>{result?.message}</span>
      </div>
    </article>
  )
}
