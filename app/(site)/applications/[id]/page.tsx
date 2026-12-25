import Link from 'next/link'
import { notFound } from 'next/navigation'
import { LogRow, undoneIds } from '@/components/LogRow'
import { Markdown } from '@/components/Markdown'
import { Score } from '@/components/Score'
import { requireData } from '@/lib/auth'
import { getApplication, listApplicationLog, listDocuments } from '@/lib/firestore/store'
import { STAGE_NAMES } from '@/lib/agent/tools'
import { formatDateTime } from '@/lib/time'
import type { DocType } from '@/lib/types'

const DOC_NAMES: Record<DocType, string> = {
  cv: '📄 קורות חיים', cover: '✉️ מכתב מקדים', prep: '🎯 הכנה לראיון', notes: '📝 הערות',
}

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ doc?: string }> }

export default async function ApplicationPage({ params, searchParams }: Props) {
  await requireData()
  const { id } = await params
  if (!/^[\w-]+$/.test(id)) notFound()
  const application = await getApplication(id)
  if (!application) notFound()
  const [documents, log, { doc }] = await Promise.all([listDocuments(id), listApplicationLog(id), searchParams])
  const newest = [...documents].filter((d) => !d.undone).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  const selected = documents.find((document) => document.id === doc) ?? newest
  const undone = undoneIds(log)

  return (
    <>
      <p><Link href="/">חזרה לתיקיות</Link></p>
      <h1>{application.role}, {application.company}</h1>
      <div className="row">
        <span className={`stage folder-${application.stage}`}>{STAGE_NAMES[application.stage]}</span>
        <Score value={application.score} />
        {application.link && <a href={application.link} target="_blank" rel="noreferrer">🔗 קישור למשרה</a>}
      </div>
      <div className="workspace">
        <section aria-label="מסמכים">
          {documents.length > 0 ? (
            <>
              <nav className="versions" aria-label="גרסאות המסמכים">
                {documents.map((document) => (
                  <Link key={document.id} href={`?doc=${document.id}`} scroll={false} aria-current={document.id === selected?.id ? 'true' : undefined}>
                    {DOC_NAMES[document.type]} v{document.version}{document.undone && ' (בוטל)'}
                  </Link>
                ))}
              </nav>
              {selected && (
                <article className="paper sheet">
                  <p className="muted">{selected.title}, {formatDateTime(selected.createdAt)}</p>
                  <Markdown text={selected.content} />
                </article>
              )}
            </>
          ) : (
            <p className="empty">אין מסמכים בתיקייה הזאת.</p>
          )}
        </section>
        <aside>
          <h2>🧠 למה הסוכן החליט כך</h2>
          <p className="prewrap">{application.rationale}</p>
          <h3>מתקיים</h3>
          <ul>{application.matched.map((item) => <li key={item}>{item}</li>)}</ul>
          <h3>חסר</h3>
          {application.missing.length ? <ul>{application.missing.map((item) => <li key={item}>{item}</li>)}</ul> : <p>לא נמצאו פערים</p>}
          <h3>הצעד הבא</h3>
          <p>{application.nextAction || 'אין'}{application.nextActionAt && ` (${application.nextActionAt})`}</p>
          {application.interviewAt && <><h3>מועד הראיון</h3><p>{formatDateTime(application.interviewAt)}</p></>}
          {application.appliedAt && <><h3>הוגש</h3><p>{formatDateTime(application.appliedAt)}</p></>}
        </aside>
      </div>
      <section className="narrow">
        <h2>היסטוריה</h2>
        <ul className="plain">
          {log.map((entry) => <LogRow key={entry.id} entry={entry} undone={undone.has(entry.id)} showLink={false} />)}
        </ul>
      </section>
    </>
  )
}
