import { apiFetch } from './api'
import { normalizeAppPath, publishedRenderUrlForPath, validatePublishedRenderUrl, validateShareUrl } from './appLinks'

export type AiToolAccessSession = {
  toolId: string
  usageSessionId: string
  appPath: string
  renderUrl: string
  expiresAt: string
}

export type PublishedAppDetail = {
  toolId: string
  title: string
  postPublicId: string
  renderUrl: string
}

function readString(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

export async function fetchPublishedAppDetail(toolId: string, options: { signal?: AbortSignal } = {}): Promise<PublishedAppDetail> {
  const payload = await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}`, {
    auth: 'optional',
    cache: 'no-store',
    signal: options.signal,
  })
  if (!isRecord(payload)) throw new Error('应用信息暂不可用')
  const value = payload
  const responseToolId = readString(value.tool_id ?? value.toolId) || toolId
  if (responseToolId !== toolId) throw new Error('应用信息暂不可用')
  return {
    toolId,
    title: readString(value.title) || 'Aha！应用',
    postPublicId: readString(value.post_public_id ?? value.postPublicId),
    renderUrl: readString(value.render_url ?? value.renderUrl),
  }
}

export function anonymousPublishedAppRenderUrl(detail: PublishedAppDetail, appPath = '/') {
  return publishedRenderUrlForPath(detail.renderUrl, detail.toolId, appPath)
}

export async function createAiToolAccessSession(
  toolId: string,
  appPath = '/',
  options: { signal?: AbortSignal } = {},
): Promise<AiToolAccessSession> {
  const query = new URLSearchParams({ app_path: normalizeAppPath(appPath) })
  const payload = await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}/access/session?${query}`, {
    method: 'POST',
    cache: 'no-store',
    signal: options.signal,
  })
  if (!isRecord(payload)) throw new Error('应用访问暂不可用')
  const value = payload
  const session = {
    toolId,
    usageSessionId: readString(value.usage_session_id ?? value.usageSessionId),
    appPath: normalizeAppPath(value.app_path ?? value.appPath ?? appPath),
    renderUrl: validatePublishedRenderUrl(value.render_url ?? value.renderUrl, toolId),
    expiresAt: readString(value.expires_at ?? value.expiresAt),
  }
  if (!session.usageSessionId) throw new Error('应用访问暂不可用')
  return session
}

export async function fetchPostShare(postId: string, appPath = '/', options: { signal?: AbortSignal } = {}) {
  const query = new URLSearchParams({ app_path: normalizeAppPath(appPath) })
  const value = await apiFetch(`/api/posts/${encodeURIComponent(postId)}/share?${query}`, { auth: 'optional', cache: 'no-store', signal: options.signal }) as Record<string, string>
  return {
    shareUrl: validateShareUrl(value.share_url ?? value.shareUrl),
    directUrl: validateShareUrl(value.direct_url ?? value.directUrl),
    workUrl: validateShareUrl(value.work_url ?? value.workUrl),
  }
}
