import { useEffect, useRef, useState } from 'react'
import { anonymousPublishedAppRenderUrl, createAiToolAccessSession, fetchPublishedAppDetail, type AiToolAccessSession } from '../../lib/appSharingApi'
import { currentAppPath } from '../../lib/appLinks'
import { toUserError, type UserError } from '../../lib/userError'

export function useWorkExperience(postId: string, toolId: string, userId: string | undefined, authReady: boolean, retry: number) {
  const accessKey = JSON.stringify([postId, toolId, userId ?? 'guest', retry])
  const [state, setState] = useState<{ key: string; session: AiToolAccessSession | null; renderUrl: string; loading: boolean; error: UserError | '' }>({ key: '', session: null, renderUrl: '', loading: false, error: '' })
  const requestRef = useRef<{ key: string; promise: Promise<{ session: AiToolAccessSession | null; renderUrl: string }> } | null>(null)
  useEffect(() => {
    setState({ key: '', session: null, renderUrl: '', loading: false, error: '' })
    if (!authReady || !toolId) return
    let alive = true
    let appPath: string
    try { appPath = currentAppPath() } catch (error) {
      setState({ key: accessKey, session: null, renderUrl: '', loading: false, error: toUserError(error) })
      return
    }
    setState({ key: '', session: null, renderUrl: '', loading: true, error: '' })
    const key = JSON.stringify([postId, toolId, userId, retry, appPath])
    let request = requestRef.current?.key === key ? requestRef.current : null
    if (!request) {
      const promise = userId
        ? createAiToolAccessSession(toolId, appPath).then((session) => ({ session, renderUrl: session.renderUrl }))
        : fetchPublishedAppDetail(toolId).then((detail) => ({ session: null, renderUrl: anonymousPublishedAppRenderUrl(detail, appPath) }))
      request = { key, promise }
    }
    requestRef.current = request
    request.promise.then((result) => {
      if (alive) setState({ key: accessKey, ...result, loading: false, error: '' })
    }).catch((error) => {
      if (alive) setState({ key: accessKey, session: null, renderUrl: '', loading: false, error: toUserError(error, '应用打开失败，请稍后重试') })
    }).finally(() => {
      if (requestRef.current === request) requestRef.current = null
    })
    return () => { alive = false }
  }, [accessKey, postId, toolId, userId, authReady, retry])
  return state.key === accessKey
    ? state
    : { ...state, session: null, renderUrl: '', loading: Boolean(authReady && toolId), error: '' as const }
}
