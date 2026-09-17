import { useEffect, useRef, useState } from 'react'
import type { AiWorkspaceProject } from '../../lib/aiWorkspaceApi'
import { fetchPostShare } from '../../lib/appSharingApi'
import { toUserError, type UserError } from '../../lib/userError'

export function workspaceSharePostId(project: AiWorkspaceProject) {
  const publication = project.publication
  return publication?.status === 'PUBLISHED' && publication.tool_id.trim()
    ? publication.post_public_id.trim()
    : ''
}

export function useWorkspaceAppShare(enabled: boolean) {
  const [state, setState] = useState<{ workspaceId: string; copying: boolean; copied: boolean; error: UserError | null }>({ workspaceId: '', copying: false, copied: false, error: null })
  const requestRef = useRef<AbortController | null>(null)
  useEffect(() => {
    setState({ workspaceId: '', copying: false, copied: false, error: null })
    return () => {
      requestRef.current?.abort()
      requestRef.current = null
    }
  }, [enabled])

  async function copyAppLink(project: AiWorkspaceProject) {
    const postId = workspaceSharePostId(project)
    if (!enabled || requestRef.current || !postId) return
    const workspaceId = project.workspace_id
    const request = new AbortController()
    requestRef.current = request
    setState({ workspaceId, copying: true, copied: false, error: null })
    try {
      const share = await fetchPostShare(postId, '/', { signal: request.signal })
      if (request.signal.aborted) return
      try {
        await navigator.clipboard.writeText(share.directUrl)
      } catch {
        throw new Error('复制失败，请允许浏览器访问剪贴板后重试。')
      }
      if (!request.signal.aborted) setState({ workspaceId, copying: false, copied: true, error: null })
    } catch (error) {
      if (!request.signal.aborted) setState({ workspaceId, copying: false, copied: false, error: toUserError(error, '应用链接复制失败，请稍后重试') })
    } finally {
      if (!request.signal.aborted) {
        requestRef.current = null
        setState((current) => ({ ...current, copying: false }))
      }
    }
  }

  return { ...state, copyAppLink }
}
