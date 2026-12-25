import type { Metadata } from 'next'
import { LogRow, undoneIds } from '@/components/LogRow'
import { requireData } from '@/lib/auth'
import { listLog } from '@/lib/firestore/store'
import { formatDateTime } from '@/lib/time'
import type { LogEntry, WithId } from '@/lib/types'

export const metadata: Metadata = { title: 'מה הסוכן עשה' }

const runTitle = (entry: LogEntry) => {
  if (!entry.runId) return entry.trigger === 'chat' ? 'בצ׳ט' : 'פעולה שלך'
  if (entry.initiative) return entry.trigger === 'cron' ? 'סקירת בוקר יזומה' : 'סקירה יזומה שהפעלת'
  return entry.trigger === 'ingest' ? 'טיפול בפריט שנכנס' : 'ריצה שהפעלת'
}

export default async function LogPage() {
  await requireData()
  const entries = await listLog(100)
  const undone = undoneIds(entries)
  const groups: WithId<LogEntry>[][] = []
  for (const entry of entries) {
    const last = groups.at(-1)
    if (entry.runId && last?.[0].runId === entry.runId) last.push(entry)
    else groups.push([entry])
  }
  return (
    <>
      <h1>מה הסוכן עשה</h1>
      <p className="lead">כל פעולה עם הסיבה שלה. מה שאפשר להחזיר לאחור מופיע עם כפתור ״בטל״.</p>
      {!groups.length && <p className="empty">עוד לא היו פעולות. הוסיפו משרה או לחצו ״הרץ תדריך בוקר״.</p>}
      <div className="timeline">
        {groups.map((group) => (
          <section key={group[0].id} className="run">
            <h2>{runTitle(group[0])} <time dateTime={group.at(-1)!.at}>{formatDateTime(group.at(-1)!.at)}</time></h2>
            <ul>
              {[...group].reverse().map((entry) => (
                <LogRow key={entry.id} entry={entry} undone={undone.has(entry.id)} showLink />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
