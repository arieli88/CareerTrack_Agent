'use client'

import { useActionState } from 'react'
import type { FormState } from '@/app/actions'

type Props = {
  action: (previous: FormState, form: FormData) => Promise<FormState>
  submit: string
  busy: string
  className?: string
  children: React.ReactNode
}

export const ActionForm = ({ action, submit, busy, className, children }: Props) => {
  const [state, run, pending] = useActionState(action, null)
  return (
    <form action={run} className={className}>
      {children}
      <div className="row">
        <button className="button" disabled={pending}>{pending ? busy : submit}</button>
        <span role="status" className={state && !state.ok ? 'error' : ''}>{state?.message}</span>
      </div>
    </form>
  )
}
