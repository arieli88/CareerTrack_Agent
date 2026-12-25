// מחזיר את Firestore למצב ההתחלתי של ההדגמה (FR-16). מוחק את כל נתוני ההדגמה!
import { createHash } from 'node:crypto'
import { connect } from './firestore.mjs'
import { applications, documents, gaps, logs, profile } from './seed-data.mjs'

const COLLECTIONS = [
  'applications', 'jobs_inbox', 'emails_inbox', 'questions', 'action_log',
  'pending_approvals', 'notifications', 'skill_gaps', 'agent_state',
]

const { db, project } = connect()
if (!process.argv.includes('--yes')) {
  console.log(`הפקודה תמחק את כל הנתונים בפרויקט ${project} ותטען נתוני הדגמה.`)
  console.log('להמשך: npm run demo:reset -- --yes')
  process.exit(1)
}

await Promise.all(COLLECTIONS.map((name) => db.recursiveDelete(db.collection(name))))

// אותו מזהה שהאתר מחשב, כדי שהסוכן ימשיך לספור את אותו פער.
const gapId = (skill) => createHash('sha256').update(skill.toLowerCase()).digest('hex').slice(0, 24)

const batch = db.batch()
batch.set(db.doc('profile/daniel'), profile)
for (const { id, ...data } of applications) batch.set(db.collection('applications').doc(id), data)
for (const { path, ...data } of documents) batch.set(db.doc(path), data)
for (const entry of logs) batch.set(db.collection('action_log').doc(), entry)
for (const gap of gaps) batch.set(db.collection('skill_gaps').doc(gapId(gap.skill)), gap)
await batch.commit()
console.log(`נתוני ההדגמה נטענו לפרויקט ${project}`)
