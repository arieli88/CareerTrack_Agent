import { config, isGoogleReady } from '@/lib/config'
import { fetchJson, HttpError } from '@/lib/http'
import { TIME_ZONE, type Interval } from '@/lib/time'

const GMAIL = 'https://gmail.googleapis.com/gmail/v1/users/me'
const CALENDAR = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'

let cached: { token: string; expiresAt: number } | null = null

const accessToken = async () => {
  if (!isGoogleReady()) throw new HttpError('Google', 401, 'Gmail ו־Calendar לא מחוברים')
  if (cached && cached.expiresAt > Date.now()) return cached.token
  const data = await fetchJson('Google OAuth', 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: config.googleClientId(),
      client_secret: config.googleClientSecret(),
      refresh_token: config.googleRefreshToken(),
      grant_type: 'refresh_token',
    }),
  })
  cached = { token: data.access_token, expiresAt: Date.now() + (data.expires_in - 60) * 1000 }
  return cached.token
}

const google = async (service: string, url: string, method = 'GET', body?: object) =>
  fetchJson(service, url, {
    method,
    headers: { authorization: `Bearer ${await accessToken()}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })

// ---------- Gmail ----------

export type Mail = { to: string; subject: string; body: string }

const EMAIL = /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/

export const isEmail = (value: string) => value.length <= 254 && EMAIL.test(value)

export const toRaw = ({ to, subject, body }: Mail) => {
  if (!isEmail(to)) throw new Error('כתובת נמען לא תקינה')
  const encode = (text: string) => Buffer.from(text, 'utf8').toString('base64')
  // כל מילה מקודדת מוגבלת ל־75 תווים (RFC 2047). חלוקה לפי תווים שומרת על UTF-8 שלם.
  const words = [...subject.replace(/[\r\n]+/g, ' ')].reduce<string[]>((parts, char) => {
    const last = parts.at(-1)
    if (last !== undefined && Buffer.byteLength(last + char) <= 42) parts[parts.length - 1] = last + char
    else parts.push(char)
    return parts
  }, [])
  const message = [
    `To: ${to}`,
    `Subject: ${words.map((word) => `=?UTF-8?B?${encode(word)}?=`).join('\r\n ')}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    encode(body).replace(/.{76}/g, '$&\r\n'),
  ].join('\r\n')
  return Buffer.from(message).toString('base64url')
}

export const createDraft = async (mail: Mail): Promise<string> =>
  (await google('Gmail', `${GMAIL}/drafts`, 'POST', { message: { raw: toRaw(mail) } })).id

export const updateDraft = (id: string, mail: Mail) =>
  google('Gmail', `${GMAIL}/drafts/${encodeURIComponent(id)}`, 'PUT', { message: { raw: toRaw(mail) } })

const assertSent = (message: { id?: string; labelIds?: string[] }) => {
  if (!message.id || !message.labelIds?.includes('SENT')) {
    throw new Error('Gmail לא אישר שההודעה נשלחה. בדקו בתיקיית "נשלח"')
  }
}

/** נקרא רק מתוך נתיב האישורים, אחרי לחיצה של המשתמש. לסוכן אין גישה לפונקציה הזאת. */
export const sendApprovedDraft = async (id: string) =>
  assertSent(await google('Gmail', `${GMAIL}/drafts/send`, 'POST', { id }))

/** שליחה למשתמש עצמו. הנמען קבוע ולא מתקבל כפרמטר. */
export const sendToUser = async (subject: string, body: string) =>
  assertSent(
    await google('Gmail', `${GMAIL}/messages/send`, 'POST', {
      raw: toRaw({ to: config.userEmail(), subject: `[CareerTrack] ${subject}`, body }),
    }),
  )

export const checkGmail = () => google('Gmail', `${GMAIL}/profile`)

// ---------- Calendar ----------

type CalendarEvent = {
  status?: string
  transparency?: string
  start?: { dateTime?: string; date?: string }
  end?: { dateTime?: string; date?: string }
}

/** freeBusy דורש הרשאה רחבה יותר מ־calendar.events, ולכן הזמינות מחושבת מרשימת האירועים. */
export const busyIntervals = async (from: Date, to: Date, dayToDate: (day: string) => Date): Promise<Interval[]> => {
  const events: CalendarEvent[] = []
  let pageToken = ''
  do {
    const query = new URLSearchParams({
      timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: 'true', maxResults: '250',
      ...(pageToken && { pageToken }),
    })
    const page = await google('Calendar', `${CALENDAR}?${query}`)
    events.push(...(page.items ?? []))
    pageToken = page.nextPageToken ?? ''
  } while (pageToken)
  const toMs = (point: CalendarEvent['start']) =>
    point?.dateTime ? Date.parse(point.dateTime) : point?.date ? dayToDate(point.date).getTime() : NaN
  return events
    .filter((event) => event.status !== 'cancelled' && event.transparency !== 'transparent')
    .map((event) => ({ start: toMs(event.start), end: toMs(event.end) }))
    .filter((interval) => interval.start < interval.end)
}

export const createEvent = async (event: {
  id: string
  title: string
  description: string
  start: string
  end: string
  reminderMinutes: number[]
}) => {
  try {
    await google('Calendar', CALENDAR, 'POST', {
      id: event.id,
      summary: event.title,
      description: event.description,
      start: { dateTime: event.start, timeZone: TIME_ZONE },
      end: { dateTime: event.end, timeZone: TIME_ZONE },
      reminders: {
        useDefault: false,
        overrides: event.reminderMinutes.map((minutes) => ({ method: 'popup', minutes })),
      },
    })
    return true
  } catch (error) {
    // המזהה נגזר מתוכן האירוע, ולכן 409 אומר שהוא כבר נוצר.
    if (error instanceof HttpError && error.status === 409) return false
    throw error
  }
}

export const deleteEvent = async (id: string) => {
  try {
    await google('Calendar', `${CALENDAR}/${encodeURIComponent(id)}`, 'DELETE')
  } catch (error) {
    if (!(error instanceof HttpError && [404, 410].includes(error.status))) throw error
  }
}

export const checkCalendar = () => google('Calendar', `${CALENDAR}?maxResults=1`)
