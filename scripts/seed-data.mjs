// כל השמות, החברות והפרטים בדיוניים.
const DAY = 86_400_000
const ago = (days) => new Date(Date.now() - days * DAY).toISOString()

/** כתובות "מעסיק" בשליטתנו: אותה תיבת בדיקה, עם תוספת אחרי הפלוס. */
const contact = (tag) => (process.env.USER_EMAIL ? process.env.USER_EMAIL.replace('@', `+${tag}@`) : `${tag}@example.com`)

export const profile = {
  name: 'דניאל אברהמי',
  headline: 'סטודנט שנה ג׳ למדעי המידע',
  cv: `# דניאל אברהמי
סטודנט שנה ג׳ למדעי המידע, מחפש משרת סטודנט ב־QA, פיתוח או ניתוח נתונים

## השכלה
- תואר ראשון במדעי המידע, שנה ג׳, ממוצע 87
- קורסים: מבוא לתכנות ב־Python, מבני נתונים, סטטיסטיקה, ממשק אדם–מחשב

## פרויקטים
- אתר לניהול ספריית הפקולטה (קורס): צד לקוח ב־JavaScript ו־HTML/CSS, עבודה בצוות של שלושה עם Git
- ניתוח סקר שביעות רצון של 400 סטודנטים: ניקוי נתונים ב־Python עם pandas, ודוח עם גרפים
- כתיבת 60 תרחישי בדיקה ידניים לאפליקציית הזמנת חדרים, ודיווח תקלות ב־Jira

## ניסיון
- נציג תמיכה טכנית בחברת תקשורת, שנתיים: אבחון תקלות מול לקוחות ותיעודן

## כישורים
Python, pandas, JavaScript בסיסי, HTML/CSS, Git, Excel, Jira. אנגלית טובה מאוד`,
  preferences: {
    favoriteCompanies: ['נובה סייבר', 'מדיק־טק'],
    regions: ['תל אביב', 'מרכז', 'השרון'],
    roles: ['QA', 'Junior Developer', 'Data Analyst'],
    workMode: 'היברידי',
    briefingDays: [0, 1, 2, 3, 4],
  },
}

export const applications = [
  {
    id: 'demo-nova', company: 'נובה סייבר', role: 'QA Tester', link: 'https://example.com/jobs/nova-qa',
    contactEmail: contact('nova'), score: 4,
    matched: ['ניסיון בכתיבת תרחישי בדיקה', 'Jira', 'אנגלית טובה'], missing: ['SQL'],
    rationale: 'התאמה טובה לדרישות החובה, וחברה מועדפת. SQL הוא יתרון בלבד.',
    stage: 'active', createdAt: ago(13), updatedAt: ago(12), appliedAt: ago(12), lastContactAt: ago(12),
    interviewAt: null, nextAction: 'לבדוק אם הגיעה תשובה', nextActionAt: null,
  },
  {
    id: 'demo-cloudkit', company: 'קלאוד־קיט', role: 'Junior Developer', link: 'https://example.com/jobs/cloudkit-junior',
    contactEmail: contact('cloudkit'), score: 3,
    matched: ['JavaScript בסיסי', 'Git', 'עבודת צוות'], missing: ['React', 'SQL'],
    rationale: 'חסר React, אבל המודעה פתוחה לסטודנטים והפרויקט בקורס רלוונטי.',
    stage: 'active', createdAt: ago(4), updatedAt: ago(3), appliedAt: ago(3), lastContactAt: ago(3),
    interviewAt: null, nextAction: 'להמתין לתשובה', nextActionAt: null,
  },
  {
    id: 'demo-dataline', company: 'דאטהליין', role: 'Data Analyst', link: 'https://example.com/jobs/dataline-analyst',
    contactEmail: contact('dataline'), score: 3,
    matched: ['Python ו־pandas', 'Excel'], missing: ['SQL', 'Tableau'],
    rationale: 'התאמה חלקית. ניתוח הסקר היה הראיה החזקה.',
    stage: 'archive', createdAt: ago(40), updatedAt: ago(25), appliedAt: ago(39), lastContactAt: ago(25),
    interviewAt: null, nextAction: 'אין', nextActionAt: null,
  },
]

const cover = (company, role) => `# מכתב מקדים
שלום צוות ${company},

אני סטודנט שנה ג׳ למדעי המידע, ומעניין אותי תפקיד ${role} אצלכם.

בפרויקטים בלימודים עבדתי ב־Python וב־Git, וכתבתי תרחישי בדיקה לאפליקציה בשימוש אמיתי.

אשמח לספר עוד בשיחה קצרה.

דניאל אברהמי`

export const documents = applications.flatMap(({ id, company, role, createdAt }) => [
  { path: `applications/${id}/documents/cv_v1`, type: 'cv', version: 1, title: `קורות חיים ל${company}`, content: profile.cv, createdAt },
  { path: `applications/${id}/documents/cover_v1`, type: 'cover', version: 1, title: `מכתב מקדים ל${company}`, content: cover(company, role), createdAt },
])

const log = (at, applicationId, tool, why, result) => ({
  at, runId: 'demo-history', trigger: 'ingest', applicationId, initiative: false, why, tool, result,
  status: 'done', reversible: false, undo: null,
})

export const logs = [
  log(ago(40), 'demo-dataline', 'create_application', 'משרה שמתאימה חלקית להעדפות', 'נפתחה תיקייה: Data Analyst בדאטהליין, ציון 3'),
  log(ago(25), 'demo-dataline', 'append_log', 'לקח מדחייה, שיעזור במשרות דומות', 'לקח: דאטהליין דחו כי חסר SQL. הם ציינו שישמחו לשמוע אחרי שיושלם.'),
  log(ago(25), 'demo-dataline', 'set_stage', 'התקבלה דחייה', 'דאטהליין עברה ל"ארכיון"'),
  log(ago(13), 'demo-nova', 'create_application', 'התאמה טובה וחברה מועדפת', 'נפתחה תיקייה: QA Tester בנובה סייבר, ציון 4'),
  log(ago(4), 'demo-cloudkit', 'create_application', 'חסר React, אבל המודעה פתוחה לסטודנטים', 'נפתחה תיקייה: Junior Developer בקלאוד־קיט, ציון 3'),
]

export const gaps = [
  { skill: 'SQL', jobs: ['demo-nova', 'demo-cloudkit', 'demo-dataline'], updatedAt: ago(4) },
  { skill: 'React', jobs: ['demo-cloudkit'], updatedAt: ago(4) },
]
