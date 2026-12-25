export const fail = (status: number, error: string) => Response.json({ error }, { status })

const MAX_BODY = 200_000

/** גוף JSON של בקשה, או null אם הוא לא תקין או גדול מדי. */
export const readJson = async (request: Request): Promise<Record<string, unknown> | null> => {
  const text = await request.text()
  if (text.length > MAX_BODY) return null
  try {
    const body = JSON.parse(text || '{}')
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null
  } catch {
    return null
  }
}

export const field = (body: Record<string, unknown>, key: string, max: number) => {
  const value = body[key]
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

/** עוטף נתיב, כך ששגיאה פנימית נרשמת בשרת והמשתמש מקבל הודעה מובנת. */
export const handler = <A extends unknown[]>(run: (...args: A) => Promise<Response>) => async (...args: A) => {
  try {
    return await run(...args)
  } catch (error) {
    console.error(error)
    return fail(500, 'הפעולה נכשלה בשרת. נסו שוב, ואם זה חוזר בדקו את החיבורים במסך ההגדרות')
  }
}
