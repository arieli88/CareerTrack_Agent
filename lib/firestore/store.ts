import { createHash } from 'node:crypto'
import { FieldValue, type DocumentSnapshot, type Query } from 'firebase-admin/firestore'
import { LIMITS } from '@/lib/config'
import { localDay } from '@/lib/time'
import type {
  AgentState, AppDocument, Application, Approval, Email, Gap, Job, LogEntry, Notification, Profile, Question, WithId,
} from '@/lib/types'
import { db } from './db'

const PROFILE = 'profile/daniel'
const STATE = 'agent_state/current'
export const QUEUES = ['questions', 'emails_inbox', 'jobs_inbox'] as const
export type QueueName = (typeof QUEUES)[number]

export const hash = (...parts: string[]) =>
  createHash('sha256').update(parts.join('\n')).digest('hex').slice(0, 24)

export const normalize = (text: string) =>
  text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim()

const now = () => new Date().toISOString()

const list = async <T>(query: Query) =>
  (await query.get()).docs.map((doc) => ({ id: doc.id, ...doc.data() }) as WithId<T>)

const withId = <T>(snap: DocumentSnapshot) =>
  snap.exists ? ({ id: snap.id, ...snap.data() } as WithId<T>) : null

const isAlreadyExists = (error: unknown) => (error as { code?: number }).code === 6

// ---------- קריאה ----------

const EMPTY_PROFILE: Profile = {
  name: 'דניאל',
  headline: '',
  cv: '',
  preferences: { favoriteCompanies: [], regions: [], roles: [], workMode: '', briefingDays: [0, 1, 2, 3, 4] },
}

export const getProfile = async (): Promise<Profile> => {
  const saved = (await db().doc(PROFILE).get()).data() as Partial<Profile> | undefined
  return {
    ...EMPTY_PROFILE,
    ...saved,
    preferences: { ...EMPTY_PROFILE.preferences, ...saved?.preferences },
  }
}

export const savePreferences = (preferences: Profile['preferences']) =>
  db().doc(PROFILE).set({ preferences }, { merge: true })

export const listApplications = () =>
  list<Application>(db().collection('applications').orderBy('updatedAt', 'desc').limit(200))

export const getApplication = async (id: string) =>
  withId<Application>(await db().collection('applications').doc(id).get())

export const listDocuments = async (applicationId: string) =>
  (await list<AppDocument>(db().collection(`applications/${applicationId}/documents`)))
    .sort((a, b) => a.type.localeCompare(b.type) || b.version - a.version)

export const listQueue = async <T>(queue: QueueName) =>
  list<T>(db().collection(queue).orderBy('createdAt', 'desc').limit(100))

export const listLog = (limit = 60) =>
  list<LogEntry>(db().collection('action_log').orderBy('at', 'desc').limit(limit))

/** מיון בזיכרון, כדי שלא יידרש אינדקס מורכב ב־Firestore. */
export const listApplicationLog = async (applicationId: string, limit = 40) =>
  (await list<LogEntry>(db().collection('action_log').where('applicationId', '==', applicationId)))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit)

export const listApprovals = () =>
  list<Approval>(db().collection('pending_approvals').orderBy('createdAt', 'desc').limit(50))

export const listNotifications = (limit = 10) =>
  list<Notification>(db().collection('notifications').orderBy('createdAt', 'desc').limit(limit))

export const listGaps = async () =>
  (await list<Gap>(db().collection('skill_gaps'))).sort((a, b) => b.jobs.length - a.jobs.length)

/** כמה דברים מחכים למשתמש: אישורים ושאלות פתוחות. */
export const countWaiting = async () => {
  const [approvals, questions] = await Promise.all([
    db().collection('pending_approvals').where('status', 'in', ['pending', 'failed']).count().get(),
    db().collection('questions').where('status', '==', 'open').count().get(),
  ])
  return approvals.data().count + questions.data().count
}

// ---------- יומן (רק הוספה) ----------

export const addLog = async (entry: Omit<LogEntry, 'at' | 'reversible'>, id?: string) => {
  const collection = db().collection('action_log')
  const ref = id ? collection.doc(id) : collection.doc()
  await ref.create({ ...entry, at: now(), reversible: Boolean(entry.undo) })
  return ref.id
}

