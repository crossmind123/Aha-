import { useEffect, useRef } from 'react'
import { Code2 } from 'lucide-react'
import { runAiToolRuntimeChat, runAiToolRuntimeImage } from '../../lib/aiWorkspaceApi'
import { bindLycheeAiRuntimeBridge, isLycheeRuntimeAuthError, lycheeRuntimePayloadWithRequestId, type LycheeRuntimeRequestMessage } from '../../lib/aiRuntimeBridge'
import { bindLycheeDbBridge } from '../../lib/lycheeDbBridge'
import { bindAppRouteBridge } from '../../lib/appRouteBridge'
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
  className = 'aha-work-frame',
}: {
  src: string
  title: string
  contentType: string
  toolId: string
  canUseRuntime: boolean
  showNotice: ShowNotice
  refreshCurrentUser: () => void
  className?: string
}) {
  const frameRef = useRef<HTMLIFrameElement | null>(null)
  const frameSrc = new URL(src, window.location.origin).href

  useEffect(() => {
    const iframe = frameRef.current
    if (!iframe || !frameSrc || !toolId) return undefined
    return bindLycheeAiRuntimeBridge({
      iframe,
      previewUrl: frameSrc,
      scope: 'tool',
      runRequest: async (request) => {
        if (!canUseRuntime) throw new Error('UNAUTHORIZED')
        const payload = aiToolRuntimePayload(request)
        return request.capability === 'image'
          ? await runAiToolRuntimeImage(toolId, payload)
          : await runAiToolRuntimeChat(toolId, payload)
      },
      onBalanceUpdate: refreshCurrentUser,
      onError: (error, message) => {
        const userError = toUserError(error, 'AI 请求失败，请稍后重试')
        if (isLycheeRuntimeAuthError(error)) {
          showNotice({ ...userError, message: '请先登录后再使用 AI。' }, 'error')
        } else if (message === '余额不足') {
          showNotice({ ...userError, message: '余额不足' }, 'error')
        }
      },
    })
  }, [canUseRuntime, frameSrc, refreshCurrentUser, showNotice, toolId])

  useEffect(() => {
    const iframe = frameRef.current
    if (!iframe || contentType !== 'AI_TOOL' || !frameSrc || !toolId) return undefined
    return bindLycheeDbBridge({
      iframe,
      renderUrl: frameSrc,
      mode: { kind: 'tool', toolId },
    })
  }, [contentType, frameSrc, toolId])

  useEffect(() => {
    const iframe = frameRef.current
    if (!iframe || contentType !== 'AI_TOOL' || !frameSrc) return
    return bindAppRouteBridge(iframe, frameSrc)
  }, [contentType, frameSrc])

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
      src={frameSrc}
    />
  )
}
