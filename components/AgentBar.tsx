'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { AgentStatus } from '@/lib/types'
import { post } from './post'

type State = { status: AgentStatus; message: string; step: number; running: boolean }

const STATUS: Record<AgentStatus, [string, string]> = {
  idle: ['⏸', 'ממתין'],
  planning: ['🧭', 'מתכנן'],
  acting: ['⚙️', 'פועל'],
  awaiting: ['✋', 'ממתין לאישור'],
  failed: ['⚠️', 'נכשל'],
  done: ['✅', 'סיים'],
}

export const AgentBar = () => {
  const router = useRouter()
  const [state, setState] = useState<State | null>(null)
  const [requested, setRequested] = useState(false)
  const [note, setNote] = useState('')
  const wasRunning = useRef(false)

  const load = useCallback(async () => {
    if (document.hidden) return
    const response = await fetch('/api/agent/state').catch(() => null)
    if (!response?.ok) return
    const next: State = await response.json()
    if (wasRunning.current && !next.running) router.refresh()
    wasRunning.current = next.running
    setState(next)
  }, [router])

  const active = Boolean(state?.running || requested)
  useEffect(() => {
    void load()
    const timer = setInterval(load, active ? 2000 : 12_000)
    return () => clearInterval(timer)
  }, [load, active])

  const run = async (mode: 'queue' | 'briefing') => {
    setRequested(true)
    setNote('')
    const { ok, data, message } = await post('/api/agent/run', { mode })
    setRequested(false)
    if (!ok) setNote(message)
    else if (data.reason === 'empty') setNote('אין פריטים חדשים בתור')
    else if (data.reason === 'busy') setNote('הסוכן כבר עובד על פריט אחר')
    else if (data.remaining) setNote(`נשארו בתור: ${data.remaining}. לחצו שוב כדי להמשיך`)
    await load()
    router.refresh()
  }
  const stop = async () => setNote((await post('/api/agent/stop')).message)

  const [icon, label] = STATUS[state?.status ?? 'idle']
  return (
    <section className={`agent-bar agent-${state?.status ?? 'idle'}`} aria-label="מצב הסוכן">
      <p className="agent-status" role="status" aria-live="polite">
        <span aria-hidden>{icon}</span> <strong>{label}</strong>
        {state && <span>{state.running && state.step ? `צעד ${state.step}: ` : ''}{state.message}</span>}
        {note && <span className="agent-note">{note}</span>}
      </p>
      <div className="row">
        <button type="button" className="button" onClick={() => run('queue')} disabled={active}>הרץ סוכן</button>
        <button type="button" className="button quiet" onClick={() => run('briefing')} disabled={active}>הרץ תדריך בוקר</button>
        <button type="button" className="button danger" onClick={stop} disabled={!active}>עצור</button>
      </div>
    </section>
  )
}
