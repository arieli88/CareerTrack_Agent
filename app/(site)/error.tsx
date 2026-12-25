'use client'

import Link from 'next/link'

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="empty" role="alert">
      <h1>משהו השתבש בעמוד הזה</h1>
      <p>נסו שוב. אם זה חוזר, בדיקת החיבורים במסך ההגדרות תראה אם משהו מנותק.</p>
      <div className="row">
        <button type="button" className="button" onClick={reset}>נסה שוב</button>
        <Link href="/settings">להגדרות</Link>
      </div>
    </div>
  )
}
