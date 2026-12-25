import { explainModelError } from '@/lib/agent/loop'
import { fail, handler, readJson } from '@/lib/api'
import { hasSession } from '@/lib/auth'
import { answerChat, type ChatMessage } from '@/lib/chat'
import { HttpError } from '@/lib/http'

export const maxDuration = 60

const isMessage = (value: any): value is ChatMessage =>
  (value?.role === 'user' || value?.role === 'assistant') && typeof value.text === 'string' && value.text.trim() !== ''

export const POST = handler(async (request: Request) => {
  if (!(await hasSession())) return fail(401, 'אין הרשאה')
  const body = await readJson(request)
  const messages = Array.isArray(body?.messages) ? body.messages.filter(isMessage).slice(-12) : []
  if (messages.at(-1)?.role !== 'user') return fail(400, 'חסרה שאלה')
  if (messages.some((message) => message.text.length > 4000)) return fail(400, 'ההודעה ארוכה מדי')
  try {
    return Response.json({ answer: await answerChat(messages) })
  } catch (error) {
    if (!(error instanceof HttpError)) throw error
    console.error('chat failed', error.message)
    return fail(502, explainModelError(error))
  }
})
