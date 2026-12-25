import type { Metadata } from 'next'
import Link from 'next/link'
import { ApprovalCard } from '@/components/ApprovalCard'
import { Tag } from '@/components/Tag'
import { requireData } from '@/lib/auth'
import { isGoogleReady } from '@/lib/config'
import { listApplications, listApprovals } from '@/lib/firestore/store'
import { formatDateTime } from '@/lib/time'

export const metadata: Metadata = { title: 'אישורים' }

export default async function ApprovalsPage() {
  await requireData()
  const [approvals, applications] = await Promise.all([listApprovals(), listApplications()])
  const titles = new Map(applications.map(({ id, role, company }) => [id, `${role}, ${company}`]))
  const title = (id: string) => titles.get(id) ?? 'מועמדות'
  const waiting = approvals.filter(({ status }) => ['pending', 'failed', 'sending'].includes(status))
  const decided = approvals.filter(({ status }) => ['sent', 'rejected'].includes(status))
  return (
    <div className="narrow">
      <h1>אישורים</h1>
      <p className="lead">מיילים שהסוכן כתב למעסיקים. שום מייל לא יוצא לפני שלחצת ״אשר ושלח״.</p>
      {!isGoogleReady() && <p className="notice">⚠️ Gmail לא מחובר, ולכן אי אפשר לשלוח. <Link href="/settings">למסך ההגדרות</Link></p>}
      {!waiting.length && <p className="empty">אין טיוטות שמחכות לך.</p>}
      {waiting.map((approval) => <ApprovalCard key={approval.id} approval={approval} title={title(approval.applicationId)} />)}
      {decided.length > 0 && (
        <section>
          <h2>החלטות קודמות</h2>
          <ul className="plain">
            {decided.map((approval) => (
              <li key={approval.id} className="split">
                <span>{title(approval.applicationId)}: {approval.subject}
                  {approval.decidedAt && <span className="muted"> {formatDateTime(approval.decidedAt)}</span>}
                </span>
                <Tag status={approval.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
