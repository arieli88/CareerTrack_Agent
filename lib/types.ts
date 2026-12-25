export type Stage = 'review' | 'active' | 'interview' | 'archive'
export type ItemStatus = 'open' | 'new' | 'processing' | 'processed' | 'suspicious' | 'failed' | 'stopped'
export type DocType = 'cv' | 'cover' | 'prep' | 'notes'

type QueueItem = {
  status: ItemStatus
  attempts: number
  createdAt: string
  applicationId?: string | null
  error?: string | null
}

export type Job = QueueItem & {
  company: string
  role: string
  link: string
  location: string
  description: string
  requirements: string
  contactEmail: string
  source: 'email' | 'form'
}

export type Email = QueueItem & {
  from: string
  fromEmail: string
  subject: string
  body: string
  history: string
}

export type Question = QueueItem & { question: string; answer: string | null }

export type Application = {
  company: string
  role: string
  link: string
  contactEmail: string
  score: number
  matched: string[]
  missing: string[]
  rationale: string
  stage: Stage
  createdAt: string
  updatedAt: string
  appliedAt: string | null
  lastContactAt: string | null
  interviewAt: string | null
  nextAction: string
  nextActionAt: string | null
}

export type AppDocument = {
  type: DocType
  version: number
  title: string
  content: string
  createdAt: string
  undone?: boolean
}

export type Undo =
  | { type: 'stage'; applicationId: string; setTo: Stage; previous: Partial<Application> }
  | { type: 'create'; applicationId: string }
  | { type: 'document'; applicationId: string; documentId: string }
  | { type: 'event'; eventId: string }

export type LogStatus = 'done' | 'failed' | 'blocked' | 'suspicious' | 'undone'

export type LogEntry = {
  at: string
  runId: string | null
  trigger: string
  applicationId: string | null
  initiative: boolean
  why: string
  tool: string
  result: string
  status: LogStatus
  reversible: boolean
  undo: Undo | null
  undoOf?: string
}

export type Approval = {
  status: 'draft' | 'pending' | 'sending' | 'sent' | 'rejected' | 'failed'
  applicationId: string
  to: string
  subject: string
  body: string
  gmailDraftId: string | null
  why: string
  createdAt: string
  decidedAt: string | null
  sentAt: string | null
  error: string | null
}

export type Notification = {
  subject: string
  message: string
  why: string
  day: string
  createdAt: string
  email: 'sending' | 'sent' | 'not_connected' | 'failed'
}

export type Gap = { skill: string; jobs: string[]; updatedAt: string }

export type Profile = {
  name: string
  headline: string
  cv: string
  preferences: {
    favoriteCompanies: string[]
    regions: string[]
    roles: string[]
    workMode: string
    briefingDays: number[]
  }
}

export type AgentStatus = 'idle' | 'planning' | 'acting' | 'awaiting' | 'failed' | 'done'

export type AgentState = {
  status: AgentStatus
  message: string
  runId: string | null
  step: number
  itemPath: string | null
  leaseUntil: number
  stopRequested: boolean
  updatedAt: string
}

export type WithId<T> = T & { id: string }
