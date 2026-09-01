export const DEFAULT_USER_ERROR_MESSAGE = '操作失败，请稍后重试'
export const NETWORK_USER_ERROR_MESSAGE = '网络连接异常，请稍后重试'

export type UserError = {
  code: string
  message: string
  errorId: string | null
  status: number | null
}

type ApiErrorInput = UserError & {
  cause?: unknown
}

const unsafeMessagePatterns = [
  /https?:\/\//i,
  /\bwww\./i,
  /\b(?:[a-z0-9-]+\.)+(?:com|cn|net|org|io|dev|cloud|app)(?::\d+)?(?:[/\s]|$)/i,
  /\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b/,
  /\/api\/[A-Za-z0-9_?&=./%-]*/i,
  /(?:^|\s)\/[A-Za-z0-9_.~!$&'()*+,;=:@%/-]+/,
  /\b(?:GET|POST|PUT|PATCH|DELETE)\s+\/\S+/i,
  /\bHTTP\/?\d(?:\.\d)?\s+[45]\d{2}\b/i,
  /\b(?:status|status code|状态码)\s*[:=]?\s*[45]\d{2}\b/i,
  /\b(?:request|response)\.(?:data|body|config)\b/i,
  /\brequest failed with status code\b/i,
  /\b(?:axioserror|fetcherror|typeerror|referenceerror|syntaxerror)\b/i,
  /\b(?:psqlexception|sqlexception|postgresql|mysql|mongodb|redis)\b/i,
  /\b(?:stack trace|exception at|caused by:)\b/i,
  /\bat\s+[A-Za-z0-9_$.[\]<>]+\s*\([^)]*:\d+(?::\d+)?\)/,
  /(?:^|\s)[a-z]:\\/i,
  /\/(?:home|users|var|usr|opt|srv|etc)\//i,
  /<!doctype html|<html[\s>]/i,
  /[\[{]\s*"[A-Za-z0-9_]+"\s*:/,
  /^[A-Z][A-Z0-9_]{2,}$/,
  /^\s*[\[{][\s\S]*[\]}]\s*$/,
]

function readText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

export function normalizeErrorCode(value: unknown, fallback = 'UNKNOWN_ERROR') {
  const code = readText(value).toUpperCase()
  return /^[A-Z][A-Z0-9_]{1,79}$/.test(code) ? code : fallback
}

export function normalizeErrorId(value: unknown) {
  const errorId = readText(value)
  return /^[A-Za-z0-9][A-Za-z0-9_-]{5,95}$/.test(errorId) ? errorId : null
}

export function safeUserErrorMessage(value: unknown, fallback = DEFAULT_USER_ERROR_MESSAGE) {
  const message = readText(value).replace(/\s+/g, ' ')
  if (!message || message.length > 240) return fallback
  if (unsafeMessagePatterns.some((pattern) => pattern.test(message))) return fallback
  return message
}

export class ApiError extends Error {
  readonly code: string
  readonly errorId: string | null
  readonly status: number | null

  constructor(input: ApiErrorInput) {
    super(safeUserErrorMessage(input.message))
    this.name = 'ApiError'
    this.code = normalizeErrorCode(input.code)
    this.errorId = normalizeErrorId(input.errorId)
    this.status = typeof input.status === 'number' && Number.isFinite(input.status) ? input.status : null
    if (input.cause !== undefined) {
      Object.defineProperty(this, 'cause', {
        configurable: true,
        enumerable: false,
        value: input.cause,
      })
    }
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

export function getApiErrorCode(error: unknown) {
  return isApiError(error) ? error.code : ''
}

export function getApiErrorStatus(error: unknown) {
  return isApiError(error) ? error.status : null
}

function looksLikeNetworkError(error: unknown, message: string) {
  return error instanceof TypeError
    || /failed to fetch|networkerror|network request failed|load failed/i.test(message)
}

export function toUserError(error: unknown, fallback = DEFAULT_USER_ERROR_MESSAGE): UserError {
  if (isApiError(error)) {
    return {
      code: error.code,
      message: error.message,
      errorId: error.errorId,
      status: error.status,
    }
  }

  if (error && typeof error === 'object') {
    const record = error as Record<string, unknown>
    const rawMessage = readText(record.message)
    const errorId = normalizeErrorId(record.errorId ?? record.error_id)
    const rawCode = readText(record.code)
    const status = typeof record.status === 'number' && Number.isFinite(record.status) ? record.status : null
    if (rawMessage || rawCode || errorId || status !== null) {
      const networkError = normalizeErrorCode(rawCode, '') === 'NETWORK_ERROR'
        || looksLikeNetworkError(error, rawMessage)
      return {
        code: networkError ? 'NETWORK_ERROR' : normalizeErrorCode(rawCode, 'CLIENT_ERROR'),
        message: networkError ? NETWORK_USER_ERROR_MESSAGE : safeUserErrorMessage(rawMessage, fallback),
        errorId: networkError ? null : errorId,
        status,
      }
    }
  }

  const rawMessage = error instanceof Error ? error.message : readText(error)
  const networkError = looksLikeNetworkError(error, rawMessage)
  return {
    code: networkError ? 'NETWORK_ERROR' : 'CLIENT_ERROR',
    message: networkError
      ? NETWORK_USER_ERROR_MESSAGE
      : safeUserErrorMessage(rawMessage, fallback),
    errorId: null,
    status: null,
  }
}

export function createUserError(message: string, code = 'CLIENT_ERROR'): UserError {
  return {
    code: normalizeErrorCode(code, 'CLIENT_ERROR'),
    message: safeUserErrorMessage(message),
    errorId: null,
    status: null,
  }
}

export function logDevelopmentError(label: string, error: unknown, context?: Record<string, unknown>) {
  if (!import.meta.env.DEV) return
  console.error(label, context ?? {}, error)
}
