import { apiFetch } from './api'

export type DbRuntimeAction = 'create' | 'list' | 'update' | 'delete' | 'getMine' | 'upsertMine'

export type DbRuntimeRequest = {
  type: 'lychee_db_runtime_request'
  requestId: string
  action: DbRuntimeAction
  tableKey: string
  payload?: unknown
}

export type DbRuntimeResponse =
  | {
      type: 'lychee_db_runtime_response'
      requestId: string
      ok: true
      result: unknown
    }
  | {
      type: 'lychee_db_runtime_response'
      requestId: string
      ok: false
      code?: string
      message: string
    }

export type DataRuntimeMode =
  | { kind: 'tool'; toolId: string }
  | { kind: 'workspace'; workspaceId: string }

type BridgeParams = {
  iframe: HTMLIFrameElement
  renderUrl: string
  mode: DataRuntimeMode
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function readString(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : ''
}

export function isDbRuntimeRequest(value: unknown): value is DbRuntimeRequest {
  if (!isRecord(value)) return false
  const action = value.action
  return value.type === 'lychee_db_runtime_request'
    && typeof value.requestId === 'string'
    && typeof value.tableKey === 'string'
    && (
      action === 'create'
      || action === 'list'
      || action === 'update'
      || action === 'delete'
      || action === 'getMine'
      || action === 'upsertMine'
    )
}

function runtimeOrigin(renderUrl: string) {
  try {
    return new URL(renderUrl, window.location.href).origin
  } catch {
    return ''
  }
}

function buildBase(mode: DataRuntimeMode, tableKey: string) {
  const encodedTableKey = encodeURIComponent(tableKey)
  if (mode.kind === 'tool') {
    return `/api/ai-tools/${encodeURIComponent(mode.toolId)}/data/tables/${encodedTableKey}`
  }
  return `/api/ai-workspaces/${encodeURIComponent(mode.workspaceId)}/data/tables/${encodedTableKey}`
}

function recordIdFromPayload(payload: Record<string, unknown>) {
  const recordId = payload.recordId ?? payload.record_id
  if (typeof recordId === 'number' && Number.isFinite(recordId)) return String(recordId)
  return readString(recordId)
}

function normalizeBridgeError(error: unknown) {
  if (isRecord(error)) {
    const code = readString(error.code)
    const message = readString(error.message)
    if (code || message) {
      return {
        code: code || 'TOOL_DATA_REQUEST_FAILED',
        message: message || '平台数据请求失败',
      }
    }
  }

  const raw = error instanceof Error ? error.message : String(error || '')
  const codeMessage = raw.match(/\b([A-Z][A-Z0-9_]{2,})\s*:\s*(.+)$/)
  if (codeMessage) {
    return {
      code: codeMessage[1],
      message: codeMessage[2].trim() || raw,
    }
  }
  const codeOnly = raw.match(/\b([A-Z][A-Z0-9_]{2,})\b/)
  return {
    code: codeOnly?.[1] || 'TOOL_DATA_REQUEST_FAILED',
    message: raw.replace(/^.*\s\d+:\s*/, '').trim() || '平台数据请求失败',
  }
}

async function runDbRuntimeRequest(mode: DataRuntimeMode, request: DbRuntimeRequest) {
  const tableKey = request.tableKey.trim()
  if (!request.requestId.trim() || !tableKey) {
    throw { code: 'BAD_REQUEST', message: '数据请求参数缺失' }
  }

  const payload = isRecord(request.payload) ? request.payload : {}
  const base = buildBase(mode, tableKey)

  switch (request.action) {
    case 'create':
      return apiFetch(`${base}/records`, {
        method: 'POST',
        body: JSON.stringify({ data: payload.data }),
      })
    case 'list':
      return apiFetch(`${base}/records/query`, {
        method: 'POST',
        body: JSON.stringify({
          where: payload.where,
          orderBy: payload.orderBy,
          page: payload.page,
          size: payload.size,
        }),
      })
    case 'update': {
      const recordId = recordIdFromPayload(payload)
      if (!recordId) throw { code: 'BAD_REQUEST', message: '缺少记录 ID' }
      return apiFetch(`${base}/records/${encodeURIComponent(recordId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ data: payload.data }),
      })
    }
    case 'delete': {
      const recordId = recordIdFromPayload(payload)
      if (!recordId) throw { code: 'BAD_REQUEST', message: '缺少记录 ID' }
      return apiFetch(`${base}/records/${encodeURIComponent(recordId)}`, {
        method: 'DELETE',
      })
    }
    case 'getMine':
      return apiFetch(`${base}/mine`)
    case 'upsertMine':
      return apiFetch(`${base}/mine`, {
        method: 'PUT',
        body: JSON.stringify({
          data: payload.data,
          where: payload.where,
        }),
      })
    default:
      throw { code: 'ACTION_NOT_SUPPORTED', message: '不支持的数据操作' }
  }
}

export function bindLycheeDbBridge({ iframe, renderUrl, mode }: BridgeParams) {
  const renderOrigin = runtimeOrigin(renderUrl)
  if (!renderOrigin) return () => undefined
  const iframeIsOpaque = iframe.hasAttribute('sandbox') && !iframe.sandbox.contains('allow-same-origin')
  const expectedOrigin = iframeIsOpaque ? 'null' : renderOrigin
  const responseOrigin = iframeIsOpaque ? '*' : renderOrigin

  const sendResponse = (response: DbRuntimeResponse) => {
    iframe.contentWindow?.postMessage(response, responseOrigin)
  }

  const handler = async (event: MessageEvent) => {
    const frameWindow = iframe.contentWindow
    if (!frameWindow || event.source !== frameWindow) return
    if (event.origin !== expectedOrigin) return
    if (!isDbRuntimeRequest(event.data)) return

    const request = event.data
    try {
      const result = await runDbRuntimeRequest(mode, request)
      sendResponse({
        type: 'lychee_db_runtime_response',
        requestId: request.requestId,
        ok: true,
        result,
      })
    } catch (error) {
      const normalized = normalizeBridgeError(error)
      sendResponse({
        type: 'lychee_db_runtime_response',
        requestId: request.requestId,
        ok: false,
        code: normalized.code,
        message: normalized.message,
      })
    }
  }

  window.addEventListener('message', handler)
  return () => window.removeEventListener('message', handler)
}
