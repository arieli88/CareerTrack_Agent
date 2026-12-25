import type { Metadata } from 'next'
import Link from 'next/link'
import { Chart } from '@/components/Chart'
import { requireData } from '@/lib/auth'
import { listApplications, listApprovals, listGaps } from '@/lib/firestore/store'
import { buildStats, PERIODS, toPeriod } from '@/lib/stats'
import { formatDateTime } from '@/lib/time'

export const metadata: Metadata = { title: 'דאשבורד' }

type Props = { searchParams: Promise<{ days?: string }> }

export default async function DashboardPage({ searchParams }: Props) {
  await requireData()
  const [applications, gaps, approvals, { days }] = await Promise.all([
    listApplications(), listGaps(), listApprovals(), searchParams,
  ])
  const period = toPeriod(days)
  const stats = buildStats(applications, gaps, approvals, period)
  const [, applied, interviewed] = stats.funnel
  const [longest] = stats.waiting
  const [topGap] = stats.gaps
  const fitting = stats.scores[4]
  const scope = period === 'all' ? 'כל המשרות' : `משרות שנמצאו ב־${PERIODS[period]} האחרונים`

  return (
    <div className="dashboard">
      <div className="split">
        <div>
          <h1>דאשבורד</h1>
          <p>איפה החיפוש נתקע, ומה כדאי לעשות עכשיו?</p>
        </div>
        <nav className="periods" aria-label="תקופה">
          {([['all', PERIODS.all], ['30', PERIODS[30]], ['14', PERIODS[14]]] as const).map(([value, label]) => (
            <Link key={value} href={value === 'all' ? '/dashboard' : `?days=${value}`} scroll={false}
              aria-current={String(period) === value ? 'true' : undefined}>{label}</Link>
          ))}
        </nav>
      </div>

      {stats.total === 0 ? (
        <p className="empty">אין משרות בתקופה הזאת. <Link href="/new">הוספת משרה</Link></p>
      ) : (
        <>
          <dl className="figures">
            <div><dt>📂 מועמדויות פתוחות</dt><dd>{stats.open}</dd></div>
            <div><dt>✋ טיוטות שמחכות לך</dt><dd>{stats.drafts}</dd></div>
            <div><dt>🎯 התאמה ממוצעת</dt><dd>{stats.average} <small>מתוך 5</small></dd></div>
            <div>
              <dt>🎤 הראיון הבא</dt>
              <dd>{stats.nextInterview
                ? <><Link href={`/applications/${stats.nextInterview.id}`}>{stats.nextInterview.company}</Link> <small>{formatDateTime(stats.nextInterview.interviewAt!)}</small></>
                : <small>לא נקבע</small>}
              </dd>
            </div>
          </dl>

          <div className="charts">
            <Chart
              title={applied.value
                ? <><em>{interviewed.value} מתוך {applied.value}</em> הגשות הגיעו לראיון</>
                : 'עוד לא הוגשה מועמדות'}
              about={`מספר המשרות בכל שלב. ${scope}`}
              rows={stats.funnel} headers={['שלב', 'משרות', 'אילו']}
              action={stats.drafts > 0 && <Link href="/approvals">לעבור על הטיוטות שמחכות לאישור</Link>}
            />
            {longest ? (
              <Chart
                title={<><em>{longest.label}</em>: ההמתנה הארוכה ביותר, {longest.value} ימים</>}
                about="ימים מאז הקשר האחרון, במועמדויות פעילות שהוגשו"
                rows={stats.waiting} headers={['חברה', 'ימים', 'תפקיד']}
                action={<Link href={`/applications/${longest.id}`}>לפתוח את התיקייה של {longest.label}</Link>}
              />
            ) : <Empty title="אף חברה לא חייבת לך תשובה" text="הגשות שמחכות לתשובה יופיעו כאן." />}
            {topGap ? (
              <Chart
                title={<><em><bdi>{topGap.label}</bdi></em> חסר ב־{topGap.value} מתוך {stats.total} משרות</>}
                about={`כמה משרות ביקשו כישור שאין בקורות החיים. ${scope}`}
                rows={stats.gaps} headers={['כישור', 'משרות', 'חברות']}
                action={<>ללמוד <bdi>{topGap.label}</bdi> לפני שאר הכישורים יעזור ביותר משרות.</>}
              />
            ) : <Empty title="לא נמצאו פערי כישורים" text="כישורים שחסרים במשרות יופיעו כאן." />}
            <Chart
              form="columns"
              title={<><em>{fitting.value} מתוך {stats.total}</em> משרות קיבלו ציון 4 ומעלה</>}
              about={`מספר המשרות בכל טווח של ציון התאמה (0 עד 5). ${scope}`}
              rows={stats.scores} headers={['ציון', 'משרות', 'אילו']}
              action={<Link href="/settings">לדייק את ההעדפות כדי לקבל משרות מתאימות יותר</Link>}
            />
          </div>
          <p className="muted">מקור: התיקיות שהסוכן פתח באתר. את הציונים ואת הפערים קבע הסוכן, והם עלולים להיות שגויים.</p>
        </>
      )}
    </div>
  )
}

const Empty = ({ title, text }: { title: string; text: string }) => (
  <section className="chart paper"><h2>{title}</h2><p className="muted">{text}</p></section>
)
