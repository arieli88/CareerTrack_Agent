import { fail, handler } from '@/lib/api'
import { hasSession } from '@/lib/auth'
import { requestStop } from '@/lib/firestore/store'

export const POST = handler(async () => {
  if (!(await hasSession())) return fail(401, 'אין הרשאה')
  return (await requestStop()) ? Response.json({ message: 'הסוכן ייעצר אחרי הצעד הנוכחי' }) : fail(409, 'הסוכן לא רץ כרגע')
})
