import { getApiErrorCode, getApiErrorStatus } from './userError'
import { bindLycheeAiRuntimeBridge, type LycheeRuntimeBridgeOptions } from './aiRuntimeBridge'
import { bindLycheeDbBridge } from './lycheeDbBridge'
import { bindAppRouteBridge } from './appRouteBridge'

type PublishedAppAccessCode = 'WORK_ACCESS_SESSION_INVALID' | 'WORK_ACCESS_PURCHASE_REQUIRED'

type PublishedAppHostOptions = {
  iframe: HTMLIFrameElement
  renderUrl: string
  toolId: string
  runAiRequest: LycheeRuntimeBridgeOptions['runRequest']
  onBalanceUpdate?: (balance: number) => void
  onAuthenticationRequired?: () => void
  onAccessRequired?: () => void
  onSessionInvalid?: () => void | Promise<void>
  onError?: (error: unknown, message?: string) => void
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function isAuthenticationError(error: unknown) {
  const code = getApiErrorCode(error)
  const status = getApiErrorStatus(error)
  const message = error instanceof Error ? error.message : String(error)
  return status === 401 || code === 'UNAUTHORIZED' || message.includes('UNAUTHORIZED')
}

function accessCode(value: unknown): PublishedAppAccessCode | '' {
  if (!isRecord(value) || value.type !== 'lychee_app_access_required') return ''
  if (value.code === 'WORK_ACCESS_SESSION_INVALID' || value.code === 'WORK_ACCESS_PURCHASE_REQUIRED') return value.code
  return ''
}

export function bindPublishedAppHost({
  iframe,
  renderUrl,
  toolId,
  runAiRequest,
  onBalanceUpdate,
  onAuthenticationRequired,
  onAccessRequired,
  onSessionInvalid,
  onError,
}: PublishedAppHostOptions) {
  const expectedOrigin = new URL(renderUrl, window.location.href).origin
  let authRequested = false
  let renewalPromise: Promise<void> | null = null
  let lastRenewalAt = 0

  function handleRuntimeError(error: unknown, message?: string) {
    if (!authRequested && isAuthenticationError(error)) {
      authRequested = true
      onAuthenticationRequired?.()
    }
    onError?.(error, message)
  }

  const cleanupAi = bindLycheeAiRuntimeBridge({
    iframe,
    previewUrl: renderUrl,
    scope: 'tool',
    runRequest: runAiRequest,
    onBalanceUpdate,
    onError: handleRuntimeError,
  })
  const cleanupDb = bindLycheeDbBridge({
    iframe,
    renderUrl,
    mode: { kind: 'tool', toolId },
    onError: handleRuntimeError,
  })
  const cleanupRoute = bindAppRouteBridge(iframe, renderUrl)

  function handleAccessMessage(event: MessageEvent) {
    if (event.source !== iframe.contentWindow || event.origin !== expectedOrigin) return
    const code = accessCode(event.data)
    if (!code) return
    if (code === 'WORK_ACCESS_PURCHASE_REQUIRED') {
      onAccessRequired?.()
      return
    }
    if (!onSessionInvalid || renewalPromise || Date.now() - lastRenewalAt < 3_000) return
    lastRenewalAt = Date.now()
    renewalPromise = Promise.resolve(onSessionInvalid())
      .catch((error) => onError?.(error, '应用会话刷新失败'))
      .finally(() => {
        renewalPromise = null
      })
  }

  window.addEventListener('message', handleAccessMessage)
  return () => {
    window.removeEventListener('message', handleAccessMessage)
    cleanupRoute()
    cleanupDb()
    cleanupAi()
  }
}
