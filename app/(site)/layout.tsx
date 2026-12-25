import Link from 'next/link'
import { logout } from '@/app/actions'
import { AgentBar } from '@/components/AgentBar'
import { ChatWidget } from '@/components/ChatWidget'
import { Nav } from '@/components/Nav'
import { requireSession } from '@/lib/auth'
import { isFirestoreReady } from '@/lib/config'
import { countWaiting } from '@/lib/firestore/store'

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  await requireSession()
  const ready = isFirestoreReady()
  // המסגרת חייבת להופיע גם כשמסד הנתונים לא עונה, כדי שאפשר יהיה להגיע להגדרות.
  const waiting = ready ? await countWaiting().catch(() => 0) : 0
  return (
    <>
      <a href="#content" className="skip">דילוג לתוכן</a>
      <header className="site-header">
        <Link href="/" className="brand">CareerTrack</Link>
        <Nav waiting={waiting} />
        <form action={logout}><button className="button quiet">יציאה</button></form>
      </header>
      {ready && <AgentBar />}
      <main id="content">{children}</main>
      {ready && <ChatWidget />}
    </>
  )
}
