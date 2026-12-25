import { config, LIMITS } from '@/lib/config'
import { fetchJson, HttpError } from '@/lib/http'

const URL = 'https://generativelanguage.googleapis.com/v1beta/interactions'

type TextPart = { type: string; text?: string }

/** צעד ב־Interactions API. צעדים של המודל מוחזרים אליו כמו שהתקבלו, כולל החתימות. */
export type Step = {
  type: string
  id?: string
  name?: string
  arguments?: Record<string, unknown>
  content?: string | TextPart[]
  call_id?: string
  result?: TextPart[]
  is_error?: boolean
}

export type ModelRequest = {
  input: Step[]
  system?: string
  tools?: object[]
  toolChoice?: 'any' | 'auto'
  schema?: object
  model?: string
  timeoutMs: number
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** קריאה אחת למודל, עם עד 2 ניסיונות חוזרים כשיש עומס, ורק אם נשאר זמן. */
export const callModel = async (request: ModelRequest): Promise<Step[]> => {
  const { input, system, tools, toolChoice, schema, timeoutMs } = request
  const key = config.geminiKey()
  if (!key) throw new HttpError('Gemini', 401, 'חסר GEMINI_API_KEY')
  const deadline = Date.now() + timeoutMs
  const body = JSON.stringify({
    model: request.model ?? config.geminiModel(),
    store: false,
    input,
    system_instruction: system,
    tools,
    response_format: schema && { type: 'text', mime_type: 'application/json', schema },
    // למודל המחקר אין צורך בהגדרות האלה.
    generation_config: request.model ? undefined : { thinking_level: 'low', tool_choice: toolChoice },
  })
  for (let attempt = 0; ; attempt++) {
    try {
      const data = await fetchJson('Gemini', URL, {
        method: 'POST',
        headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
        body,
        timeoutMs: deadline - Date.now(),
      })
      if (['failed', 'cancelled'].includes(data.status)) throw new HttpError('Gemini', 502, `סטטוס ${data.status}`)
      // תשובה חלקית עלולה להכיל קריאת כלי קטועה.
      if (data.status === 'incomplete') throw new HttpError('Gemini', 422, 'התשובה נקטעה')
      return data.steps ?? []
    } catch (error) {
      const retryable = error instanceof HttpError && (error.status === 429 || error.status >= 500)
      const wait = (error as HttpError).retryAfterMs ?? 1000 * 2 ** attempt
      if (!retryable || attempt >= LIMITS.maxRetries || Date.now() + wait + 3000 > deadline) throw error
      await sleep(wait)
    }
  }
}

export const textOf = (steps: Step[]) =>
  steps
    .filter((step) => step.type === 'model_output')
    .flatMap((step) => (Array.isArray(step.content) ? step.content : [{ type: 'text', text: step.content }]))
    .map((part) => part.text ?? '')
    .join('')
    .trim()

/** מחקר: קריאה נפרדת עם Google Search, בלי גישה לכלים אחרים. */
export const searchWeb = async (query: string, timeoutMs: number) =>
  textOf(
    await callModel({
      model: config.researchModel(),
      input: [{
        type: 'user_input',
        content: `חפש באינטרנט וסכם בעברית, עד 150 מילים, רק עובדות שמצאת. אם לא נמצא מידע, כתוב "לא נמצא מידע".\nהשאלה: ${query}`,
      }],
      tools: [{ type: 'google_search' }],
      timeoutMs,
    }),
  )
