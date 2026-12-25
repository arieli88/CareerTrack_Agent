'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { post } from './post'

type Props = { url: string; body?: object; label: string; busyLabel: string; describe?: string }

export const ActionButton = ({ url, body, label, busyLabel, describe }: Props) => {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const act = async () => {
    setBusy(true)
    const result = await post(url, body)
    setBusy(false)
    setMessage(result.message)
    router.refresh()
  }
  return (
    <span className="action">
      <button type="button" className="button quiet" onClick={act} disabled={busy} aria-label={describe ?? label}>
        {busy ? busyLabel : label}
      </button>
      <span role="status">{message}</span>
    </span>
  )
}
