import { useEffect, useRef } from 'react'
import { Code2 } from 'lucide-react'
import { runAiToolRuntimeChat, runAiToolRuntimeImage } from '../../lib/aiWorkspaceApi'
import { isLycheeRuntimeAuthError, lycheeRuntimePayloadWithRequestId, type LycheeRuntimeRequestMessage } from '../../lib/aiRuntimeBridge'
import { bindPublishedAppHost } from '../../lib/publishedAppHost'
import { toUserError, type UserError } from '../../lib/userError'
import type { AhaToastKind } from '../../AhaToast'
type ShowNotice = (notice: string | UserError, kind?: AhaToastKind) => void

function workFrameSandbox(src: string) {
  return [
    'allow-scripts',
    new URL(src).origin !== window.location.origin && new URL(src).hostname.endsWith('.apps.aha-idea.com') ? 'allow-same-origin' : '',
    'allow-forms',
    'allow-popups',
    'allow-popups-to-escape-sandbox',
    'allow-downloads',
    'allow-modals',
    'allow-pointer-lock',
    'allow-orientation-lock',
    'allow-presentation',
  ].filter(Boolean).join(' ')
}

function aiToolRuntimePayload(request: LycheeRuntimeRequestMessage) {
  const payload = lycheeRuntimePayloadWithRequestId(request)
  delete payload.toolId
  delete payload.tool_id
  delete payload.requestId
  delete payload.request_id
  payload.request_id = typeof globalThis.crypto?.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : `app-host-${Date.now()}-${Math.random().toString(36).slice(2)}`
  return payload
}

export function WorkPreviewFrame({
  src,
  title,
  contentType,
  toolId,
  canUseRuntime,
  showNotice,
  refreshCurrentUser,
  onAuthenticationRequired,
  onAccessRequired,
  onSessionInvalid,
  className = 'aha-work-frame',
}: {
  src: string
  title: string
  contentType: string
  toolId: string
  canUseRuntime: boolean
  showNotice: ShowNotice
  refreshCurrentUser: () => void
  onAuthenticationRequired?: () => void
  onAccessRequired?: () => void
  onSessionInvalid?: () => void | Promise<void>
  className?: string
}) {
  const frameRef = useRef<HTMLIFrameElement | null>(null)
  const callbacksRef = useRef({ showNotice, refreshCurrentUser, onAuthenticationRequired, onAccessRequired, onSessionInvalid })
  callbacksRef.current = { showNotice, refreshCurrentUser, onAuthenticationRequired, onAccessRequired, onSessionInvalid }
  const frameSrc = new URL(src, window.location.origin).href

  useEffect(() => {
    const iframe = frameRef.current
    if (!iframe || !frameSrc) return undefined
    const destroy = contentType === 'AI_TOOL' && toolId
      ? bindPublishedAppHost({
          iframe,
          renderUrl: frameSrc,
          toolId,
          runAiRequest: async (request) => {
            if (!canUseRuntime) throw new Error('UNAUTHORIZED')
            const payload = aiToolRuntimePayload(request)
            return request.capability === 'image'
              ? await runAiToolRuntimeImage(toolId, payload, { timeoutMs: 150_000 })
              : await runAiToolRuntimeChat(toolId, payload, { timeoutMs: 150_000 })
          },
          onBalanceUpdate: () => callbacksRef.current.refreshCurrentUser(),
          onAuthenticationRequired: () => callbacksRef.current.onAuthenticationRequired?.(),
          onAccessRequired: () => callbacksRef.current.onAccessRequired?.(),
          onSessionInvalid: () => callbacksRef.current.onSessionInvalid?.(),
          onError: (error, message) => {
            const userError = toUserError(error, '应用请求失败，请稍后重试')
            if (isLycheeRuntimeAuthError(error)) {
              callbacksRef.current.showNotice({ ...userError, message: '请先登录后再使用 AI。' }, 'error')
            } else if (message === '余额不足') {
              callbacksRef.current.showNotice({ ...userError, message: '余额不足' }, 'error')
            }
          },
        })
      : () => undefined
    if (iframe.src !== frameSrc) iframe.src = frameSrc
    return destroy
  }, [canUseRuntime, contentType, frameSrc, toolId])

  if (!src) {
    return (
      <div className="aha-frame-empty">
        <Code2 size={42} />
        <span>这个作品暂时没有可预览的网页内容。</span>
      </div>
    )
  }

  return (
    <iframe
      ref={frameRef}
      className={className}
      title={title}
      allow="fullscreen; autoplay; clipboard-read; clipboard-write; gamepad; accelerometer; gyroscope; magnetometer; xr-spatial-tracking"
      allowFullScreen
      sandbox={workFrameSandbox(frameSrc)}
    />
  )
}