// ---------- קליטה ----------

type NewItem<T> = Omit<T, 'status' | 'attempts' | 'createdAt'>

const enqueue = async (queue: QueueName, id: string, data: object) => {
  try {
    await db().collection(queue).doc(id).create({ ...data, status: 'new', attempts: 0, createdAt: now() })
    return { id, duplicate: false }
  } catch (error) {
    if (isAlreadyExists(error)) return { id, duplicate: true }
    throw error
  }
}

export const enqueueJob = (id: string, job: NewItem<Job>) => enqueue('jobs_inbox', id, job)
export const enqueueEmail = (id: string, email: NewItem<Email>) => enqueue('emails_inbox', id, email)

export const askQuestion = async (question: string, applicationId: string | null) => {
  const ref = db().collection('questions').doc()
  const data: Question = { question, applicationId, answer: null, status: 'open', attempts: 0, createdAt: now() }
  await ref.create(data)
  return ref.id
}

/** תשובת המשתמש מכניסה את השאלה לתור של הסוכן. */
export const answerQuestion = (id: string, answer: string) =>
  db().runTransaction(async (tx) => {
    const ref = db().collection('questions').doc(id)
    if ((await tx.get(ref)).get('status') !== 'open') return false
    tx.update(ref, { answer, status: 'new' })
    return true
  })

// ---------- מצב הסוכן, נעילה ותור ----------

const IDLE: AgentState = {
  status: 'idle', message: 'ממתין לפריט חדש', runId: null, step: 0,
  itemPath: null, leaseUntil: 0, stopRequested: false, updatedAt: '',
}

export const getAgentState = async (): Promise<AgentState> => ({
  ...IDLE,
  ...((await db().doc(STATE).get()).data() as Partial<AgentState> | undefined),
})

export const isRunning = (state: AgentState) => state.leaseUntil > Date.now()

/** מעדכן מצב רק אם הריצה עדיין מחזיקה בנעילה. מחזיר false אם צריך לעצור. */
export const heartbeat = (runId: string, patch: Partial<AgentState>) =>
  db().runTransaction(async (tx) => {
    const ref = db().doc(STATE)
    const state = (await tx.get(ref)).data() as AgentState | undefined
    if (state?.runId !== runId || state.stopRequested) return false
    tx.update(ref, { ...patch, updatedAt: now() })
    return true
  })

export const requestStop = () =>
  db().runTransaction(async (tx) => {
    const ref = db().doc(STATE)
    const state = (await tx.get(ref)).data() as AgentState | undefined
    if (!state || !isRunning(state)) return false
    tx.update(ref, { stopRequested: true, message: 'עוצר אחרי הצעד הנוכחי', updatedAt: now() })
    return true
  })

export type QueueItemRef = { path: string; queue: QueueName; id: string; data: Job | Email | Question }

/** תופס את הנעילה, ואם מדובר בטיפול בתור גם את הפריט הישן ביותר. */
export const acquireRun = (runId: string, needsItem: boolean) =>
  db().runTransaction(async (tx): Promise<'busy' | 'empty' | { item: QueueItemRef | null }> => {
    const stateRef = db().doc(STATE)
    const state = (await tx.get(stateRef)).data() as AgentState | undefined
    if (state && isRunning(state)) return 'busy'

    // ריצה שנקטעה באמצע השאירה פריט "בטיפול". מחזירים אותו לתור.
    const staleRef = state?.itemPath ? db().doc(state.itemPath) : null
    const stale = staleRef ? await tx.get(staleRef) : null
    const isStale = stale?.get('status') === 'processing'

    const candidates: QueueItemRef[] = []
    if (needsItem) {
      for (const queue of QUEUES) {
        const snap = await tx.get(db().collection(queue).where('status', '==', 'new').limit(50))
        for (const doc of snap.docs) {
          candidates.push({ path: doc.ref.path, queue, id: doc.id, data: doc.data() as Job | Email | Question })
        }
      }
    }
    candidates.sort((a, b) => a.data.createdAt.localeCompare(b.data.createdAt))

    if (isStale && staleRef) {
      const exhausted = stale!.get('attempts') >= LIMITS.maxItemAttempts
      tx.update(staleRef, exhausted ? { status: 'failed', error: 'הטיפול נקטע שוב ושוב' } : { status: 'new' })
    }
    const item = candidates[0] ?? null
    if (needsItem && !item) {
      if (isStale) tx.update(stateRef, { itemPath: null })
      return 'empty'
    }
    if (item) tx.update(db().doc(item.path), { status: 'processing', attempts: FieldValue.increment(1), error: null })
    const next: AgentState = {
      status: 'planning', message: 'קורא את המצב ומתכנן', runId, step: 0,
      itemPath: item?.path ?? null, leaseUntil: Date.now() + LIMITS.leaseMs, stopRequested: false, updatedAt: now(),
    }
    tx.set(stateRef, next)
    return { item }
  })

