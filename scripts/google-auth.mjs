// משיג GOOGLE_REFRESH_TOKEN לחשבון הבדיקה. מריצים פעם אחת במחשב המקומי.
import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'

const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = process.env
if (!clientId || !clientSecret) {
  console.error('הוסיפו קודם GOOGLE_CLIENT_ID ו־GOOGLE_CLIENT_SECRET ל־.env.local')
  process.exit(1)
}

const PORT = 53682
const redirect = `http://127.0.0.1:${PORT}`
const state = randomBytes(16).toString('hex')
const url = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
  client_id: clientId, redirect_uri: redirect, response_type: 'code', access_type: 'offline', prompt: 'consent', state,
  scope: 'https://www.googleapis.com/auth/gmail.compose https://www.googleapis.com/auth/calendar.events',
})}`

const server = createServer(async (request, response) => {
  const query = new URL(request.url, redirect).searchParams
  if (!query.has('code') && !query.has('error')) return response.writeHead(404).end()
  const finish = (message, code) => {
    response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end(message)
    server.close()
    process.exitCode = code
  }
  if (query.get('state') !== state || query.has('error')) return finish('ההרשאה לא אושרה. אפשר לסגור ולנסות שוב.', 1)
  const result = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code: query.get('code'), client_id: clientId, client_secret: clientSecret,
      redirect_uri: redirect, grant_type: 'authorization_code',
    }),
  })
  const token = await result.json()
  const granted = token.scope?.split(' ') ?? []
  if (!token.refresh_token || !granted.some((s) => s.endsWith('gmail.compose')) || !granted.some((s) => s.endsWith('calendar.events'))) {
    console.error('לא התקבלו כל ההרשאות. נסו שוב וסמנו את שתיהן.', token.error ?? '')
    return finish('חסרות הרשאות. הפרטים בטרמינל.', 1)
  }
  console.log(`\nהעתיקו ל־Vercel (וגם ל־.env.local):\nGOOGLE_REFRESH_TOKEN=${token.refresh_token}`)
  finish('הצליח. חזרו לטרמינל כדי להעתיק את הערך.', 0)
})
server.listen(PORT, '127.0.0.1', () => console.log(`פתחו בדפדפן והתחברו לחשבון הבדיקה:\n\n${url}\n`))
