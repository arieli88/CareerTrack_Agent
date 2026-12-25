export const TIME_ZONE = 'Asia/Jerusalem'
const HOUR = 3_600_000

/** תאריך מקומי בישראל בפורמט YYYY-MM-DD. */
export const localDay = (date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(date)

const offsetMs = (date: Date) => {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, timeZoneName: 'longOffset' })
    .formatToParts(date)
    .find((part) => part.type === 'timeZoneName')!.value
  const [, sign, hours, minutes] = name.match(/GMT([+-])(\d\d):(\d\d)/) ?? [, '+', '0', '0']
  return (sign === '-' ? -1 : 1) * (Number(hours) * 60 + Number(minutes)) * 60_000
}

/** שעה מקומית בישראל → זמן מוחלט, כולל שעון קיץ. */
export const fromLocal = (day: string, hour: number) => {
  const guess = new Date(Date.parse(`${day}T00:00:00Z`) + hour * HOUR)
  return new Date(guess.getTime() - offsetMs(new Date(guess.getTime() - offsetMs(guess))))
}

export const addDays = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 24 * HOUR).toISOString().slice(0, 10)

export const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay()

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('he-IL', {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))

export const daysSince = (iso: string | null | undefined, now = new Date()) =>
  iso ? Math.floor((now.getTime() - Date.parse(iso)) / (24 * HOUR)) : null

export type Interval = { start: number; end: number }

const WORK_START = 9
const WORK_END = 18
const MAX_SLOTS_PER_DAY = 3
const MAX_SLOTS = 9

/** מועדים פנויים בשעות עבודה, ימים א׳–ה׳, החל ממחר. */
export const freeSlots = (
  busy: Interval[],
  fromDay: string,
  toDay: string,
  durationMinutes: number,
  now = new Date(),
) => {
  const slots: { start: string; end: string; label: string }[] = []
  const tomorrow = addDays(localDay(now), 1)
  const duration = durationMinutes * 60_000
  for (let day = fromDay < tomorrow ? tomorrow : fromDay; day <= toDay && slots.length < MAX_SLOTS; day = addDays(day, 1)) {
    if (weekday(day) > 4) continue
    const dayEnd = fromLocal(day, WORK_END).getTime()
    let found = 0
    for (let hour = WORK_START; hour < WORK_END && found < MAX_SLOTS_PER_DAY && slots.length < MAX_SLOTS; hour++) {
      const start = fromLocal(day, hour).getTime()
      const end = start + duration
      if (end > dayEnd || overlaps(busy, { start, end })) continue
      const iso = new Date(start).toISOString()
      slots.push({ start: iso, end: new Date(end).toISOString(), label: formatDateTime(iso) })
      found++
    }
  }
  return slots
}

export const overlaps = (busy: Interval[], slot: Interval) =>
  busy.some((event) => event.start < slot.end && slot.start < event.end)