export const releaseRun = async (
  runId: string,
  patch: Pick<AgentState, 'status' | 'message'>,
  item: { path: string; update: Partial<Job> } | null,
) =>
  db().runTransaction(async (tx) => {
    const ref = db().doc(STATE)
    // אם הנעילה כבר עברה לריצה אחרת, הפריט שייך לה.
    if ((await tx.get(ref)).get('runId') !== runId) return
    tx.update(ref, { ...patch, leaseUntil: 0, itemPath: null, stopRequested: false, updatedAt: now() })
    if (item) tx.update(db().doc(item.path), item.update)
  })

export const queueLength = async () => {
  const counts = await Promise.all(
    QUEUES.map((queue) => db().collection(queue).where('status', '==', 'new').count().get()),
  )
  return counts.reduce((sum, snap) => sum + snap.data().count, 0)
}

export const retryItem = (queue: QueueName, id: string) =>
  db().runTransaction(async (tx) => {
    const ref = db().collection(queue).doc(id)
    if (!['failed', 'stopped'].includes((await tx.get(ref)).get('status'))) return false
    tx.update(ref, { status: 'new', attempts: 0, error: null })
    return true
  })

// ---------- מועמדויות ----------

/** מועמדות אחת לכל חברה ותפקיד. חוזרת קיימת במקום ליצור כפולה. */
export const createApplication = async (
  data: Omit<Application, 'createdAt' | 'updatedAt' | 'appliedAt' | 'lastContactAt' | 'interviewAt' | 'nextActionAt'>,
  itemPath: string,
  openNewAfterArchive: boolean,
) => {
  const base = hash(normalize(data.company), normalize(data.role))
  const collection = db().collection('applications')
  return db().runTransaction(async (tx) => {
    const byLink = data.link ? await tx.get(collection.where('link', '==', data.link).limit(5)) : null
    const byName = await tx.get(collection.doc(base))
    const found = [...(byLink?.docs ?? []), ...(byName.exists ? [byName] : [])]
    const live = found.find((doc) => doc.get('stage') !== 'archive')
    const existing = live ?? found[0]
    if (existing && (live || !openNewAfterArchive)) {
      tx.update(db().doc(itemPath), { applicationId: existing.id })
      return { created: false, application: withId<Application>(existing)! }
    }
    const ref = collection.doc(existing ? hash(base, itemPath) : base)
    const application: Application = {
      ...data, createdAt: now(), updatedAt: now(),
      appliedAt: null, lastContactAt: null, interviewAt: null, nextActionAt: null,
    }
    tx.create(ref, application)
    tx.update(db().doc(itemPath), { applicationId: ref.id })
    return { created: true, application: { id: ref.id, ...application } }
  })
}

type StagePatch = Pick<Application, 'stage'> & Partial<Pick<Application, 'nextAction' | 'nextActionAt' | 'interviewAt'>>

export const setStage = (id: string, patch: StagePatch) =>
  db().runTransaction(async (tx) => {
    const ref = db().collection('applications').doc(id)
    const current = withId<Application>(await tx.get(ref))
    if (!current) return null
    tx.update(ref, { ...patch, updatedAt: now() })
    const { stage, nextAction, nextActionAt, interviewAt } = current
    return { stage, nextAction, nextActionAt, interviewAt }
  })

