import { useEffect, useRef, useState } from 'react'
import { createAiToolAccessSession, type AiToolAccessSession } from '../../lib/appSharingApi'
import { currentAppPath } from '../../lib/appLinks'
import { toUserError, type UserError } from '../../lib/userError'

export function useWorkExperience(postId: string, toolId: string, userId: string | undefined, authReady: boolean, retry: number) {
  const [state, setState] = useState<{ session: AiToolAccessSession | null; loading: boolean; error: UserError | '' }>({ session: null, loading: false, error: '' })
  const requestRef = useRef<{ key: string; promise: Promise<AiToolAccessSession> } | null>(null)
  useEffect(() => {
    setState({ session: null, loading: false, error: '' })
    if (!authReady || !toolId || !userId) return
    let alive = true
    let appPath: string
    try { appPath = currentAppPath() } catch (error) {
      setState({ session: null, loading: false, error: toUserError(error) })
      return
    }
    setState({ session: null, loading: true, error: '' })
    const key = JSON.stringify([postId, toolId, userId, retry, appPath])
    const request = requestRef.current?.key === key ? requestRef.current : { key, promise: createAiToolAccessSession(toolId, appPath) }
    requestRef.current = request
    request.promise.then((session) => {
      if (alive) setState({ session, loading: false, error: '' })
    }).catch((error) => {
      if (alive) setState({ session: null, loading: false, error: toUserError(error, '体验会话创建失败，请稍后重试') })
    }).finally(() => {
      if (requestRef.current === request) requestRef.current = null
    })
    return () => { alive = false }
  }, [postId, toolId, userId, authReady, retry])
  return state
}
