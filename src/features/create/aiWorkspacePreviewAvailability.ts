import { apiRawFetch } from '../../lib/api'
import { aiWorkspacePreviewPath } from '../../lib/aiWorkspaceApi'

export type AiWorkspacePreviewAvailability = 'ready' | 'missing' | 'unknown'

const missingPreviewEntryCode = 'AI_WORKSPACE_FILE_NOT_FOUND'

export function isMissingAiWorkspacePreviewEntry(value: unknown) {
  const text = value instanceof Error ? value.message : String(value ?? '')
  return text.includes(missingPreviewEntryCode)
}

export async function probeAiWorkspacePreviewEntry(
  workspaceId: string,
  previewToken: string,
): Promise<AiWorkspacePreviewAvailability> {
  if (!workspaceId || !previewToken) return 'unknown'

  const query = new URLSearchParams({ preview_token: previewToken })
  const path = `${aiWorkspacePreviewPath(workspaceId)}?${query.toString()}`

  try {
    const response = await apiRawFetch(path, {
      method: 'GET',
      cache: 'no-store',
      timeoutMs: 8_000,
      suppressAuthClear: true,
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/json',
      },
    })
    const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''
    if (!contentType.includes('application/json') && !contentType.includes('+json')) {
      if (response.body) void response.body.cancel().catch(() => undefined)
      return 'ready'
    }
    const body = await response.text()
    return isMissingAiWorkspacePreviewEntry(body) ? 'missing' : 'unknown'
  } catch (error) {
    return isMissingAiWorkspacePreviewEntry(error) ? 'missing' : 'unknown'
  }
}