/** שומר תמיד גרסה חדשה. create() מבטיח ששום גרסה לא נדרסת. */
export const saveDocument = (applicationId: string, doc: Pick<AppDocument, 'type' | 'title' | 'content'>) =>
  db().runTransaction(async (tx) => {
    const application = db().collection('applications').doc(applicationId)
    if (!(await tx.get(application)).exists) return null
    const documents = application.collection('documents')
    const versions = (await tx.get(documents.where('type', '==', doc.type))).docs.map((d) => d.get('version') as number)
    const version = Math.max(0, ...versions) + 1
    const id = `${doc.type}_v${version}`
    tx.create(documents.doc(id), { ...doc, version, createdAt: now() } satisfies AppDocument)
    tx.update(application, { updatedAt: now() })
    return { id, version }
  })

export const addGap = (skill: string, applicationId: string) =>
  db().runTransaction(async (tx) => {
    const ref = db().collection('skill_gaps').doc(hash(normalize(skill)))
    const saved = (await tx.get(ref)).data() as Gap | undefined
    const jobs = [...new Set([...(saved?.jobs ?? []), applicationId])]
    tx.set(ref, { skill: saved?.skill ?? skill, jobs, updatedAt: now() } satisfies Gap)
    return jobs.length
  })

// ---------- הודעות ----------

/** רושם הודעה לפני שליחתה, כדי שמכסת היום והכפילויות ייאכפו גם אם השליחה נקטעת. */
export const reserveNotification = (data: Pick<Notification, 'subject' | 'message' | 'why'>, bypassLimit = false) =>
  db().runTransaction(async (tx) => {
    const day = localDay()
    const collection = db().collection('notifications')
    const today = (await tx.get(collection.where('day', '==', day))).docs.map((doc) => doc.data() as Notification)
    if (today.some((sent) => normalize(sent.subject) === normalize(data.subject))) return 'duplicate' as const
    if (!bypassLimit && today.length >= LIMITS.maxNotificationsPerDay) return 'limit' as const
    const ref = collection.doc()
    tx.create(ref, { ...data, day, createdAt: now(), email: 'sending' } satisfies Notification)
    return { id: ref.id }
  })

export const setNotificationEmail = (id: string, email: Notification['email']) =>
  db().collection('notifications').doc(id).update({ email })

// ---------- אישורים ----------

export const createApproval = async (data: Pick<Approval, 'applicationId' | 'to' | 'subject' | 'body' | 'why'>) => {
  const ref = db().collection('pending_approvals').doc()
  await ref.create({
    ...data, status: 'draft', gmailDraftId: null, createdAt: now(), decidedAt: null, sentAt: null, error: null,
  } satisfies Approval)
  return ref.id
}

export const updateApproval = (id: string, patch: Partial<Approval>) =>
  db().collection('pending_approvals').doc(id).update(patch)

export const proposeApproval = (id: string) =>
  db().runTransaction(async (tx) => {
    const ref = db().collection('pending_approvals').doc(id)
    if ((await tx.get(ref)).get('status') !== 'draft') return false
    tx.update(ref, { status: 'pending' })
    return true
  })

const SENDING_TIMEOUT_MS = 120_000

/** נועל אישור להחלטה, כדי שלחיצה כפולה לא תשלח פעמיים. */
export const claimApproval = (id: string, decision: 'sending' | 'rejected', edits: { subject?: string; body?: string }) =>
  db().runTransaction(async (tx) => {
    const ref = db().collection('pending_approvals').doc(id)
    const approval = withId<Approval>(await tx.get(ref))
    if (!approval) return null
    const stuck = approval.status === 'sending' && Date.now() - Date.parse(approval.decidedAt!) > SENDING_TIMEOUT_MS
    if (!['pending', 'failed'].includes(approval.status) && !stuck) return null
    const patch = { ...(decision === 'sending' ? edits : {}), status: decision, decidedAt: now(), error: null }
    tx.update(ref, patch)
    return { ...approval, ...patch }
  })

export const markContacted = (applicationId: string) =>
  db().runTransaction(async (tx) => {
    const ref = db().collection('applications').doc(applicationId)
    const snap = await tx.get(ref)
    if (!snap.exists) return
    tx.update(ref, { appliedAt: snap.get('appliedAt') ?? now(), lastContactAt: now(), updatedAt: now() })
  })
