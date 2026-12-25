import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'
import { config } from '@/lib/config'

let instance: Firestore | null = null

export const db = () => {
  if (instance) return instance
  const app = getApps()[0] ?? createApp()
  instance = getFirestore(app)
  return instance
}

const createApp = () => {
  if (process.env.FIRESTORE_EMULATOR_HOST) return initializeApp({ projectId: 'demo-careertrack' })
  const raw = config.serviceAccount()
  if (!raw) throw new Error('Firestore לא מחובר: חסר FIREBASE_SERVICE_ACCOUNT')
  let account: { project_id?: string; client_email?: string; private_key?: string }
  try {
    account = JSON.parse(raw)
  } catch {
    // בלי הודעת השגיאה המקורית: היא עלולה לכלול חלק מהמפתח.
    throw new Error('FIREBASE_SERVICE_ACCOUNT אינו JSON תקין. הדביקו את כל תוכן הקובץ')
  }
  return initializeApp({
    credential: cert({
      projectId: account.project_id,
      clientEmail: account.client_email,
      privateKey: account.private_key?.replace(/\\n/g, '\n'),
    }),
  })
}
