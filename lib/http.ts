export class HttpError extends Error {
  constructor(
    readonly service: string,
    readonly status: number,
    message: string,
    readonly retryAfterMs?: number,
  ) {
    super(`${service} (${status || 'רשת'}): ${message}`)
  }
}

/** fetch שמחזיר JSON, וזורק HttpError על כל כשל. סטטוס 0 = לא התקבלה תשובה. */
export const fetchJson = async (
  service: string,
  url: string,
  init: RequestInit & { timeoutMs?: number } = {},
) => {
  const { timeoutMs = 15_000, ...rest } = init
  let res: Response
  let text: string
  try {
    res = await fetch(url, { ...rest, signal: AbortSignal.timeout(Math.max(1, timeoutMs)), cache: 'no-store' })
    text = await res.text()
  } catch (error) {
    throw new HttpError(service, 0, error instanceof Error ? error.message : 'אין תשובה')
  }
  if (!res.ok) {
    const delay = text.match(/retryDelay"?\s*:\s*"([\d.]+)s/)?.[1] ?? text.match(/retry in ([\d.]+)s/i)?.[1]
    throw new HttpError(service, res.status, text.slice(0, 400), delay ? Number(delay) * 1000 : undefined)
  }
  try {
    return text ? JSON.parse(text) : {}
  } catch {
    throw new HttpError(service, res.status, 'תשובה שאינה JSON')
  }
}
