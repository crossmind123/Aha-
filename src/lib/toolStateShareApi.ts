import { apiFetch, type PageResponse } from './api'
import { getApiErrorCode, toUserError } from './userError'

export type AiToolAccessSession = {
  toolId: string
  usageSessionId: string
  renderUrl: string
  expiresAt: string
}

export type ToolStateShareAsset = {
  key: string
  url: string
  mimeType: string | null
}

export type ToolStateShare = {
  shareId: string
  snapshotId: string
  toolId: string | null
  title: string
  description: string | null
  shareUrl: string | null
  workUrl: string | null
  directUrl: string | null
  renderUrl: string | null
  coverUrl: string | null
  state: unknown
  assets: ToolStateShareAsset[]
  status: string
  createdAt: string | null
  expiresAt: string | null
}

export type CreateToolStateShareInput = {
  requestId: string
  usageSessionId: string
  title?: string
  description?: string
  state: unknown
  assets: Array<{ key: string; file: File | Blob }>
  coverAssetKey?: string
}

export type ToolShareAccessSession = {
  directUrl: string
  usageSessionId: string | null
  expiresAt: string | null
}

export type LycheeShareRuntimeRequest = {
  type: 'lychee_share_runtime_request'
  requestId: string
  action?: string
  method?: string
  operation?: string
  payload?: unknown
  data?: unknown
  [key: string]: unknown
}

export type LycheeShareRuntimeResponse = {
  type: 'lychee_share_runtime_response'
  requestId: string
  ok: boolean
  result?: unknown
  payload?: unknown
  code?: string
  message?: string
  errorId?: string | null
  error?: {
    code?: string
    message: string
    errorId?: string | null
  }
}

type ShareBridgeMode =
  | { kind: 'normal'; toolId: string; usageSessionId: string; enabled: boolean }
  | { kind: 'shared'; shareId: string }

type ShareBridgeOptions = {
  iframe: HTMLIFrameElement
  renderUrl: string
  mode: ShareBridgeMode
}

const MAX_STATE_BYTES = 256 * 1024
const MAX_ASSET_COUNT = 30
const MAX_IMAGE_BYTES = 20 * 1024 * 1024
const MAX_MEDIA_BYTES = 50 * 1024 * 1024
const MAX_TOTAL_BYTES = 150 * 1024 * 1024

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function textField(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  }
  return ''
}

function nullableText(record: Record<string, unknown>, ...keys: string[]) {
  return textField(record, ...keys) || null
}

function normalizeAsset(value: unknown): ToolStateShareAsset | null {
  if (!isRecord(value)) return null
  const key = textField(value, 'key', 'assetKey', 'asset_key')
  const url = textField(value, 'url', 'assetUrl', 'asset_url')
  if (!key || !url) return null
  return {
    key,
    url,
    mimeType: nullableText(value, 'mimeType', 'mime_type', 'contentType', 'content_type'),
  }
}

function normalizeStateShare(value: unknown): ToolStateShare {
  if (!isRecord(value)) throw new Error('TOOL_STATE_SHARE_RESPONSE_INVALID')
  const shareId = textField(value, 'shareId', 'share_id', 'snapshotId', 'snapshot_id', 'id')
  if (!shareId) throw new Error('TOOL_STATE_SHARE_RESPONSE_INVALID')
  const rawAssets = Array.isArray(value.assets) ? value.assets : []
  return {
    shareId,
    snapshotId: textField(value, 'snapshotId', 'snapshot_id') || shareId,
    toolId: nullableText(value, 'toolId', 'tool_id', 'aiToolId', 'ai_tool_id'),
    title: textField(value, 'title') || '应用分享',
    description: nullableText(value, 'description'),
    shareUrl: nullableText(value, 'shareUrl', 'share_url'),
    workUrl: nullableText(value, 'workUrl', 'work_url'),
    directUrl: nullableText(value, 'directUrl', 'direct_url'),
    renderUrl: nullableText(value, 'renderUrl', 'render_url'),
    coverUrl: nullableText(value, 'coverUrl', 'cover_url'),
    state: value.state ?? null,
    assets: rawAssets.map(normalizeAsset).filter((asset): asset is ToolStateShareAsset => Boolean(asset)),
    status: textField(value, 'status') || 'ACTIVE',
    createdAt: nullableText(value, 'createdAt', 'created_at'),
    expiresAt: nullableText(value, 'expiresAt', 'expires_at'),
  }
}

function normalizeSharePage(value: unknown, page: number, size: number): PageResponse<ToolStateShare> {
  const record = isRecord(value) ? value : {}
  const rawItems = Array.isArray(value)
    ? value
    : Array.isArray(record.items)
      ? record.items
      : Array.isArray(record.content)
        ? record.content
        : []
  const items = rawItems.map(normalizeStateShare)
  const totalElements = Number(record.totalElements ?? record.total_elements ?? items.length)
  const totalPages = Number(record.totalPages ?? record.total_pages ?? (items.length ? 1 : 0))
  return {
    items,
    page: Number(record.page ?? record.number ?? page),
    size: Number(record.size ?? size),
    total_elements: totalElements,
    total_pages: totalPages,
    has_next: Boolean(record.hasNext ?? record.has_next ?? (page + 1 < totalPages)),
  }
}

