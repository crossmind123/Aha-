export type AiWorkspacePreviewAvailability = 'ready' | 'missing' | 'unknown'

const missingPreviewEntryCode = 'AI_WORKSPACE_FILE_NOT_FOUND'

export function isMissingAiWorkspacePreviewEntry(value: unknown) {
  const text = value instanceof Error ? value.message : String(value ?? '')
  return text.includes(missingPreviewEntryCode)
}

export function classifyAiWorkspacePreviewResponse(
  status: number,
  contentType: string,
  body: string,
  bodyTruncated = false,
): AiWorkspacePreviewAvailability {
  if (status === 204) return 'missing'

  const normalizedBody = body.trim()
  if (!normalizedBody) return bodyTruncated ? 'ready' : 'missing'

  const normalizedContentType = contentType.toLowerCase()
  const responseLooksLikeJson = normalizedContentType.includes('application/json')
    || normalizedContentType.includes('+json')
    || normalizedBody.startsWith('{')
  if (responseLooksLikeJson) {
    return isMissingAiWorkspacePreviewEntry(normalizedBody) ? 'missing' : 'unknown'
  }

  return 'ready'
}
