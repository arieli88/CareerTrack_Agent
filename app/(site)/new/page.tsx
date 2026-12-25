import type { Metadata } from 'next'
import { JobForm } from '@/components/JobForm'
import { requireData } from '@/lib/auth'

export const metadata: Metadata = { title: 'הוספת משרה' }

export default async function NewJobPage() {
  await requireData()
  return (
    <div className="narrow">
      <h1>הוספת משרה</h1>
      <p className="lead">אחרי ההוספה הסוכן יעריך את המשרה ויחליט מה לעשות. אפשר לעקוב בפס המצב.</p>
      <JobForm />
    </div>
  )
}
