import { getApiErrorCode, getApiErrorStatus, toUserError } from './userError'

export type LycheeRuntimeCapability = 'chat' | 'image'

export type LycheeRuntimeChatMessage = {
  role?: string
  content: string
}

export type LycheeRuntimePayload = {
  requestId?: string
  request_id?: string
  agentId?: string
  agent_id?: string
  prompt?: string
  messages?: LycheeRuntimeChatMessage[]
  images?: Array<File | Blob>
  size?: string
  quality?: string
  [key: string]: unknown
}

export type LycheeRuntimeRequestMessage = {
  type: 'lychee_ai_runtime_request'
  requestId: string
  workspaceId?: string
  toolId?: string
  versionId?: string
  capability: LycheeRuntimeCapability
  agentId?: string
  payload?: LycheeRuntimePayload
}

export type LycheeRuntimeResponseMessage = {
  type: 'lychee_ai_runtime_response'
  requestId: string
  ok: boolean
  code?: string
  payload?: unknown
  result?: unknown
  error?: {
    code?: string
    message: string
    errorId?: string | null
  }
  message?: string
  errorId?: string | null
}

export type LycheeRuntimeInstallOptions = {
  capabilities: readonly LycheeRuntimeCapability[]
  workspaceId?: string
  timeoutMs?: number
  handleRequest?: (message: LycheeRuntimeRequestMessage) => Promise<unknown>
}

