import type { Metadata } from 'next'
import { Chat } from '@/components/Chat'
import { requireData } from '@/lib/auth'

export const metadata: Metadata = { title: 'עמית' }

export default async function ChatPage() {
  await requireData()
  return (
    <div className="narrow">
      <h1>עמית, יועץ הקריירה שלך</h1>
      <div className="abilities">
        <p><strong>מה אני יכול:</strong> להסביר החלטות של הסוכן, לסדר עדיפויות, לסכם הכנה לראיון ולהציע מה ללמוד.</p>
        <p><strong>מה אני לא יכול:</strong> לשלוח, לשנות או למחוק. לפעולות יש את ״הרץ סוכן״ ואת מסך האישורים. אני עלול לטעות, אז כדאי לבדוק פרטים חשובים.</p>
      </div>
      <Chat />
    </div>
  )
}
