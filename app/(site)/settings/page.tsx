import type { Metadata } from 'next'
import { savePreferences } from '@/app/actions'
import { ActionForm } from '@/components/ActionForm'
import { HealthCheck } from '@/components/HealthCheck'
import { requireSession } from '@/lib/auth'
import { config, isFirestoreReady, missingEnv } from '@/lib/config'
import { getProfile } from '@/lib/firestore/store'

export const metadata: Metadata = { title: 'הגדרות' }

const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']

const CONNECTIONS = [
  ['firestore', 'Firestore', 'שמירת כל הנתונים. בלי החיבור הזה האתר לא עובד'],
  ['gemini', 'Gemini', 'הסוכן והצ׳ט'],
  ['google', 'Gmail ו־Calendar', 'טיוטות, הודעות במייל, זמינות ותזכורות'],
  ['access', 'סיסמאות', 'כניסה לאתר, קליטה מ־Apps Script ותדריך הבוקר'],
] as const

export default async function SettingsPage() {
  await requireSession()
  const missing = missingEnv()
  const profile = isFirestoreReady() ? await getProfile().catch(() => null) : null
  return (
    <div className="narrow">
      <h1>הגדרות</h1>

      <section>
        <h2>חיבורים</h2>
        <ul className="checks">
          {CONNECTIONS.map(([key, name, purpose]) => (
            <li key={key}>
              <span aria-hidden>{missing[key].length ? '⚠️' : '✅'}</span> <strong>{name}</strong> {purpose}.{' '}
              {missing[key].length ? <>חסר בשרת: <code dir="ltr">{missing[key].join(', ')}</code></> : 'המפתחות הוגדרו.'}
            </li>
          ))}
        </ul>
        <p className="muted">המודל: <code dir="ltr">{config.geminiModel()}</code>. מודל המחקר: <code dir="ltr">{config.researchModel()}</code></p>
        <HealthCheck />
      </section>

      {profile ? (
        <section>
          <h2>מה הסוכן שוקל</h2>
          <ActionForm action={savePreferences} submit="שמור העדפות" busy="שומר…" className="form paper">
            <label htmlFor="favoriteCompanies">חברות מועדפות, אחת בכל שורה</label>
            <textarea id="favoriteCompanies" name="favoriteCompanies" rows={3} defaultValue={profile.preferences.favoriteCompanies.join('\n')} />
            <label htmlFor="roles">תפקידים</label>
            <textarea id="roles" name="roles" rows={3} defaultValue={profile.preferences.roles.join('\n')} />
            <label htmlFor="regions">אזורים</label>
            <textarea id="regions" name="regions" rows={2} defaultValue={profile.preferences.regions.join('\n')} />
            <label htmlFor="workMode">מודל עבודה</label>
            <input id="workMode" name="workMode" defaultValue={profile.preferences.workMode} />
            <fieldset aria-describedby="briefing-help">
              <legend>באילו ימים לקבל תדריך בוקר</legend>
              {DAYS.map((day, index) => (
                <label key={day} className="check">
                  <input type="checkbox" name="briefingDays" value={index} defaultChecked={profile.preferences.briefingDays.includes(index)} /> {day}
                </label>
              ))}
            </fieldset>
            <p id="briefing-help" className="muted">התדריך יוצא בין 7 ל־9 בבוקר, ורק אם יש מה לספר. עניין דחוף יכול להגיע בכל יום.</p>
          </ActionForm>
        </section>
      ) : (
        <p className="notice">ההעדפות יופיעו כאן אחרי ש־Firestore יחובר.</p>
      )}
    </div>
  )
}
