'use client'

import { useState } from 'react'

type Check = { name: string; ok: boolean; message: string }

export const HealthCheck = () => {
  const [checks, setChecks] = useState<Check[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async () => {
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/health')
      const data = await response.json()
      if (response.ok) setChecks(data.checks)
      else setError(data.error)
    } catch {
      setError('אין תשובה מהשרת')
    }
    setBusy(false)
  }
  return (
    <div>
      <button type="button" className="button" onClick={run} disabled={busy}>{busy ? 'בודק…' : 'בדוק חיבורים'}</button>
      <div role="status">
        {error && <p className="error">⚠️ {error}</p>}
        {checks && (
          <ul className="checks">
            {checks.map((check) => (
              <li key={check.name}><span aria-hidden>{check.ok ? '✅' : '⚠️'}</span> <strong>{check.name}</strong> <span>{check.message}</span></li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
