import { randomUUID } from 'node:crypto'
import { field } from '@/lib/api'
import { enqueueEmail, enqueueJob, hash } from '@/lib/firestore/store'
import { isEmail } from '@/lib/google'

type Body = Record<string, unknown>

export const isHttpUrl = (value: string) => {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

/** קליטה: מסלול קבוע, בלי מודל. מחזיר שגיאה בטקסט או את הפריט שנשמר. */
export const ingest = async (body: Body, source: 'email' | 'form') => {
  // המזהה של הודעת Gmail מונע קליטה כפולה כשהאוטומציה רצה שוב על אותו מייל.
  const externalId = field(body, 'externalId', 200)
  const id = externalId ? hash(source, externalId) : randomUUID()

  if (body.kind === 'job') {
    const job = {
      company: field(body, 'company', 200),
      role: field(body, 'role', 200),
      link: field(body, 'link', 2000),
      location: field(body, 'location', 200),
      description: field(body, 'description', 15_000),
      requirements: field(body, 'requirements', 8000),
      contactEmail: field(body, 'contactEmail', 254).toLowerCase(),
      source,
    }
    if (!job.company || !job.role) return 'חסרים שם חברה או תפקיד'
    if (!isHttpUrl(job.link)) return 'הקישור למשרה חייב להתחיל ב־http או https'
    if (!job.description && !job.requirements) return 'חסר תיאור או דרישות'
    if (job.contactEmail && !isEmail(job.contactEmail)) return 'כתובת איש הקשר לא תקינה'
    return enqueueJob(id, job)
  }

  if (body.kind === 'email') {
    const from = field(body, 'from', 400)
    const fromEmail = (from.match(/<([^<>]+)>\s*$/)?.[1] ?? from).trim().toLowerCase()
    const email = {
      from, fromEmail,
      subject: field(body, 'subject', 500) || '(ללא נושא)',
      body: field(body, 'body', 15_000),
      history: field(body, 'history', 15_000),
    }
    if (!isEmail(fromEmail)) return 'כתובת השולח לא תקינה'
    if (!email.body) return 'המייל ריק'
    return enqueueEmail(id, email)
  }
  return 'kind חייב להיות job או email'
}
