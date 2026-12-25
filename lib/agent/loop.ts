import { randomUUID } from 'node:crypto'
import { LIMITS } from '@/lib/config'
import * as store from '@/lib/firestore/store'
import { callModel, type Step } from '@/lib/gemini'
import { HttpError } from '@/lib/http'
import type { AgentStatus, Job, LogEntry } from '@/lib/types'
import { briefingPrompt, fence, itemPrompt, systemPrompt } from './prompt'
import { listSkills } from './skills'
import { canRetry, describeItem, toDeclaration, ToolError, TOOLS, validateArgs, type RunContext, type Tool } from './tools'

export type Trigger = 'ingest' | 'cron' | 'user'
export type RunMode = 'queue' | 'briefing'
export type RunResult =
  | { ran: false; reason: 'busy' | 'empty' }
  | { ran: true; runId: string; outcome: Outcome; message: string; remaining: number }

type Outcome = 'done' | 'suspicious' | 'stopped' | 'failed' | 'requeued'

/** מפסיק את הריצה. requeue = הפריט יחזור לתור, כי הכשל זמני. */
class RunAborted extends Error {
  constructor(readonly outcome: 'stopped' | 'failed', message: string, readonly requeue = false) {
    super(message)
  }
}

export const runAgent = async (trigger: Trigger, mode: RunMode = 'queue'): Promise<RunResult> => {
  const runId = randomUUID()
  const startedAt = Date.now()
  const acquired = await store.acquireRun(runId, mode === 'queue')
  if (acquired === 'busy' || acquired === 'empty') return { ran: false, reason: acquired }

  const { item } = acquired
  const ctx: RunContext = {
    runId, trigger, item, suspicious: false, openDrafts: new Set(),
    remainingMs: () => LIMITS.maxRunMs - (Date.now() - startedAt),
  }
  let outcome: Outcome = 'done'
  let message: string
  try {
    message = await loop(ctx, mode)
    if (ctx.suspicious) outcome = 'suspicious'
  } catch (error) {
    const aborted = error instanceof RunAborted ? error : null
    const canRequeue = Boolean(item && aborted?.requeue && item.data.attempts + 1 < LIMITS.maxItemAttempts)
    outcome = aborted?.outcome === 'stopped' ? 'stopped' : canRequeue ? 'requeued' : 'failed'
    message = aborted?.message ?? 'שגיאה פנימית. הפרטים ביומן השרת'
    if (!aborted) console.error('agent run failed', error)
    await store.addLog({
      runId, trigger, applicationId: item?.data.applicationId ?? null, initiative: !item,
      why: describeItem(item), tool: 'run', status: outcome === 'stopped' ? 'blocked' : 'failed', undo: null,
      result: canRequeue ? `${message}. הפריט חזר לתור` : message,
    })
  }

  const itemStatus = { done: 'processed', suspicious: 'suspicious', stopped: 'stopped', failed: 'failed', requeued: 'new' } as const
  const waiting = outcome === 'done' ? await store.countWaiting() : 0
  const status: AgentStatus = outcome === 'failed' ? 'failed' : waiting ? 'awaiting' : outcome === 'stopped' ? 'idle' : 'done'
  await store.releaseRun(runId, { status, message }, item && {
    path: item.path,
    update: { status: itemStatus[outcome], error: ['failed', 'stopped'].includes(outcome) ? message : null, applicationId: item.data.applicationId ?? null } satisfies Partial<Job>,
  })
  return { ran: true, runId, outcome, message, remaining: await store.queueLength() }
}

/** לולאת הסוכן: המודל בוחר כלי, הקוד מריץ ואוכף מגבלות, והתוצאה חוזרת למודל. */
const loop = async (ctx: RunContext, mode: RunMode): Promise<string> => {
  const skills = await listSkills()
  const history: Step[] = [{ type: 'user_input', content: await firstPrompt(ctx, mode) }]
  const system = systemPrompt(skills)

  for (let step = 1; step <= LIMITS.maxSteps; step++) {
    await beat(ctx, { status: 'planning', message: 'מחליט מה הצעד הבא', step })
    // בצעד האחרון נשארים רק כלי הסיום, כדי שכל ריצה תסתיים בהחלטה מתועדת.
    const isLast = step === LIMITS.maxSteps
    const available = isLast ? TOOLS.filter((tool) => ['propose_send', 'finish'].includes(tool.name)) : TOOLS
    const reply = await think(ctx, { system, input: history, tools: available.map(toDeclaration) })
    history.push(...reply)

    const calls = reply.filter((entry) => entry.type === 'function_call')
    if (!calls.length) {
      history.push({ type: 'user_input', content: 'פעל דרך הכלים. אם סיימת, קרא ל־finish.' })
      continue
    }
    let decision: string | null = null
    let failures = 0
    for (const call of calls) {
      const tool = available.find((candidate) => candidate.name === call.name)
      // המודל כתב את הסיכום לפני שראה את הכשל, ולכן אי אפשר לסמוך עליו.
      const premature = tool?.name === 'finish' && failures > 0 && !isLast
      const result = premature
        ? { ok: false, summary: '', output: { error: 'פעולה באותו צעד נכשלה. בדוק את התוצאות, ואז סיים מחדש' } }
        : await execute(ctx, tool, call, step)
      if (!result.ok) failures++
      history.push({
        type: 'function_result', name: call.name, call_id: call.id, is_error: !result.ok,
        // תוצאות כוללות טקסט ממודעות וממיילים, ולכן גם הן תחומות כמידע.
        result: [{ type: 'text', text: tool?.name === 'load_skill' ? JSON.stringify(result.output) : fence(result.output) }],
      })
      if (tool?.name === 'finish' && result.ok) decision = result.summary
    }
    if (decision) return decision
  }
  throw new RunAborted('failed', `לא הושגה החלטה בתוך ${LIMITS.maxSteps} צעדים`)
}

