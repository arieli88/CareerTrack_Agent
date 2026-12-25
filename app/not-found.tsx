import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="empty">
      <h1>העמוד לא נמצא</h1>
      <p><Link href="/">חזרה לתיקיות</Link></p>
    </main>
  )
}
