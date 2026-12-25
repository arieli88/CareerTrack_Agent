import { runAgent } from '@/lib/agent/loop'
import { fail, field, handler, readJson } from '@/lib/api'
import { hasCronSecret, hasIngestSecret, hasSession } from '@/lib/auth'
import { QUEUES, retryItem, type QueueName } from '@/lib/firestore/store'

export const maxDuration = 60

/** Vercel Cron: סקירת הבוקר היזומה. */
export const GET = handler(async (request: Request) => {
  if (!hasCronSecret(request)) return fail(401, 'אין הרשאה')
  return Response.json(await runAgent('cron', 'briefing'))
})

/** "הרץ סוכן" ו"הרץ תדריך" מהאתר, וריקון התור מ־Apps Script. */
export const POST = handler(async (request: Request) => {
  const fromAutomation = hasIngestSecret(request)
  if (!fromAutomation && !(await hasSession())) return fail(401, 'אין הרשאה')
  const body = await readJson(request)
  if (!body) return fail(400, 'גוף הבקשה אינו JSON תקין')

  const retryId = field(body, 'retryId', 128)
  const queue = QUEUES.find((name) => name === body.queue) as QueueName | undefined
  if (retryId) {
    if (!queue || !/^[\w-]+$/.test(retryId)) return fail(400, 'פריט לא תקין')
    if (!(await retryItem(queue, retryId))) return fail(409, 'הפריט כבר לא ממתין לניסיון חוזר')
  }
  const mode = body.mode === 'briefing' && !fromAutomation ? 'briefing' : 'queue'
  return Response.json(await runAgent(fromAutomation ? 'ingest' : 'user', mode))
})