const firstPrompt = async (ctx: RunContext, mode: RunMode) => {
  if (mode === 'briefing' || !ctx.item) return briefingPrompt(await store.getProfile(), ctx.trigger === 'user')
  const { applicationId, attempts } = ctx.item.data
  const previous: LogEntry[] = attempts && applicationId ? await store.listApplicationLog(applicationId, 20) : []
  return itemPrompt(ctx.item, previous)
}

const beat = async (ctx: RunContext, patch: { status: AgentStatus; message: string; step: number }) => {
  if (ctx.remainingMs() < 3000) throw new RunAborted('failed', 'נגמר הזמן לריצה', true)
  if (!(await store.heartbeat(ctx.runId, patch))) throw new RunAborted('stopped', 'הריצה נעצרה')
}

const think = async (ctx: RunContext, request: { system: string; input: Step[]; tools: object[] }) => {
  try {
    return await callModel({ ...request, toolChoice: 'any', timeoutMs: ctx.remainingMs() - 2000 })
  } catch (error) {
    if (!(error instanceof HttpError)) throw error
    console.error('gemini failed', error.message)
    const temporary = error.status === 429 || error.status === 0 || error.status >= 500
    throw new RunAborted('failed', explainModelError(error), temporary)
  }
}

export const explainModelError = ({ status }: HttpError) => {
  if (status === 429) return 'מכסת הבקשות של Gemini נוצלה. נסו שוב בעוד כמה דקות'
  if (status === 400 || status === 401 || status === 403) return 'Gemini דחה את הבקשה. בדקו את GEMINI_API_KEY במסך ההגדרות'
  if (status === 404) return 'מודל Gemini לא נמצא. בדקו את GEMINI_MODEL'
  return 'Gemini לא ענה כרגע'
}

const execute = async (ctx: RunContext, tool: Tool | undefined, call: Step, step: number) => {
  const why = typeof call.arguments?.why === 'string' ? call.arguments.why.slice(0, 500) : ''
  const log = (entry: Pick<LogEntry, 'result' | 'status'> & Partial<LogEntry>) =>
    store.addLog({
      runId: ctx.runId, trigger: ctx.trigger, initiative: !ctx.item, why, tool: call.name ?? 'unknown',
      applicationId: ctx.item?.data.applicationId ?? null, undo: null, ...entry,
    })
  const reject = async (message: string, status: 'blocked' | 'failed') => {
    await log({ result: message, status })
    return { ok: false, summary: message, output: { error: message } }
  }

  if (!tool) return reject(`אין כלי בשם ${call.name}`, 'blocked')
  if (ctx.suspicious && !tool.safe) return reject('הפריט סומן כחשוד, ולכן הפעולה חסומה', 'blocked')
  await beat(ctx, { status: 'acting', message: tool.label, step })

  for (let attempt = 0; ; attempt++) {
    try {
      const result = await tool.run(validateArgs(tool, call.arguments), ctx)
      if (result.applicationId && ctx.item) ctx.item.data.applicationId ??= result.applicationId
      await log({
        result: result.summary, status: result.status ?? 'done', undo: result.undo ?? null,
        applicationId: result.applicationId ?? ctx.item?.data.applicationId ?? null,
      })
      return { ok: true, summary: result.summary, output: result.output }
    } catch (error) {
      if (error instanceof ToolError) return reject(error.message, 'blocked')
      if (canRetry(tool, error) && attempt < LIMITS.maxRetries && ctx.remainingMs() > 10_000) {
        await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt))
        continue
      }
      console.error(`tool ${tool.name} failed`, error)
      return reject(`${tool.label}: הפעולה נכשלה`, 'failed')
    }
  }
}
