import { explainModelError } from '@/lib/agent/loop'
import { fail, handler } from '@/lib/api'
import { hasSession } from '@/lib/auth'
import { missingEnv } from '@/lib/config'
import { getAgentState } from '@/lib/firestore/store'
import { callModel, searchWeb } from '@/lib/gemini'
import { checkCalendar, checkGmail } from '@/lib/google'
import { HttpError } from '@/lib/http'

export const maxDuration = 60

type Check = { name: string; ok: boolean; message: string }

const check = async (name: string, missing: string[], run: () => Promise<unknown>): Promise<Check> => {
  if (missing.length) return { name, ok: false, message: `חסר: ${missing.join(', ')}` }
  try {
    await run()
    return { name, ok: true, message: 'מחובר' }
  } catch (error) {
    console.error(`health: ${name}`, error)
    if (!(error instanceof HttpError)) {
      return { name, ok: false, message: error instanceof Error ? error.message.slice(0, 200) : 'שגיאה' }
    }
    if (error.service === 'Gemini') return { name, ok: false, message: explainModelError(error) }
    const expired = error.message.includes('invalid_grant')
    return { name, ok: false, message: expired ? 'ה־refresh token פג או בוטל. הריצו שוב npm run google-auth' : `השירות החזיר ${error.status || 'שגיאת רשת'}` }
  }
}

/** בדיקה חיה של כל חיבור, בלי לשלוח ובלי לשנות דבר. */
export const GET = handler(async () => {
  if (!(await hasSession())) return fail(401, 'אין הרשאה')
  const missing = missingEnv()
  const checks = await Promise.all([
    check('סיסמאות', missing.access, async () => {}),
    check('Firestore', missing.firestore, getAgentState),
    check('Gemini', missing.gemini, () => callModel({ input: [{ type: 'user_input', content: 'ענה: תקין' }], timeoutMs: 20_000 })),
    check('חיפוש באינטרנט (לא חובה)', missing.gemini, () => searchWeb('מה התאריך היום?', 25_000)),
    check('Gmail', missing.google, checkGmail),
    check('Google Calendar', missing.google, checkCalendar),
  ])
  return Response.json({ checks })
})
