# CareerTrack Agent

סוכן יוזם שמנהל חיפוש עבודה לסטודנטים: מעריך משרות, מכין מסמכים, מתכונן לראיונות ומזכיר בזמן. מייל למעסיק יוצא רק אחרי אישור.

Next.js · Firestore · Gemini · Gmail ו־Calendar · Apps Script. עלות: 0 ₪.

האפיון ב־[PRD.md](PRD.md), תיעוד התהליך ב־[PROCESS.md](PROCESS.md), כללי הפיתוח ב־[CLAUDE.md](CLAUDE.md).

> כל הנתונים סינתטיים. עובדים עם **חשבון Google ייעודי לבדיקה**, לא עם חשבון אישי.

## הקמה

הקוד מוכן. נשאר לחבר מפתחות. אפשר לעצור אחרי כל שלב: מסך **הגדרות ← בדוק חיבורים** מראה מה עובד ומה חסר.

### 1. Vercel
1. ב־[vercel.com/new](https://vercel.com/new) מייבאים את המאגר הזה. אין צורך לשנות הגדרות build.
2. יוצרים שני סודות: `npm run secrets`
3. ב־Settings → Environment Variables מוסיפים:

| משתנה | ערך |
|---|---|
| `DEMO_PASSWORD` | סיסמת הכניסה לאתר, 10 תווים לפחות |
| `INGEST_SECRET` | מהפלט של `npm run secrets` |
| `CRON_SECRET` | מהפלט של `npm run secrets` |

אחרי כל שינוי במשתנים צריך **Redeploy**.

### 2. Firestore
1. ב־[console.firebase.google.com](https://console.firebase.google.com) יוצרים פרויקט בתוכנית Spark.
2. Firestore Database → Create database → אזור `europe-west3` → **Production mode**.
3. בלשונית Rules מדביקים את [firestore.rules](firestore.rules) ולוחצים Publish.
4. Project settings → Service accounts → **Generate new private key**. שומרים את הקובץ בתיקיית הפרויקט בשם `service-account.json` (הוא חסום ב־`.gitignore`).
5. `FIREBASE_SERVICE_ACCOUNT` = כל התוכן של הקובץ.

### 3. Gemini
`GEMINI_API_KEY` מ־[aistudio.google.com/apikey](https://aistudio.google.com/apikey), בפרויקט **בלי חיוב**.

- הסוכן והצ׳ט: `gemini-helium`. אפשר להחליף עם `GEMINI_MODEL`.
- המחקר על חברות: `gemini-2.5-flash-lite`, כי חיפוש Google לא כלול בשכבה החינמית של המודלים החדשים. Google פותחת אותו רק לפרויקטים שכבר השתמשו ב־Gemini 2.5, ולכן ייתכן שבפרויקט חדש החיפוש לא יעבוד. הסוכן ימשיך בלעדיו ויציין זאת במסמך.

### 4. Gmail ו־Calendar
1. ב־[console.cloud.google.com](https://console.cloud.google.com), באותו פרויקט: APIs & Services → Library → מפעילים **Gmail API** ו־**Google Calendar API**.
2. OAuth consent screen: סוג External. בסיום לוחצים **Publish app**. במצב Testing החיבור פג אחרי 7 ימים.
3. Credentials → Create credentials → OAuth client ID → סוג **Desktop app**.
4. מעתיקים את `.env.example` ל־`.env.local` וממלאים `GOOGLE_CLIENT_ID` ו־`GOOGLE_CLIENT_SECRET`.
5. מריצים `npm install` ואז `npm run google-auth`, פותחים את הקישור ומתחברים ל**חשבון הבדיקה**. Google תציג אזהרה שהאפליקציה לא מאומתת. זה צפוי, כי זו האפליקציה שלכם. מסמנים את שתי ההרשאות.
6. מוסיפים ל־Vercel את `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, וגם `USER_EMAIL`: הכתובת היחידה שהסוכן רשאי לשלוח אליה לבד.

### 5. נתוני הדגמה
ב־`.env.local` ממלאים `USER_EMAIL` ו־`FIREBASE_SERVICE_ACCOUNT`. הערך צריך להיות בשורה אחת ובין גרשיים בודדים. הפקודה הזאת מדפיסה את השורה המוכנה:

```bash
node -e "console.log('FIREBASE_SERVICE_ACCOUNT='+String.fromCharCode(39)+JSON.stringify(JSON.parse(require('fs').readFileSync('service-account.json','utf8')))+String.fromCharCode(39))"
```

ואז:

```bash
npm run demo:reset -- --yes
```

הפקודה **מוחקת את כל הנתונים** בפרויקט Firestore ומחזירה אותו למצב ההתחלתי. מריצים אותה גם לפני ההצגה.

### 6. Apps Script (קליטת מיילים)
1. מתוך חשבון הבדיקה, ב־[script.google.com](https://script.google.com) יוצרים פרויקט ומדביקים את [apps-script/Code.gs](apps-script/Code.gs).
2. Project Settings → Script Properties: `SITE_URL` (כתובת ה־production ב־Vercel) ו־`INGEST_SECRET` (אותו ערך כמו ב־Vercel).
3. מריצים את `setup` פעם אחת ומאשרים הרשאות. הוא יוצר את התוויות ואת הטריגר לכל 15 דקות.
4. לניסיון: `demoJobs` ואז `tick`. יש גם `demoInterview` ו־`demoInjection`.

כדי שמיילים שנשלחים מבחוץ ייקלטו, יוצרים ב־Gmail מסנן שמוסיף את התווית "משרות" למיילים עם "התראת משרה" בנושא, ומסנן נוסף ל"תגובות". מבנה המייל: שורות `חברה:`, `תפקיד:`, `קישור:`, `מיקום:`, `איש קשר:`, `תיאור:`, `דרישות:`.

## פיתוח מקומי בלי מפתחות
דורש Java. בטרמינל אחד `npm run emulator`. ב־`.env.local`:

```
DEMO_PASSWORD=local-password
CRON_SECRET=local
INGEST_SECRET=local
FIRESTORE_EMULATOR_HOST=127.0.0.1:8085
```

ואז `npm run demo:reset -- --yes --showcase` ו־`npm run dev`. הדגל `--showcase` מוסיף נתוני תצוגה בדיוניים לכל המסכים. להצגה בכיתה מריצים בלעדיו. בלי מפתח Gemini כל המסכים עובדים, והסוכן מדווח שחסר מפתח. לפני עבודה מול Firestore האמיתי מוחקים את השורה `FIRESTORE_EMULATOR_HOST`.

## בדיקות
```bash
npm test
npm run test:integration
```

כיול שיקול הדעת על 10 משרות סינתטיות: `npm run calibrate -- load`, מריצים את הסוכן עד שהתור ריק, ואז `npm run calibrate -- report`.

## איך זה בטוח
- לסוכן אין כלי לשליחה חיצונית ואין כלי למחיקה.
- טיוטה נכתבת רק לכתובת הקשר של המועמדות או לשולח של המייל, ומועדים נבדקים שוב מול היומן.
- תוכן שסומן כחשוד חוסם כל פעולה על הפריט.
- הדפדפן לא ניגש ל־Firestore. כל המפתחות נשארים בשרת.