export async function createAiToolAccessSession(toolId: string): Promise<AiToolAccessSession> {
  const value = await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}/access/session`, { method: 'POST' })
  if (!isRecord(value)) throw new Error('AI_TOOL_ACCESS_SESSION_INVALID')
  const normalized = {
    toolId: textField(value, 'toolId', 'tool_id') || toolId,
    usageSessionId: textField(value, 'usageSessionId', 'usage_session_id'),
    renderUrl: textField(value, 'renderUrl', 'render_url'),
    expiresAt: textField(value, 'expiresAt', 'expires_at'),
  }
  if (!normalized.usageSessionId || !normalized.renderUrl) throw new Error('AI_TOOL_ACCESS_SESSION_INVALID')
  return normalized
}

export function isToolAccessSessionExpired(session: AiToolAccessSession | null, now = Date.now()) {
  if (!session) return true
  const expiresAt = new Date(session.expiresAt).getTime()
  return Boolean(session.expiresAt) && (!Number.isFinite(expiresAt) || expiresAt <= now)
}

export async function updateAiToolShareSetting(toolId: string, allowStateSharing: boolean) {
  const value = await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}/share-setting`, {
    method: 'PATCH',
    body: JSON.stringify({ allow_state_sharing: allowStateSharing }),
  })
  const record = isRecord(value) ? value : {}
  const returned = record.allowStateSharing ?? record.allow_state_sharing
  return {
    toolId: textField(record, 'toolId', 'tool_id') || toolId,
    allowStateSharing: typeof returned === 'boolean' ? returned : allowStateSharing,
  }
}

function validateStateShareInput(input: CreateToolStateShareInput) {
  const stateJson = JSON.stringify(input.state ?? null)
  if (new Blob([stateJson]).size > MAX_STATE_BYTES) throw new Error('SHARE_STATE_TOO_LARGE')
  if (input.assets.length > MAX_ASSET_COUNT) throw new Error('SHARE_ASSET_LIMIT_EXCEEDED')
  let totalBytes = 0
  const seenKeys = new Set<string>()
  input.assets.forEach((asset) => {
    const key = asset.key.trim()
    if (!key || seenKeys.has(key)) throw new Error('SHARE_ASSET_KEY_INVALID')
    seenKeys.add(key)
    const maxBytes = asset.file.type.startsWith('image/') ? MAX_IMAGE_BYTES : MAX_MEDIA_BYTES
    if (asset.file.size > maxBytes) throw new Error('SHARE_ASSET_TOO_LARGE')
    totalBytes += asset.file.size
  })
  if (totalBytes > MAX_TOTAL_BYTES) throw new Error('SHARE_TOTAL_SIZE_EXCEEDED')
}

