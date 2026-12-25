'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { post } from './post'

export const JobForm = () => {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    const { ok, message } = await post('/api/ingest', { kind: 'job', ...Object.fromEntries(new FormData(event.currentTarget)) })
    setBusy(false)
    if (!ok) return setError(message)
    router.push('/')
    router.refresh()
  }

  return (
    <form className="form paper" onSubmit={submit}>
      <div className="pair">
        <div><label htmlFor="company">חברה</label><input id="company" name="company" required maxLength={200} /></div>
        <div><label htmlFor="role">תפקיד</label><input id="role" name="role" required maxLength={200} /></div>
      </div>
      <label htmlFor="link">קישור למשרה</label>
      <input id="link" name="link" type="url" dir="ltr" required placeholder="https://" />
      <div className="pair">
        <div><label htmlFor="location">מיקום (לא חובה)</label><input id="location" name="location" maxLength={200} /></div>
        <div>
          <label htmlFor="contactEmail">מייל של איש הקשר (לא חובה)</label>
          <input id="contactEmail" name="contactEmail" type="email" dir="ltr" aria-describedby="contact-help" />
        </div>
      </div>
      <p id="contact-help" className="muted">בלי כתובת, הסוכן יכין מסמכים אבל לא טיוטת מייל. בהדגמה השתמשו רק בכתובת בדיקה שלכם.</p>
      <label htmlFor="description">תיאור המשרה</label>
      <textarea id="description" name="description" rows={5} required dir="auto" />
      <label htmlFor="requirements">דרישות</label>
      <textarea id="requirements" name="requirements" rows={5} dir="auto" />
      <div className="row">
        <button className="button" disabled={busy}>{busy ? 'מוסיף…' : 'הוסף משרה'}</button>
        <span role="alert" className="error">{error}</span>
      </div>
    </form>
  )
}
