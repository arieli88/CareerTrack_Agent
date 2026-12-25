import { NextResponse, type NextRequest } from 'next/server'
import { isValidSession, SESSION_COOKIE } from '@/lib/auth'

/** הפניה נוחה למסך הכניסה. ההגנה עצמה נבדקת שוב בכל עמוד ובכל נתיב. */
export const proxy = (request: NextRequest) =>
  isValidSession(request.cookies.get(SESSION_COOKIE)?.value)
    ? NextResponse.next()
    : NextResponse.redirect(new URL('/login', request.url))

export const config = { matcher: ['/((?!api|login|_next|icon|favicon).*)'] }
