import { expect, it } from 'vitest'
import { buildStats, toPeriod } from '@/lib/stats'
import type { Application, WithId } from '@/lib/types'

const now = new Date('2027-01-10T10:00:00Z')
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString()
const application = (id: string, days: number, extra: Partial<Application>): WithId<Application> => ({
  id, company: id, role: 'QA', link: '', contactEmail: '', score: 3, matched: [], missing: [], rationale: '', stage: 'active',
  createdAt: ago(days), updatedAt: ago(days), appliedAt: null, lastContactAt: null, interviewAt: null, nextAction: '', nextActionAt: null, ...extra,
})
const applications = [
  application('old', 40, { appliedAt: ago(39), lastContactAt: ago(12), score: 5 }),
  application('new', 3, { appliedAt: ago(2), lastContactAt: ago(2), score: 3.5 }),
  // הגיע לראיון בלי שההגשה נשלחה מהאתר: המשפך לא יכול להציג יותר ראיונות מהגשות.
  application('interview', 5, { stage: 'interview', interviewAt: ago(-2), score: 4 }),
  application('low', 6, { stage: 'archive', score: 0.5 }),
]
const gaps = [{ skill: 'SQL', jobs: ['old', 'new', 'missing'], updatedAt: ago(1) }, { skill: 'React', jobs: ['old'], updatedAt: ago(1) }]
const values = (rows: { value: number }[]) => rows.map(({ value }) => value)

it('מחשב את כל הגרפים מאותן מועמדויות', () => {
  const stats = buildStats(applications, gaps, [], 'all', now)
  expect(values(stats.funnel)).toEqual([4, 3, 1])
  expect(stats.waiting.map(({ id, value }) => [id, value])).toEqual([['old', 12], ['new', 2]])
  expect(stats.gaps.map(({ label, value }) => [label, value])).toEqual([['SQL', 2], ['React', 1]])
  expect(values(stats.scores)).toEqual([1, 0, 0, 1, 2])
  expect(stats).toMatchObject({ open: 3, average: 3.3, nextInterview: { id: 'interview' } })
})

it('סינון תקופה חל על כל הנתונים, גם על הפערים', () => {
  const stats = buildStats(applications, gaps, [], toPeriod('14'), now)
  expect(values(stats.funnel)).toEqual([3, 2, 1])
  expect(stats.gaps.map(({ label, value }) => [label, value])).toEqual([['SQL', 1]])
  expect(toPeriod('abc')).toBe('all')
})

it('בלי נתונים אין ממוצע ואין שגיאה', () => {
  expect(buildStats([], gaps, [], 'all', now)).toMatchObject({ total: 0, average: null, gaps: [], waiting: [] })
})
