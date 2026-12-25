'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  ['/', 'התיקיות שלי'],
  ['/dashboard', 'דאשבורד'],
  ['/approvals', 'אישורים'],
  ['/log', 'מה הסוכן עשה'],
  ['/settings', 'הגדרות'],
] as const

export const Nav = ({ waiting }: { waiting: number }) => {
  const pathname = usePathname()
  return (
    <nav aria-label="ניווט ראשי">
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>
          {label}
          {href === '/approvals' && waiting > 0 && <span className="count" aria-label={`${waiting} ממתינים`}>{waiting}</span>}
        </Link>
      ))}
    </nav>
  )
}
