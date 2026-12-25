import { decideApproval } from '@/lib/approvals'
import { fail, field, handler, readJson } from '@/lib/api'
import { hasSession } from '@/lib/auth'

export const maxDuration = 60

export const POST = handler(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  if (!(await hasSession())) return fail(401, 'אין הרשאה')
  const { id } = await params
  const body = await readJson(request)
  if (!body || !/^[\w-]+$/.test(id)) return fail(400, 'בקשה לא תקינה')
  if (body.action !== 'approve' && body.action !== 'reject') return fail(400, 'action חייב להיות approve או reject')
  const subject = field(body, 'subject', 500)
  const text = field(body, 'body', 20_000)
  if (body.action === 'approve' && (!subject || !text)) return fail(400, 'חסרים נושא או תוכן')
  const { status, message } = await decideApproval(id, body.action, { subject, body: text })
  return status === 200 ? Response.json({ message }) : fail(status, message)
})
