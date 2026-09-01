import { apiFetch } from './api'

type OptimizePostPromptInput = {
  requestId: string
  text: string
}

export type OptimizePostPromptResponse = {
  optimizedText: string
  remainingLycheeCount: number | null
  message: string
}

function stringField(source: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = source[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

export async function optimizePostPrompt(input: OptimizePostPromptInput): Promise<OptimizePostPromptResponse> {
  const payload = await apiFetch('/api/posts/prompt/optimize', {
    method: 'POST',
    body: JSON.stringify({
      requestId: input.requestId,
      text: input.text.trim(),
    }),
  })
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('PROMPT_OPTIMIZE_RESPONSE_INVALID')
  const record = payload as Record<string, unknown>
  const optimizedText = stringField(record, 'optimizedText', 'optimized_text')
  if (!optimizedText) throw new Error('PROMPT_OPTIMIZE_RESPONSE_INVALID')
  const remaining = record.remainingLycheeCount ?? record.remaining_lychee_count
  return {
    optimizedText,
    remainingLycheeCount: typeof remaining === 'number' && Number.isFinite(remaining) ? remaining : null,
    message: stringField(record, 'message'),
  }
}