export async function createToolStateShare(toolId: string, input: CreateToolStateShareInput) {
  validateStateShareInput(input)
  const metadata = {
    request_id: input.requestId,
    usage_session_id: input.usageSessionId,
    title: input.title?.trim() || undefined,
    description: input.description?.trim() || undefined,
    state: input.state ?? null,
    assets: input.assets.map((asset, fileIndex) => ({ key: asset.key.trim(), file_index: fileIndex })),
    cover_asset_key: input.coverAssetKey?.trim() || undefined,
  }
  const body = new FormData()
  body.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }))
  input.assets.forEach((asset) => {
    const filename = asset.file instanceof File && asset.file.name ? asset.file.name : asset.key
    body.append('files', asset.file, filename)
  })
  return normalizeStateShare(await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}/state-shares`, {
    method: 'POST',
    body,
    timeoutMs: 180_000,
  }))
}

export async function fetchToolStateShare(shareId: string) {
  return normalizeStateShare(await apiFetch(`/api/tool-shares/${encodeURIComponent(shareId)}`, {
    auth: 'optional',
    cache: 'no-store',
  }))
}

export async function createToolShareAccessSession(shareId: string): Promise<ToolShareAccessSession> {
  const value = await apiFetch(`/api/tool-shares/${encodeURIComponent(shareId)}/access/session`, {
    method: 'POST',
    cache: 'no-store',
  })
  if (!isRecord(value)) throw new Error('TOOL_SHARE_ACCESS_SESSION_INVALID')
  const directUrl = textField(value, 'directUrl', 'direct_url', 'renderUrl', 'render_url')
  if (!directUrl) throw new Error('TOOL_SHARE_ACCESS_SESSION_INVALID')
  return {
    directUrl,
    usageSessionId: nullableText(value, 'usageSessionId', 'usage_session_id'),
    expiresAt: nullableText(value, 'expiresAt', 'expires_at'),
  }
}

export async function fetchMyToolStateShares(params: {
  toolId?: string
  status?: string
  page?: number
  size?: number
} = {}) {
  const page = Math.max(0, params.page ?? 0)
  const size = Math.max(1, Math.min(params.size ?? 20, 50))
  const query = new URLSearchParams({ page: String(page), size: String(size) })
  if (params.toolId?.trim()) query.set('toolId', params.toolId.trim())
  if (params.status?.trim()) query.set('status', params.status.trim())
  return normalizeSharePage(await apiFetch(`/api/users/me/tool-shares?${query}`), page, size)
}

export async function deleteToolStateShare(shareId: string) {
  await apiFetch(`/api/tool-shares/${encodeURIComponent(shareId)}`, { method: 'DELETE' })
}

function runtimeAction(message: LycheeShareRuntimeRequest) {
  return textField(message, 'action', 'method', 'operation').toLowerCase()
}

function runtimePayload(message: LycheeShareRuntimeRequest) {
  if (isRecord(message.payload)) return message.payload
  if (isRecord(message.data)) return message.data
  return message
}

function runtimeAssets(payload: Record<string, unknown>) {
  if (!Array.isArray(payload.assets)) return []
  return payload.assets.flatMap((value) => {
    if (!isRecord(value)) return []
    const key = textField(value, 'key')
    const file = value.file
    return key && (file instanceof File || file instanceof Blob) ? [{ key, file }] : []
  })
}

function shareForSdk(share: ToolStateShare) {
  return {
    shareId: share.shareId,
    snapshotId: share.snapshotId,
    toolId: share.toolId,
    shareUrl: share.shareUrl,
    workUrl: share.workUrl,
    directUrl: share.directUrl,
    title: share.title,
    description: share.description,
    coverUrl: share.coverUrl,
    state: share.state,
    assets: share.assets,
    createdAt: share.createdAt,
    expiresAt: share.expiresAt,
  }
}

function isShareRuntimeRequest(value: unknown): value is LycheeShareRuntimeRequest {
  return isRecord(value)
    && value.type === 'lychee_share_runtime_request'
    && typeof value.requestId === 'string'
    && Boolean(value.requestId.trim())
}

export function bindLycheeShareRuntimeBridge({ iframe, renderUrl, mode }: ShareBridgeOptions) {
  const renderOrigin = new URL(renderUrl, window.location.href).origin
  const opaqueOrigin = iframe.hasAttribute('sandbox') && !iframe.sandbox.contains('allow-same-origin')
  const expectedOrigin = opaqueOrigin ? 'null' : renderOrigin
  const responseOrigin = opaqueOrigin ? '*' : renderOrigin
  const inFlight = new Set<string>()

  function respond(response: LycheeShareRuntimeResponse) {
    iframe.contentWindow?.postMessage(response, responseOrigin)
  }

  async function handleMessage(event: MessageEvent) {
    if (event.source !== iframe.contentWindow || event.origin !== expectedOrigin || !isShareRuntimeRequest(event.data)) return
    const request = event.data
    if (inFlight.has(request.requestId)) return
    inFlight.add(request.requestId)
    try {
      const action = runtimeAction(request)
      let result: unknown
      if (action === 'create' || action === 'createsnapshot') {
        if (mode.kind !== 'normal' || !mode.enabled) throw new Error('STATE_SHARING_NOT_AVAILABLE')
        const payload = runtimePayload(request)
        result = shareForSdk(await createToolStateShare(mode.toolId, {
          requestId: request.requestId,
          usageSessionId: mode.usageSessionId,
          title: textField(payload, 'title'),
          description: textField(payload, 'description'),
          state: payload.state ?? null,
          assets: runtimeAssets(payload),
          coverAssetKey: textField(payload, 'coverAssetKey', 'cover_asset_key'),
        }))
      } else if (action === 'getstate' || action === 'getsnapshot') {
        if (mode.kind !== 'shared') throw new Error('SHARED_STATE_NOT_AVAILABLE')
        result = shareForSdk(await fetchToolStateShare(mode.shareId))
      } else {
        throw new Error('SHARE_ACTION_NOT_SUPPORTED')
      }
      respond({ type: 'lychee_share_runtime_response', requestId: request.requestId, ok: true, result, payload: result })
    } catch (error) {
      const userError = toUserError(error, '分享请求失败，请稍后重试')
      respond({
        type: 'lychee_share_runtime_response',
        requestId: request.requestId,
        ok: false,
        code: getApiErrorCode(error) || userError.code || 'TOOL_STATE_SHARE_FAILED',
        message: userError.message,
        errorId: userError.errorId,
        error: { code: userError.code, message: userError.message, errorId: userError.errorId },
      })
    } finally {
      inFlight.delete(request.requestId)
    }
  }

  window.addEventListener('message', handleMessage)
  return () => {
    window.removeEventListener('message', handleMessage)
    inFlight.clear()
  }
}
