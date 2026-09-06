import { apiFetch } from './api'
import { normalizeAppPath, validateShareUrl } from './appLinks'

export type AiToolAccessSession = {
  toolId: string
  usageSessionId: string
  appPath: string
  renderUrl: string
  expiresAt: string
}

export async function createAiToolAccessSession(toolId: string, appPath = '/'): Promise<AiToolAccessSession> {
  const query = new URLSearchParams({ app_path: normalizeAppPath(appPath) })
  const value = await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}/access/session?${query}`, { method: 'POST' }) as Record<string, string>
  const session = {
    toolId,
    usageSessionId: value.usage_session_id ?? value.usageSessionId,
    appPath: normalizeAppPath(value.app_path ?? value.appPath ?? appPath),
    renderUrl: value.render_url ?? value.renderUrl,
    expiresAt: value.expires_at ?? value.expiresAt,
  }
  if (!session.renderUrl || !session.usageSessionId) throw new Error('应用访问暂不可用')
  return session
}

export async function fetchPostShare(postId: string, appPath = '/') {
  const query = new URLSearchParams({ app_path: normalizeAppPath(appPath) })
  const value = await apiFetch(`/api/posts/${encodeURIComponent(postId)}/share?${query}`, { auth: 'optional', cache: 'no-store' }) as Record<string, string>
  return {
    shareUrl: validateShareUrl(value.share_url ?? value.shareUrl),
    directUrl: validateShareUrl(value.direct_url ?? value.directUrl),
    workUrl: validateShareUrl(value.work_url ?? value.workUrl),
  }
}
