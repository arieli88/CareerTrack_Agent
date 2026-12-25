import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { login } from '@/app/actions'
import { ActionForm } from '@/components/ActionForm'
import { accessProblem, hasSession } from '@/lib/auth'

export const metadata: Metadata = { title: 'כניסה' }

export default async function LoginPage() {
  if (await hasSession()) redirect('/')
  const problem = accessProblem()
  return (
    <main className="login">
      <div className="folder folder-interview">
        <h1 className="tab">CareerTrack</h1>
        <div className="paper">
          <p>הסוכן שעוקב אחרי המשרות שלך, מכין אותך לראיונות ומזכיר לך בזמן.</p>
          {problem ? (
            <p className="error">⚠️ האתר עוד לא מוכן לכניסה. {problem}.</p>
          ) : (
            <ActionForm action={login} submit="כניסה" busy="נכנס…" className="form">
              <label htmlFor="password">סיסמה</label>
              <input id="password" name="password" type="password" autoComplete="current-password" required />
            </ActionForm>
          )}
        </div>
      </div>
    </main>
  )
}
