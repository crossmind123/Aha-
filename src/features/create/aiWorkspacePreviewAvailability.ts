import { apiRawFetch } from '../../lib/api'
import { aiWorkspacePreviewPath } from '../../lib/aiWorkspaceApi'
import {
  classifyAiWorkspacePreviewResponse,
  isMissingAiWorkspacePreviewEntry,
  type AiWorkspacePreviewAvailability,
} from './aiWorkspacePreviewResponse'

export { isMissingAiWorkspacePreviewEntry } from './aiWorkspacePreviewResponse'

const previewProbeLimitBytes = 16 * 1024

async function readResponsePrefix(response: Response) {
  if (!response.body) return { body: await response.text(), truncated: false }

  const reader = response.body.getReader()
  const bytes = new Uint8Array(previewProbeLimitBytes)
  let offset = 0
  let truncated = false
  try {
    while (offset < previewProbeLimitBytes) {
      const { done, value } = await reader.read()
      if (done) break
      const remaining = previewProbeLimitBytes - offset
      const chunk = value.subarray(0, remaining)
      bytes.set(chunk, offset)
      offset += chunk.byteLength
      if (value.byteLength > remaining || offset >= previewProbeLimitBytes) {
        truncated = true
        await reader.cancel()
        break
      }
    }
  } finally {
    reader.releaseLock()
  }

  return {
    body: new TextDecoder().decode(bytes.subarray(0, offset)),
    truncated,
  }
}

export async function previewEntryResponseAvailability(
  response: Response,
): Promise<AiWorkspacePreviewAvailability> {
  const { body, truncated } = await readResponsePrefix(response)
  return classifyAiWorkspacePreviewResponse(
    response.status,
    response.headers.get('content-type') ?? '',
    body,
    truncated,
  )
}

export async function probeAiWorkspacePreviewEntry(
  workspaceId: string,
  previewToken: string,
  entryPath = '',
): Promise<AiWorkspacePreviewAvailability> {
  if (!workspaceId || !previewToken) return 'unknown'

  const query = new URLSearchParams({ preview_token: previewToken })
  const path = `${aiWorkspacePreviewPath(workspaceId, entryPath)}?${query.toString()}`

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
    return previewEntryResponseAvailability(response)
  } catch (error) {
    return isMissingAiWorkspacePreviewEntry(error) ? 'missing' : 'unknown'
  }
}
