import { apiFetch, type PageResponse } from './api'

export type AiToolAccessSession = {
  toolId: string
  usageSessionId: string
  renderUrl: string
  expiresAt: string
}

export type ToolSnapshotCaptureFile = {
  key: string
  file: File
}

export type ToolSnapshotCaptureResult = {
  snapshot: File
  files: ToolSnapshotCaptureFile[]
  warnings: string[]
  nodeCount: number
  viewport: { width: number; height: number }
  scrollX: number
  scrollY: number
}

export type ToolSnapshot = {
  snapshotId: string
  toolId: string | null
  title: string
  coverUrl: string | null
  shareUrl: string | null
  captureFormat: string
  viewerRole: 'OWNER' | 'VIEWER' | string
  status: string
  createdAt: string | null
  expiresAt: string | null
}

export type UploadToolSnapshotInput = {
  requestId: string
  usageSessionId: string
  title: string
  pageUrl: string
  capture: ToolSnapshotCaptureResult
}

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

function normalizeToolSnapshot(value: unknown): ToolSnapshot {
  if (!isRecord(value)) throw new Error('TOOL_SNAPSHOT_RESPONSE_INVALID')
  const snapshotId = textField(value, 'snapshotId', 'snapshot_id', 'id')
  if (!snapshotId) throw new Error('TOOL_SNAPSHOT_RESPONSE_INVALID')
  return {
    snapshotId,
    toolId: nullableText(value, 'toolId', 'tool_id', 'aiToolId', 'ai_tool_id'),
    title: textField(value, 'title') || '页面快照',
    coverUrl: nullableText(value, 'coverUrl', 'cover_url'),
    shareUrl: nullableText(value, 'shareUrl', 'share_url'),
    captureFormat: textField(value, 'captureFormat', 'capture_format') || 'PLATFORM_DOM_V1',
    viewerRole: textField(value, 'viewerRole', 'viewer_role') || 'VIEWER',
    status: textField(value, 'status') || 'ACTIVE',
    createdAt: nullableText(value, 'createdAt', 'created_at'),
    expiresAt: nullableText(value, 'expiresAt', 'expires_at'),
  }
}

function normalizeSnapshotPage(value: unknown, page: number, size: number): PageResponse<ToolSnapshot> {
  const record = isRecord(value) ? value : {}
  const rawItems = Array.isArray(value)
    ? value
    : Array.isArray(record.items)
      ? record.items
      : Array.isArray(record.content)
        ? record.content
        : []
  const items = rawItems.map(normalizeToolSnapshot)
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

export async function updateAiToolSnapshotSetting(toolId: string, allowUsageSnapshots: boolean): Promise<{
  toolId: string
  allowUsageSnapshots: boolean
}> {
  const value = await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}/snapshot-setting`, {
    method: 'PATCH',
    body: JSON.stringify({ allowUsageSnapshots }),
  })
  if (!isRecord(value)) return { toolId, allowUsageSnapshots }
  return {
    toolId: textField(value, 'toolId', 'tool_id') || toolId,
    allowUsageSnapshots: typeof (value.allowUsageSnapshots ?? value.allow_usage_snapshots) === 'boolean'
      ? Boolean(value.allowUsageSnapshots ?? value.allow_usage_snapshots)
      : allowUsageSnapshots,
  }
}

export async function createAiToolAccessSession(toolId: string): Promise<AiToolAccessSession> {
  const value = await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}/access/session`, { method: 'POST' })
  if (!isRecord(value)) throw new Error('AI_TOOL_ACCESS_SESSION_INVALID')
  const normalized: AiToolAccessSession = {
    toolId: textField(value, 'toolId', 'tool_id'),
    usageSessionId: textField(value, 'usageSessionId', 'usage_session_id'),
    renderUrl: textField(value, 'renderUrl', 'render_url'),
    expiresAt: textField(value, 'expiresAt', 'expires_at'),
  }
  if (!normalized.toolId || !normalized.usageSessionId || !normalized.renderUrl || !normalized.expiresAt) {
    throw new Error('AI_TOOL_ACCESS_SESSION_INVALID')
  }
  return normalized
}

export async function uploadAiToolPageSnapshot(toolId: string, input: UploadToolSnapshotInput): Promise<ToolSnapshot> {
  const { capture } = input
  const metadata = {
    requestId: input.requestId,
    usageSessionId: input.usageSessionId,
    title: input.title.trim(),
    captureFormat: 'PLATFORM_DOM_V1',
    pageUrl: input.pageUrl,
    viewportWidth: capture.viewport.width,
    viewportHeight: capture.viewport.height,
    scrollX: capture.scrollX,
    scrollY: capture.scrollY,
    nodeCount: capture.nodeCount,
    assets: capture.files.map((item, fileIndex) => ({ key: item.key, fileIndex })),
    coverAssetKey: capture.files.find((item) => item.file.type.startsWith('image/'))?.key ?? null,
  }
  const body = new FormData()
  body.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }))
  body.append('snapshot', capture.snapshot, 'snapshot.json.gz')
  capture.files.forEach((item) => body.append('files', item.file, item.file.name || item.key))
  return normalizeToolSnapshot(await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}/page-snapshots`, {
    method: 'POST',
    body,
    timeoutMs: 120_000,
  }))
}

export async function fetchToolSnapshot(snapshotId: string): Promise<ToolSnapshot> {
  return normalizeToolSnapshot(await apiFetch(`/api/tool-snapshots/${encodeURIComponent(snapshotId)}`, { auth: 'optional' }))
}

export function toolSnapshotRenderUrl(snapshotId: string) {
  return `/api/tool-snapshots/${encodeURIComponent(snapshotId)}/render`
}

export async function fetchMyToolSnapshots(params: {
  toolId?: string
  status?: string
  page?: number
  size?: number
} = {}): Promise<PageResponse<ToolSnapshot>> {
  const page = Math.max(0, params.page ?? 0)
  const size = Math.max(1, Math.min(params.size ?? 20, 50))
  const query = new URLSearchParams({ page: String(page), size: String(size) })
  if (params.toolId?.trim()) query.set('toolId', params.toolId.trim())
  if (params.status?.trim()) query.set('status', params.status.trim())
  return normalizeSnapshotPage(await apiFetch(`/api/users/me/tool-snapshots?${query}`), page, size)
}

export async function deleteToolSnapshot(snapshotId: string) {
  await apiFetch(`/api/tool-snapshots/${encodeURIComponent(snapshotId)}`, { method: 'DELETE' })
}

export function isToolAccessSessionExpired(session: AiToolAccessSession | null, now = Date.now()) {
  if (!session) return true
  const expiresAt = new Date(session.expiresAt).getTime()
  return !Number.isFinite(expiresAt) || expiresAt <= now
}