export type LycheeRuntimeBridgeOptions = {
  iframe: HTMLIFrameElement
  previewUrl: string
  scope: 'workspace' | 'tool'
  runRequest: (message: LycheeRuntimeRequestMessage) => Promise<unknown>
  onBalanceUpdate?: (balance: number) => void
  onError?: (error: unknown, message: string) => void
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function runtimeRequestId() {
  return `lychee-runtime-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function readStringField(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

function normalizeRuntimePayload(input: unknown, options: unknown, agentId = '') {
  const payload: Record<string, unknown> = isRecord(input)
    ? { ...input }
    : Array.isArray(input)
      ? { messages: input }
      : { prompt: String(input ?? '') }
  if (isRecord(options)) Object.assign(payload, options)
  const selectedAgentId = readStringField(payload, 'agent_id', 'agentId') || agentId
  if (selectedAgentId) {
    payload.agent_id = selectedAgentId
    payload.agentId = selectedAgentId
  }
  return payload
}

export function readLycheeRuntimeCapabilities(configText: string): LycheeRuntimeCapability[] {
  try {
    const config = JSON.parse(configText) as unknown
    if (!isRecord(config)) return []
    const capabilities = new Set<LycheeRuntimeCapability>()
    if (Array.isArray(config.capabilities)) {
      config.capabilities.forEach((item) => {
        if (item === 'chat' || item === 'image') capabilities.add(item)
      })
    }
    if (Array.isArray(config.agents)) {
      config.agents.forEach((agent) => {
        if (!isRecord(agent) || !Array.isArray(agent.capabilities)) return
        agent.capabilities.forEach((item) => {
          if (item === 'chat' || item === 'image') capabilities.add(item)
        })
      })
    }
    return Array.from(capabilities)
  } catch {
    return []
  }
}

export function installLycheeRuntimeApi(targetWindow: Window, options: LycheeRuntimeInstallOptions) {
  const capabilities = new Set(options.capabilities)
  const timeoutMs = Math.max(1_000, options.timeoutMs ?? 60_000)
  const target = targetWindow as Window & {
    lychee?: Record<string, unknown>
  }

  function request(capability: LycheeRuntimeCapability, payload: Record<string, unknown>, agentId = '') {
    if (!capabilities.has(capability)) {
      return Promise.reject(new Error(`AI ${capability} is not available`))
    }

    const requestId = runtimeRequestId()
    const message = {
      type: 'lychee_ai_runtime_request',
      requestId,
      workspaceId: options.workspaceId,
      capability,
      agentId: readStringField(payload, 'agent_id', 'agentId') || agentId || undefined,
      payload,
    } satisfies LycheeRuntimeRequestMessage

    if (options.handleRequest) return options.handleRequest(message)

    return new Promise<unknown>((resolve, reject) => {
      const cleanup = () => {
        targetWindow.clearTimeout(timer)
        targetWindow.removeEventListener('message', handleMessage)
      }
      const timer = targetWindow.setTimeout(() => {
        cleanup()
        reject(new Error('AI request timed out'))
      }, timeoutMs)
      const handleMessage = (event: MessageEvent) => {
        const data = event.data
        if (!isRecord(data) || data.type !== 'lychee_ai_runtime_response' || data.requestId !== requestId) return
        cleanup()
        if (data.ok) {
          resolve('payload' in data ? data.payload : data.result)
        } else {
          const error = isRecord(data.error) ? data.error : null
          const errorMessage = error && typeof error.message === 'string' && error.message.trim()
            ? error.message
            : typeof data.message === 'string' && data.message.trim()
              ? data.message
              : 'AI request failed'
          reject(new Error(errorMessage))
        }
      }

      targetWindow.addEventListener('message', handleMessage)
      targetWindow.parent.postMessage(message, '*')
    })
  }

  target.lychee = {
    ...(isRecord(target.lychee) ? target.lychee : {}),
    ai: {
      available(capability?: unknown) {
        if (capability === undefined) return capabilities.size > 0
        return capability === 'chat' || capability === 'image' ? capabilities.has(capability) : false
      },
      chat(input: unknown, requestOptions?: unknown) {
        return request('chat', normalizeRuntimePayload(input, requestOptions))
      },
      image(input: unknown, requestOptions?: unknown) {
        return request('image', normalizeRuntimePayload(input, requestOptions))
      },
      editImage(input: unknown, requestOptions?: unknown) {
        return request('image', normalizeRuntimePayload(input, requestOptions))
      },
      agent(agentId: unknown) {
        const selectedAgentId = typeof agentId === 'string' ? agentId.trim() : ''
        return {
          chat(input: unknown, requestOptions?: unknown) {
            return request('chat', normalizeRuntimePayload(input, requestOptions, selectedAgentId), selectedAgentId)
          },
          image(input: unknown, requestOptions?: unknown) {
            return request('image', normalizeRuntimePayload(input, requestOptions, selectedAgentId), selectedAgentId)
          },
          editImage(input: unknown, requestOptions?: unknown) {
            return request('image', normalizeRuntimePayload(input, requestOptions, selectedAgentId), selectedAgentId)
          },
        }
      },
    },
  }

  try {
    targetWindow.dispatchEvent(new Event('lychee_ai_runtime_ready'))
    targetWindow.dispatchEvent(new Event('focus'))
  } catch {
    // Best-effort signal for generated pages that re-check runtime readiness on focus.
  }
}

export function isLycheeRuntimeRequestMessage(value: unknown): value is LycheeRuntimeRequestMessage {
  if (!isRecord(value)) return false
  return value.type === 'lychee_ai_runtime_request'
    && typeof value.requestId === 'string'
    && value.requestId.trim().length > 0
    && (value.capability === 'chat' || value.capability === 'image')
}

export function lycheeRuntimePayloadWithRequestId(message: LycheeRuntimeRequestMessage): Record<string, unknown> {
  const payload = isRecord(message.payload) ? { ...message.payload } : {}
  delete payload.workspaceId
  delete payload.workspace_id
  delete payload.toolId
  delete payload.tool_id
  delete payload.versionId
  delete payload.version_id
  if (typeof payload.request_id !== 'string' && typeof payload.requestId !== 'string') {
    payload.request_id = message.requestId
  }
  const agentId = readStringField(payload, 'agent_id', 'agentId') || message.agentId || ''
  if (agentId) {
    payload.agent_id = agentId
    payload.agentId = agentId
  }
  return payload
}

export function lycheeRuntimeRemainingBalance(result: unknown) {
  if (!isRecord(result)) return null
  const value = result.remainingLycheeCount ?? result.remaining_lychee_count
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function isLycheeRuntimeAuthError(error: unknown) {
  if (getApiErrorStatus(error) === 401 || getApiErrorCode(error) === 'UNAUTHORIZED') return true
  const raw = error instanceof Error ? error.message : String(error)
  return raw.includes('返回 401') || raw.includes('UNAUTHORIZED')
}

export function normalizeLycheeRuntimeError(error: unknown) {
  const code = getApiErrorCode(error)
  const status = getApiErrorStatus(error)
  const raw = error instanceof Error ? error.message : String(error)
  if (status === 401 || code === 'UNAUTHORIZED' || raw.includes('UNAUTHORIZED')) return '请先登录后再使用 AI。'
  if (status === 402 || code === 'LYCHEE_INSUFFICIENT' || raw.includes('LYCHEE_INSUFFICIENT')) return '余额不足'
  if (code.endsWith('RUNTIME_CHAT_DISABLED') || raw.includes('AI_WORKSPACE_RUNTIME_CHAT_DISABLED') || raw.includes('AI_TOOL_RUNTIME_CHAT_DISABLED')) {
    return '这个作品没有启用 AI 对话能力。'
  }
  if (code.endsWith('RUNTIME_IMAGE_DISABLED') || raw.includes('AI_WORKSPACE_RUNTIME_IMAGE_DISABLED') || raw.includes('AI_TOOL_RUNTIME_IMAGE_DISABLED')) {
    return '这个作品没有启用 AI 生图能力。'
  }
  if (code.endsWith('RUNTIME_AGENT_NOT_FOUND') || raw.includes('AI_WORKSPACE_RUNTIME_AGENT_NOT_FOUND') || raw.includes('AI_TOOL_RUNTIME_AGENT_NOT_FOUND')) {
    return '指定的 AI 助手不存在。'
  }
  return toUserError(error, 'AI 请求失败，请稍后重试。').message
}

export function runtimeErrorCodeFromMessage(message: string, scope: 'workspace' | 'tool' = 'tool') {
  const prefix = scope === 'workspace' ? 'AI_WORKSPACE' : 'AI_TOOL'
  if (message.includes('请先登录')) return 'UNAUTHORIZED'
  if (message.includes('余额不足')) return 'LYCHEE_INSUFFICIENT'
  if (message.includes('没有启用 AI 对话能力')) return `${prefix}_RUNTIME_CHAT_DISABLED`
  if (message.includes('没有启用 AI 生图能力')) return `${prefix}_RUNTIME_IMAGE_DISABLED`
  if (message.includes('指定的 AI 助手不存在')) return `${prefix}_RUNTIME_AGENT_NOT_FOUND`
  return 'AI_RUNTIME_ERROR'
}

function runtimeErrorCodeFromError(error: unknown, message: string, scope: 'workspace' | 'tool') {
  const apiCode = getApiErrorCode(error)
  if (apiCode) return apiCode
  if (isRecord(error) && typeof error.code === 'string' && error.code.trim()) return error.code.trim()
  const raw = error instanceof Error ? error.message : String(error)
  const responseCode = raw.match(/返回\s+\d+:\s*([A-Z][A-Z0-9_]+)(?::|\s|$)/)?.[1]
  return responseCode || runtimeErrorCodeFromMessage(message, scope)
}

export function bindLycheeAiRuntimeBridge({
  iframe,
  previewUrl,
  scope,
  runRequest,
  onBalanceUpdate,
  onError,
}: LycheeRuntimeBridgeOptions) {
  const responses = new Map<string, LycheeRuntimeResponseMessage | null>()
  const previewOrigin = new URL(previewUrl, window.location.href).origin
  const opaqueOrigin = iframe.hasAttribute('sandbox') && !iframe.sandbox.contains('allow-same-origin')
  const expectedOrigin = opaqueOrigin ? 'null' : previewOrigin
  const responseOrigin = opaqueOrigin ? '*' : previewOrigin

  function respond(message: LycheeRuntimeResponseMessage) {
    iframe.contentWindow?.postMessage(message, responseOrigin)
  }

  async function handleMessage(event: MessageEvent) {
    if (event.source !== iframe.contentWindow || event.origin !== expectedOrigin) return
    if (!isLycheeRuntimeRequestMessage(event.data)) return

    const request = event.data
    if (responses.has(request.requestId)) {
      const cached = responses.get(request.requestId)
      if (cached) respond(cached)
      return
    }
    if (responses.size >= 500) {
      respond({
        type: 'lychee_ai_runtime_response',
        requestId: request.requestId,
        ok: false,
        code: 'APP_HOST_REQUEST_LIMIT_REACHED',
        message: '请求数量已达上限，请重新打开应用。',
        error: { code: 'APP_HOST_REQUEST_LIMIT_REACHED', message: '请求数量已达上限，请重新打开应用。' },
      })
      return
    }
    responses.set(request.requestId, null)

    try {
      const result = await runRequest(request)
      const remaining = lycheeRuntimeRemainingBalance(result)
      if (remaining !== null) onBalanceUpdate?.(remaining)
      const response: LycheeRuntimeResponseMessage = {
        type: 'lychee_ai_runtime_response',
        requestId: request.requestId,
        ok: true,
        payload: result,
        result,
      }
      responses.set(request.requestId, response)
      respond(response)
    } catch (error) {
      const message = normalizeLycheeRuntimeError(error)
      const code = runtimeErrorCodeFromError(error, message, scope)
      const userError = toUserError(error, message)
      onError?.(error, message)
      const response: LycheeRuntimeResponseMessage = {
        type: 'lychee_ai_runtime_response',
        requestId: request.requestId,
        ok: false,
        code,
        error: {
          code,
          message,
          errorId: userError.errorId,
        },
        message,
        errorId: userError.errorId,
      }
      responses.set(request.requestId, response)
      respond(response)
    }
  }

  window.addEventListener('message', handleMessage)
  return () => {
    window.removeEventListener('message', handleMessage)
    responses.clear()
  }
}
