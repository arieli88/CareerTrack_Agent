import { cert, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

/** חיבור לסקריפטים מקומיים: אמולטור אם הוגדר, אחרת המפתח מ־.env.local. */
export const connect = () => {
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    initializeApp({ projectId: 'demo-careertrack' })
    return { db: getFirestore(), project: 'demo-careertrack (אמולטור)' }
  }
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
    console.error('חסר FIREBASE_SERVICE_ACCOUNT ב־.env.local')
    process.exit(1)
  }
  const account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
  initializeApp({ credential: cert(account) })
  return { db: getFirestore(), project: account.project_id }
}
