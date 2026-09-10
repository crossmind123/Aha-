import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import { AhaToast, type AhaToastKind } from '../../AhaToast'
import { UserErrorMeta } from '../../components/UserErrorMeta'
import { anonymousPublishedAppRenderUrl, createAiToolAccessSession, fetchPublishedAppDetail, type PublishedAppDetail } from '../../lib/appSharingApi'
import { buildFullscreenAppPath, buildWorkAppPath, currentAppPath } from '../../lib/appLinks'
import { toUserError, type UserError } from '../../lib/userError'
import { WorkPreviewFrame } from './WorkPreviewFrame'
import './fullscreen-app.css'

type FullscreenAppState = {
  detail: PublishedAppDetail | null
  renderUrl: string
  loadKey: string
  loading: boolean
  error: UserError | null
}

function fullscreenAppError(error: unknown) {
  const normalized = toUserError(error, '应用暂时无法打开')
  if (normalized.status === 401) return { ...normalized, message: '登录后可继续打开这个应用。' }
  if (normalized.status === 402 || normalized.code === 'WORK_ACCESS_PURCHASE_REQUIRED') return { ...normalized, message: '请先前往作品页解锁这个应用。' }
  if (normalized.status === 403) return { ...normalized, message: '当前账号不能访问这个应用。' }
  if (normalized.status === 404) return { ...normalized, message: '这个应用不存在。' }
  if (normalized.status === 410) return { ...normalized, message: '这个应用已经下线。' }
  return normalized
}

export function FullscreenAppPage({
  toolId,
  currentUserId,
  authReady,
  onLoginRequired,
  onNavigate,
  refreshCurrentUser,
}: {
  toolId: string
  currentUserId?: string
  authReady: boolean
  onLoginRequired: (returnPath: string) => void
  onNavigate: (path: string) => void
  refreshCurrentUser: () => void
}) {
  const [retry, setRetry] = useState(0)
  const loadKey = JSON.stringify([toolId, currentUserId ?? 'guest', retry])
  const [state, setState] = useState<FullscreenAppState>({ detail: null, renderUrl: '', loadKey: '', loading: true, error: null })
  const [notice, setNotice] = useState<{ error: string | UserError; kind: AhaToastKind } | null>(null)

  const returnPath = useCallback(() => buildFullscreenAppPath(toolId, currentAppPath()), [toolId])
  const requestLogin = useCallback(() => onLoginRequired(returnPath()), [onLoginRequired, returnPath])
  const openWork = useCallback(() => {
    if (!state.detail?.postPublicId) {
      setNotice({ error: '作品入口暂不可用，请稍后重试', kind: 'error' })
      return
    }
    onNavigate(buildWorkAppPath(state.detail.postPublicId, currentAppPath()))
  }, [onNavigate, state.detail])

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), 5_000)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    if (!authReady) return undefined
    let alive = true
    const controller = new AbortController()
    let appPath: string
    try {
      appPath = currentAppPath()
    } catch (error) {
      setState({ detail: null, renderUrl: '', loadKey, loading: false, error: fullscreenAppError(error) })
      return undefined
    }
    setState((current) => ({ ...current, renderUrl: '', loading: true, error: null }))
    void fetchPublishedAppDetail(toolId, { signal: controller.signal })
      .then(async (detail) => {
        if (!alive) return
        setState((current) => ({ ...current, detail, loadKey }))
        const renderUrl = currentUserId
          ? (await createAiToolAccessSession(toolId, appPath, { signal: controller.signal })).renderUrl
          : anonymousPublishedAppRenderUrl(detail, appPath)
        if (!alive) return
        setState({ detail, renderUrl, loadKey, loading: false, error: null })
        document.title = `${detail.title} - Aha！灵光一现`
      })
      .catch((error) => {
        if (!alive) return
        setState((current) => ({ ...current, renderUrl: '', loadKey, loading: false, error: fullscreenAppError(error) }))
      })
    return () => {
      alive = false
      controller.abort()
    }
  }, [authReady, currentUserId, loadKey, retry, toolId])

  const currentState = state.loadKey === loadKey ? state : { ...state, renderUrl: '', loading: true, error: null }
  const error = currentState.error
  const canRetry = error?.code === 'NETWORK_ERROR' || error?.code === 'REQUEST_TIMEOUT' || (typeof error?.status === 'number' && error.status >= 500)
  return (
    <main className="aha-fullscreen-app">
      {notice ? <AhaToast kind={notice.kind} error={notice.error} /> : null}
      {currentState.loading ? (
        <div className="aha-fullscreen-app-state" role="status">
          <Loader2 className="is-spinning" size={30} />
          <strong>正在打开应用</strong>
        </div>
      ) : error ? (
        <div className="aha-fullscreen-app-state is-error" role="alert">
          <AlertCircle size={30} />
          <strong>{error.message}</strong>
          <UserErrorMeta errorId={error.errorId} />
          <div className="aha-fullscreen-app-actions">
            {error.status === 401 ? <button type="button" onClick={requestLogin}>登录</button> : null}
            {error.status === 402 || error.code === 'WORK_ACCESS_PURCHASE_REQUIRED' ? <button type="button" onClick={openWork}>前往作品页</button> : null}
            {canRetry ? <button type="button" onClick={() => setRetry((value) => value + 1)}>重新加载</button> : null}
          </div>
        </div>
      ) : currentState.renderUrl ? (
        <WorkPreviewFrame
          className="aha-fullscreen-app-frame"
          src={currentState.renderUrl}
          title={`${currentState.detail?.title ?? 'Aha！应用'} 应用内容`}
          contentType="AI_TOOL"
          toolId={toolId}
          canUseRuntime={Boolean(currentUserId)}
          showNotice={(message, kind = 'status') => setNotice({ error: message, kind })}
          refreshCurrentUser={refreshCurrentUser}
          onAuthenticationRequired={requestLogin}
          onAccessRequired={openWork}
          onSessionInvalid={() => setRetry((value) => value + 1)}
        />
      ) : null}
    </main>
  )
}
