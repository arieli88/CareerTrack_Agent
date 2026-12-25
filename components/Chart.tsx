import type { CSSProperties, ReactNode } from 'react'
import type { Row } from '@/lib/stats'

const MAX_ROWS = 6
const MAX_NAMES = 6

type ChartProps = {
  title: ReactNode
  about: string
  rows: Row[]
  /** bars: דירוג קטגוריות. columns: התפלגות לאורך סולם. */
  form?: 'bars' | 'columns'
  headers: [string, string, string]
  action?: ReactNode
}

/** הכותרת אומרת את המסקנה, עמודה אחת מודגשת, והערכים כתובים על הגרף. כל הפרטים נמצאים גם בטבלה. */
export const Chart = ({ title, about, rows, form = 'bars', headers, action }: ChartProps) => {
  const max = Math.max(1, ...rows.map(({ value }) => value))
  const shown = rows.slice(0, MAX_ROWS)
  return (
    <figure className="chart paper">
      <figcaption>
        <h2>{title}</h2>
        <p className="muted">{about}{rows.length > shown.length && `. מוצגים ${shown.length} מתוך ${rows.length}, והשאר בטבלה`}</p>
      </figcaption>
      <ul className={form}>
        {shown.map(({ label, value, names, strong }) => (
          <li key={label} className={strong ? 'strong' : undefined} style={{ '--size': value / max } as CSSProperties}>
            <bdi className="bar-label">{label}</bdi>
            <span className="track"><span className="bar" /><span className="bar-value">{value}</span></span>
            {names.length > 0 && (
              <span className="tip" aria-hidden>
                <strong>{value}</strong> <bdi>{label}</bdi>
                {names.slice(0, MAX_NAMES).map((name) => <span key={name}>{name}</span>)}
                {names.length > MAX_NAMES && <span>ועוד {names.length - MAX_NAMES}</span>}
              </span>
            )}
          </li>
        ))}
      </ul>
      {action && <p className="chart-action">{action}</p>}
      <details>
        <summary>הנתונים בטבלה</summary>
        <table>
          <thead><tr>{headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr></thead>
          <tbody>
            {rows.map(({ label, value, names }) => (
              <tr key={label}><th scope="row"><bdi>{label}</bdi></th><td>{value}</td><td>{names.join(' · ') || 'אין'}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
