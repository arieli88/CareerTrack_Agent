'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { after } from 'next/server'
import { runAgent } from '@/lib/agent/loop'
import { accessProblem, createSession, requireSession, safeEqual, SESSION_COOKIE } from '@/lib/auth'
import { config } from '@/lib/config'
import * as store from '@/lib/firestore/store'

export type FormState = { ok: boolean; message: string } | null

const value = (form: FormData, key: string) => String(form.get(key) ?? '').trim()

export const login = async (_previous: FormState, form: FormData): Promise<FormState> => {
  const problem = accessProblem()
  if (problem) return { ok: false, message: problem }
  // shortcut: השהיה קבועה במקום ספירת ניסיונות, מספיק לסיסמת הדגמה ארוכה. להחליף אם יהיו כמה משתמשים.
  await new Promise((resolve) => setTimeout(resolve, 600))
  if (!safeEqual(value(form, 'password'), config.demoPassword())) return { ok: false, message: 'הסיסמה לא נכונה' }
  const session = createSession()
  ;(await cookies()).set(SESSION_COOKIE, session.value, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: session.maxAge,
  })
  redirect('/')
}

export const logout = async () => {
  ;(await cookies()).delete(SESSION_COOKIE)
  redirect('/login')
}

const lines = (text: string) => text.split(/[\n,]/).map((line) => line.trim().slice(0, 100)).filter(Boolean).slice(0, 30)

export const savePreferences = async (_previous: FormState, form: FormData): Promise<FormState> => {
  await requireSession()
  await store.savePreferences({
    favoriteCompanies: lines(value(form, 'favoriteCompanies')),
    regions: lines(value(form, 'regions')),
    roles: lines(value(form, 'roles')),
    workMode: value(form, 'workMode').slice(0, 100),
    briefingDays: form.getAll('briefingDays').map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6),
  })
  revalidatePath('/settings')
  return { ok: true, message: 'ההעדפות נשמרו. הסוכן ישתמש בהן מהריצה הבאה' }
}

export const answerQuestion = async (_previous: FormState, form: FormData): Promise<FormState> => {
  await requireSession()
  const id = value(form, 'id')
  const answer = value(form, 'answer').slice(0, 3000)
  if (!answer || !/^[\w-]+$/.test(id)) return { ok: false, message: 'כתבו תשובה לפני השליחה' }
  if (!(await store.answerQuestion(id, answer))) return { ok: false, message: 'כבר ענית על השאלה הזאת' }
  after(() => runAgent('user').catch(console.error))
  revalidatePath('/')
  return { ok: true, message: 'התשובה נשלחה לסוכן' }
}
