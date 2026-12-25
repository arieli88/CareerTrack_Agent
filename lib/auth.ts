import { createHmac, createHash, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { config, isFirestoreReady } from '@/lib/config'

export const SESSION_COOKIE = 'session'
const SESSION_MS = 7 * 24 * 3_600_000
export const MIN_PASSWORD = 10

const digest = (text: string) => createHash('sha256').update(text).digest()
export const safeEqual = (a: string, b: string) => timingSafeEqual(digest(a), digest(b))

// המפתח תלוי בסיסמה, ולכן החלפת סיסמה מנתקת את כל מי שמחובר.
const sign = (expires: string) =>
  createHmac('sha256', `${config.cronSecret()}:${config.demoPassword()}`).update(expires).digest('hex')

export const accessProblem = () => {
  if (config.demoPassword().length < MIN_PASSWORD) return `DEMO_PASSWORD חסר בשרת, או קצר מ־${MIN_PASSWORD} תווים`
  if (!config.cronSecret()) return 'CRON_SECRET חסר בשרת'
  return null
}

export const createSession = () => {
  const expires = String(Date.now() + SESSION_MS)
  return { value: `${expires}.${sign(expires)}`, maxAge: SESSION_MS / 1000 }
}

export const isValidSession = (token: string | undefined) => {
  if (!token || accessProblem()) return false
  const [expires, signature = ''] = token.split('.')
  return Number(expires) > Date.now() && safeEqual(signature, sign(expires))
}

export const hasSession = async () => isValidSession((await cookies()).get(SESSION_COOKIE)?.value)

/** נבדק בכל עמוד ובכל פעולה, ולא רק ב־proxy. */
export const requireSession = async () => {
  if (!(await hasSession())) redirect('/login')
}

const matchesSecret = (given: string | null, secret: string) => Boolean(secret && given && safeEqual(given, secret))

export const hasIngestSecret = (request: Request) =>
  matchesSecret(request.headers.get('x-ingest-secret'), config.ingestSecret())

export const hasCronSecret = (request: Request) =>
  matchesSecret(request.headers.get('authorization'), config.cronSecret() && `Bearer ${config.cronSecret()}`)

/** לעמודים שקוראים נתונים: מפנה להגדרות כל עוד מסד הנתונים לא מחובר. */
export const requireData = async () => {
  await requireSession()
  if (!isFirestoreReady()) redirect('/settings')
}
