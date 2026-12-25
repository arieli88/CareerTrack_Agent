/** POST לנתיב באתר. תמיד מחזיר הודעה שאפשר להציג. */
export const post = async (url: string, body: object = {}) => {
  try {
    const response = await fetch(url, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    })
    const data = await response.json()
    return { ok: response.ok, data, message: (data.error ?? data.message ?? '') as string }
  } catch {
    return { ok: false, data: {}, message: 'אין תשובה מהשרת. בדקו את החיבור ונסו שוב' }
  }
}
