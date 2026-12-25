import { fail, handler } from '@/lib/api'
import { hasSession } from '@/lib/auth'
import { getAgentState, isRunning } from '@/lib/firestore/store'

export const GET = handler(async () => {
  if (!(await hasSession())) return fail(401, 'אין הרשאה')
  const state = await getAgentState()
  const { status, message, step, updatedAt } = state
  const running = isRunning(state)
  // נעילה שפגה באמצע ריצה: הפונקציה נקטעה, ואסור להציג "פועל".
  const interrupted = !running && (status === 'planning' || status === 'acting')
  return Response.json(
    interrupted
      ? { status: 'failed', message: 'הריצה האחרונה נקטעה. הפריט יטופל בריצה הבאה', step, updatedAt, running }
      : { status, message, step, updatedAt, running },
  )
})
