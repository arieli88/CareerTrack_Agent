import { after } from 'next/server'
import { runAgent } from '@/lib/agent/loop'
import { fail, handler, readJson } from '@/lib/api'
import { hasIngestSecret, hasSession } from '@/lib/auth'
import { ingest } from '@/lib/ingest'

export const maxDuration = 60

export const POST = handler(async (request: Request) => {
  const fromAutomation = hasIngestSecret(request)
  if (!fromAutomation && !(await hasSession())) return fail(401, 'אין הרשאה')
  const body = await readJson(request)
  if (!body) return fail(400, 'גוף הבקשה אינו JSON תקין')

  const result = await ingest(body, fromAutomation ? 'email' : 'form')
  if (typeof result === 'string') return fail(400, result)
  // הסוכן מופעל מיד, אבל הקולט מקבל תשובה בלי לחכות לו.
  if (!result.duplicate) after(() => runAgent('ingest').catch(console.error))
  return Response.json(result, { status: result.duplicate ? 200 : 202 })
})
