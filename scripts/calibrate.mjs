// כיול שיקול הדעת על 10 משרות סינתטיות.
// load: מכניס אותן לתור. report: משווה את החלטות הסוכן לשיפוט האנושי.
import { readFile } from 'node:fs/promises'
import { connect } from './firestore.mjs'

const jobs = JSON.parse(await readFile(new URL('./calibration-jobs.json', import.meta.url), 'utf8'))
const { db } = connect()
const inbox = (index) => db.collection('jobs_inbox').doc(`calibration-${index + 1}`)

const load = async () => {
  await Promise.all(jobs.map(({ expected, ...job }, index) =>
    inbox(index).set({
      ...job, link: `https://example.com/jobs/calibration-${index + 1}`, contactEmail: '', source: 'form',
      status: 'new', attempts: 0, createdAt: new Date(Date.now() + index).toISOString(),
    })))
  console.log(`${jobs.length} משרות נכנסו לתור. לחצו "הרץ סוכן" באתר, או חכו ל־Apps Script`)
}

const report = async () => {
  let matches = 0
  for (const [index, { company, expected }] of jobs.entries()) {
    const item = (await inbox(index).get()).data()
    const application = item?.applicationId && (await db.collection('applications').doc(item.applicationId).get()).data()
    const actual = application?.stage ?? item?.status ?? 'לא נטען'
    const ok = expected.includes(actual)
    if (ok) matches++
    console.log(`${ok ? '✅' : '❌'} ${company}: ${actual} (ציון ${application?.score ?? '-'}), ציפינו ל־${expected.join(' או ')}`)
  }
  console.log(`\nהתאמה: ${matches} מתוך ${jobs.length}. היעד: 8`)
}

const command = { load, report }[process.argv[2]]
if (!command) {
  console.error('שימוש: npm run calibrate -- load | report')
  process.exit(1)
}
await command()
