import { daysSince } from './time'
import type { Application, Approval, Gap, WithId } from './types'

export type Row = { label: string; value: number; names: string[]; strong?: boolean }

export const PERIODS = { 14: '14 ימים', 30: '30 ימים', all: 'הכול' } as const
export type Period = keyof typeof PERIODS
export const toPeriod = (value: unknown): Period => (value === '14' ? 14 : value === '30' ? 30 : 'all')

const SCORE_BINS = ['0–0.9', '1–1.9', '2–2.9', '3–3.9', '4–5']
const nameOf = ({ company, role }: Application) => `${company}, ${role}`

/** כל המספרים בדאשבורד מחושבים מאותן מועמדויות, ולכן הם תמיד מסכימים זה עם זה. */
export const buildStats = (
  all: WithId<Application>[], allGaps: Gap[], approvals: Approval[], period: Period, now = new Date(),
) => {
  const applications = all.filter(({ createdAt }) => period === 'all' || daysSince(createdAt, now)! < period)
  const byId = new Map(applications.map((application) => [application.id, application]))

  // shortcut: ראיון שמועדו לא נשמר לא נספר אחרי מעבר לארכיון. לשדרג אם יישמר תאריך לכל שינוי שלב.
  const interviewed = applications.filter(({ stage, interviewAt }) => stage === 'interview' || interviewAt)
  const applied = applications.filter((application) => application.appliedAt || interviewed.includes(application))
  const funnel: Row[] = [
    { label: 'נמצאו', value: applications.length, names: applications.map(nameOf) },
    { label: 'הוגשו', value: applied.length, names: applied.map(nameOf) },
    { label: 'הגיעו לראיון', value: interviewed.length, names: interviewed.map(nameOf), strong: true },
  ]

  const waiting = applications
    .filter(({ stage, appliedAt }) => stage === 'active' && appliedAt)
    .map((application) => ({
      id: application.id, label: application.company, names: [application.role],
      value: daysSince(application.lastContactAt ?? application.appliedAt, now)!,
    }))
    .sort((a, b) => b.value - a.value)
    .map((row, index): Row & { id: string } => ({ ...row, strong: index === 0 }))

  const gaps = allGaps
    .map(({ skill, jobs }) => {
      const names = jobs.flatMap((id) => byId.get(id)?.company ?? [])
      return { label: skill, value: names.length, names }
    })
    .filter(({ value }) => value > 0)
    .sort((a, b) => b.value - a.value)
    .map((row, index): Row => ({ ...row, strong: index === 0 }))

  const scores = SCORE_BINS.map((label, bin): Row => {
    const names = applications.filter(({ score }) => Math.min(4, Math.floor(score)) === bin).map(nameOf)
    return { label, value: names.length, names, strong: bin === 4 }
  })

  const total = applications.length
  return {
    total, funnel, waiting, gaps, scores,
    open: applications.filter(({ stage }) => stage !== 'archive').length,
    average: total ? Math.round((applications.reduce((sum, { score }) => sum + score, 0) / total) * 10) / 10 : null,
    drafts: approvals.filter(({ status, applicationId }) => ['pending', 'failed'].includes(status) && byId.has(applicationId)).length,
    nextInterview: applications
      .filter(({ stage, interviewAt }) => stage === 'interview' && interviewAt && Date.parse(interviewAt) > now.getTime())
      .sort((a, b) => a.interviewAt!.localeCompare(b.interviewAt!))[0],
  }
}
