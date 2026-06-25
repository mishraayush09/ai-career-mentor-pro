// lib/groq.ts
// Shared server-only helper for calling the Groq AI API.
// Consolidates common logic: env check, fetch, error handling, markdown stripping.
// Used by all /api/resume/* analysis routes.

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions'
const GROQ_MODEL   = 'llama-3.3-70b-versatile'

export interface GroqOptions {
  /** Maximum tokens for the response. Default 2048. */
  maxTokens?: number
  /** Temperature 0–2. Default 0.3 for deterministic analysis. */
  temperature?: number
}

/**
 * Calls the Groq chat completions API and returns the raw content string.
 * Strips accidental markdown fences the model may emit.
 *
 * @throws Error if GROQ_API_KEY is missing or the API returns a non-OK status.
 */
export async function callGroq(
  systemPrompt: string,
  userContent: string,
  options: GroqOptions = {}
): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not set. Add it to .env.local to enable AI features.')
  }

  const { maxTokens = 2048, temperature = 0.3 } = options

  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      max_tokens: maxTokens,
      temperature,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userContent },
      ],
    }),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`Groq API error (${response.status}): ${errText.slice(0, 300)}`)
  }

  const data = await response.json()
  const raw  = (data.choices?.[0]?.message?.content ?? '').trim()

  // Strip any accidental markdown fences the model may emit
  return raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()
}

/**
 * Calls Groq and parses the response as JSON.
 * Throws if the response is not valid JSON.
 */
export async function callGroqJSON<T = Record<string, unknown>>(
  systemPrompt: string,
  userContent: string,
  options: GroqOptions = {}
): Promise<T> {
  const raw = await callGroq(systemPrompt, userContent, options)

  try {
    return JSON.parse(raw) as T
  } catch {
    throw new Error(`AI returned invalid JSON. First 300 chars: ${raw.slice(0, 300)}`)
  }
}
