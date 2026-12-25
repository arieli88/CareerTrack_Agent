// מחזיר את Firestore למצב ההתחלתי של ההדגמה (FR-16). מוחק את כל נתוני ההדגמה!
import { createHash } from 'node:crypto'
import { connect } from './firestore.mjs'
import { applications, documents, gaps, logs, profile } from './seed-data.mjs'
import { showcase } from './showcase-data.mjs'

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

// --showcase: נתונים עשירים להצצה בעיצוב. להצגה בכיתה מריצים בלי הדגל, כדי שהפעולות יהיו של הסוכן עצמו.
if (process.argv.includes('--showcase')) {
  for (const [name, items] of Object.entries(showcase.collections)) {
    for (const { id, ...data } of items) batch.set(db.collection(name).doc(id), data)
  }
  for (const { path, ...data } of showcase.documents) batch.set(db.doc(path), data)
  for (const entry of showcase.logs) batch.set(db.collection('action_log').doc(), entry)
  for (const gap of showcase.gaps) batch.set(db.collection('skill_gaps').doc(gapId(gap.skill)), gap)
  batch.set(db.doc('agent_state/current'), showcase.agentState)
}
await batch.commit()
console.log(`נתוני ההדגמה נטענו לפרויקט ${project}`)
