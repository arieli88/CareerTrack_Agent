import Link from 'next/link'
import { answerQuestion } from '@/app/actions'
import { ActionButton } from '@/components/ActionButton'
import { ActionForm } from '@/components/ActionForm'
import { Score } from '@/components/Score'
import { Tag } from '@/components/Tag'
import { requireData } from '@/lib/auth'
import { listApplications, listNotifications, listQueue, type QueueName } from '@/lib/firestore/store'
import { formatDateTime, localDay } from '@/lib/time'
import type { Application, Email, Job, Question, Stage, WithId } from '@/lib/types'

export const maxDuration = 60

const STAGES: [Stage, string, string, string][] = [
  ['review', '🔍', 'בבדיקה', 'משרות שהסוכן צריך לגביהן תשובה ממך'],
  ['active', '🟢', 'פעילות', 'מועמדויות עם מסמכים מותאמים'],
  ['interview', '🎤', 'ראיון', 'הזמנות לראיון יופיעו כאן עם חומר הכנה'],
  ['archive', '📦', 'ארכיון', 'משרות שנדחו או שהוחלט לוותר עליהן. הן נשמרות'],
]

const isWaiting = ({ status }: { status: string }) => ['new', 'processing', 'failed', 'stopped'].includes(status)

export default async function BoardPage() {
  await requireData()
  const [applications, jobs, emails, questions, notifications] = await Promise.all([
    listApplications(), listQueue<Job>('jobs_inbox'), listQueue<Email>('emails_inbox'),
    listQueue<Question>('questions'), listNotifications(5),
  ])
  const open = questions.filter((question) => question.status === 'open')
  const today = notifications.filter((notification) => notification.day === localDay())
  const pending = [
    ...jobs.filter(isWaiting).map((job) => ({ queue: 'jobs_inbox' as const, title: job.company, detail: job.role, link: job.link, item: job })),
    ...emails.filter(isWaiting).map((email) => ({ queue: 'emails_inbox' as const, title: 'מייל', detail: email.subject, link: '', item: email })),
    ...questions.filter(isWaiting).map((question) => ({ queue: 'questions' as const, title: 'התשובה שלך', detail: question.question, link: '', item: question })),
  ]
  const suspicious = jobs.filter((job) => job.status === 'suspicious')

  return (
    <>
      <div className="split">
        <h1>התיקיות שלי</h1>
        <Link href="/new" className="button">הוספת משרה</Link>
      </div>

      {(open.length > 0 || today.length > 0) && (
        <section className="updates" aria-label="עדכונים מהסוכן">
          {open.map((question) => (
            <article className="update" key={question.id}>
              <h2>✋ הסוכן שואל</h2>
              <p>{question.question}</p>
              <ActionForm action={answerQuestion} submit="שלח תשובה" busy="שולח…" className="form">
                <input type="hidden" name="id" value={question.id} />
                <label htmlFor={`answer-${question.id}`}>התשובה שלך</label>
                <input id={`answer-${question.id}`} name="answer" required maxLength={3000} />
              </ActionForm>
            </article>
          ))}
          {today.map((notification) => (
            <article className="update" key={notification.id}>
              <h2>{notification.subject}</h2>
              <p className="prewrap">{notification.message}</p>
              <p className="muted">
                {formatDateTime(notification.createdAt)}
                {notification.email === 'sent' ? ', נשלח גם במייל' : ', מוצג רק כאן'}
              </p>
            </article>
          ))}
        </section>
      )}

      <div className="board">
        <Folder tone="new" icon="📥" name="חדש" count={pending.length} hint="משרות ממיילים ומהטופס ייכנסו לכאן, והסוכן יטפל בהן">
          {pending.map(({ queue, title, detail, link, item }) => (
            <QueueCard key={item.id} {...{ queue, title, detail, link, item }} />
          ))}
        </Folder>
        {STAGES.map(([stage, icon, name, hint]) => {
          const cards = applications.filter((application) => application.stage === stage)
          const flagged = stage === 'archive' ? suspicious : []
          return (
            <Folder key={stage} tone={stage} icon={icon} name={name} count={cards.length + flagged.length} hint={hint}>
              {cards.map((application) => <ApplicationCard key={application.id} application={application} />)}
              {flagged.map((job) => (
                <li className="paper" key={job.id}>
                  <h3>{job.company}</h3>
                  <p>{job.role}</p>
                  <Tag status="suspicious" />
                  <p className="muted">במודעה היו הוראות לסוכן, ולכן הוא לא פעל לפיה.</p>
                </li>
              ))}
            </Folder>
          )
        })}
      </div>
    </>
  )
}

type FolderProps = { tone: string; icon: string; name: string; count: number; hint: string; children: React.ReactNode }

const Folder = ({ tone, icon, name, count, hint, children }: FolderProps) => (
  <section className={`folder folder-${tone}`} aria-label={`${name}, ${count}`}>
    <h2 className="tab"><span aria-hidden>{icon}</span> {name} <span className="tab-count">{count}</span></h2>
    {count ? <ul className="papers">{children}</ul> : <p className="hint">{hint}</p>}
  </section>
)

const ApplicationCard = ({ application }: { application: WithId<Application> }) => (
  <li className="paper card">
    <h3><Link href={`/applications/${application.id}`}>{application.company}</Link></h3>
    <p>{application.role}</p>
    <Score value={application.score} />
    {application.stage === 'interview' && application.interviewAt && <p><strong>{formatDateTime(application.interviewAt)}</strong></p>}
    {application.stage !== 'archive' && application.nextAction && <p className="muted">{application.nextAction}</p>}
  </li>
)

type QueueCardProps = { queue: QueueName; title: string; detail: string; link: string; item: WithId<Job | Email | Question> }

const QueueCard = ({ queue, title, detail, link, item }: QueueCardProps) => (
  <li className="paper">
    <h3>{title}</h3>
    <p>{detail}</p>
    <Tag status={item.status} />
    {item.error && <p className="muted">{item.error}</p>}
    {link && <p><a href={link} target="_blank" rel="noreferrer">🔗 קישור למשרה</a></p>}
    {(item.status === 'failed' || item.status === 'stopped') && (
      <ActionButton url="/api/agent/run" body={{ queue, retryId: item.id }} label="נסה שוב" busyLabel="הסוכן עובד…" describe={`נסה שוב: ${title}`} />
    )}
  </li>
)
