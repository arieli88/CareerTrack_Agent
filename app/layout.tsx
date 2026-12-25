import type { Metadata } from 'next'
import { Assistant, Rubik } from 'next/font/google'
import './globals.css'

const body = Assistant({ subsets: ['hebrew', 'latin'], variable: '--font-body' })
const heading = Rubik({ subsets: ['hebrew', 'latin'], variable: '--font-heading' })

export const metadata: Metadata = {
  title: { default: 'CareerTrack', template: '%s | CareerTrack' },
  description: 'סוכן יוזם לניהול חיפוש עבודה לסטודנטים',
  robots: { index: false },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl" className={`${body.variable} ${heading.variable}`}>
      <body>{children}</body>
    </html>
  )
}
