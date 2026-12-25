import { fail, handler } from '@/lib/api'
import { hasSession } from '@/lib/auth'
import { undoAction } from '@/lib/firestore/undo'

export const POST = handler(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  if (!(await hasSession())) return fail(401, 'אין הרשאה')
  const { id } = await params
  if (!/^[\w-]+$/.test(id)) return fail(400, 'בקשה לא תקינה')
  const { ok, message } = await undoAction(id)
  return ok ? Response.json({ message }) : fail(409, message)
})
