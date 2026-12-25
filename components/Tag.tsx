import type { Approval, ItemStatus, LogStatus } from '@/lib/types'

type Tone = 'ok' | 'wait' | 'bad' | 'info'

const TAGS = {
  done: ['✅', 'בוצע', 'ok'],
  blocked: ['⛔', 'נחסם', 'wait'],
  suspicious: ['🛡️', 'חשוד', 'bad'],
  undone: ['↩️', 'בוטל', 'info'],
  new: ['📥', 'ממתין לסוכן', 'info'],
  open: ['✋', 'ממתין לך', 'wait'],
  processing: ['⚙️', 'בטיפול', 'info'],
  processed: ['✅', 'טופל', 'ok'],
  stopped: ['⏸', 'נעצר', 'wait'],
  draft: ['📝', 'טיוטה', 'info'],
  pending: ['✋', 'ממתין לאישור', 'wait'],
  sending: ['⚙️', 'מתבצע', 'info'],
  sent: ['✅', 'נשלח ואומת', 'ok'],
  rejected: ['✖️', 'נדחה', 'info'],
  failed: ['⚠️', 'נכשל', 'bad'],
} satisfies Record<LogStatus | ItemStatus | Approval['status'], [string, string, Tone]>

/** צבע, אייקון ותווית תמיד יחד, כדי שהמשמעות לא תהיה תלויה בצבע. */
export const Tag = ({ status }: { status: keyof typeof TAGS }) => {
  const [icon, label, tone] = TAGS[status]
  return <span className={`tag tag-${tone}`}><span aria-hidden>{icon}</span> {label}</span>
}
