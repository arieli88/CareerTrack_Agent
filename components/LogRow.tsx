import Link from 'next/link'
import { TOOLS } from '@/lib/agent/tools'
import { formatDateTime } from '@/lib/time'
import type { LogEntry, WithId } from '@/lib/types'
import { ActionButton } from './ActionButton'
import { Tag } from './Tag'

const OTHER: Record<string, string> = {
  send_approved: 'שליחת מייל שאושר', reject_draft: 'דחיית טיוטה', undo: 'ביטול פעולה', chat: 'שיחה עם עמית', run: 'ריצת הסוכן',
}

const labelOf = (tool: string) => TOOLS.find(({ name }) => name === tool)?.label ?? OTHER[tool] ?? tool

export const LogRow = ({ entry, undone, showLink }: { entry: WithId<LogEntry>; undone: boolean; showLink: boolean }) => (
  <li className="log-row">
    <div className="split">
      <h3>{labelOf(entry.tool)}</h3>
      <Tag status={undone ? 'undone' : entry.status} />
    </div>
    <p>{entry.result}</p>
    {entry.why && <p><strong>למה:</strong> {entry.why}</p>}
    <div className="row">
      {showLink && entry.applicationId && <Link href={`/applications/${entry.applicationId}`}>לתיקייה</Link>}
      {entry.reversible && !undone && (
        <ActionButton url={`/api/undo/${entry.id}`} label="בטל" busyLabel="מבטל…" describe={`בטל: ${entry.result}`} />
      )}
      <details>
        <summary>פרטים טכניים</summary>
        <p dir="ltr" className="muted">{entry.tool}, {entry.at}{entry.runId && `, run ${entry.runId.slice(0, 8)}`}</p>
        <p className="muted">{formatDateTime(entry.at)}</p>
      </details>
    </div>
  </li>
)

export const undoneIds = (entries: LogEntry[]) => new Set(entries.map((entry) => entry.undoOf).filter(Boolean))
