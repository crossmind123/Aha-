import { apiFetch } from './api'
import { normalizeAppPath } from './appLinks'
import { toUserError } from './userError'

export type WorkspaceAppLaunch = {
  workspaceId: string
  toolId: string
  appPath: string
  renderUrl: string
  expiresAt: string
}

export async function openWorkspaceAsApp(workspaceId: string, options: { appPath?: string; signal?: AbortSignal } = {}): Promise<WorkspaceAppLaunch> {
  const query = options.appPath === undefined ? '' : `?${new URLSearchParams({ app_path: normalizeAppPath(options.appPath) })}`
  const value = await apiFetch(`/api/ai-workspaces/${encodeURIComponent(workspaceId)}/open-as-app${query}`, {
    method: 'POST',
    cache: 'no-store',
    signal: options.signal,
  }) as Record<string, unknown> | null
  const renderUrl = value?.render_url ?? value?.renderUrl
  if (typeof renderUrl !== 'string' || !renderUrl.trim()) throw new Error('应用打开地址暂不可用，请稍后重试')
  let url: URL
  try { url = new URL(renderUrl) } catch { throw new Error('应用打开地址暂不可用，请稍后重试') }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('应用打开地址暂不可用，请稍后重试')
  return {
    workspaceId: String(value?.workspace_id ?? value?.workspaceId ?? workspaceId),
    toolId: String(value?.tool_id ?? value?.toolId ?? ''),
    appPath: String(value?.app_path ?? value?.appPath ?? options.appPath ?? '/'),
    // Keep the server's full address, including its temporary access credentials.
    renderUrl,
    expiresAt: String(value?.expires_at ?? value?.expiresAt ?? ''),
  }
}

export function workspaceAppLaunchError(error: unknown) {
  const normalized = toUserError(error, '应用打开失败，请稍后重试')
  const fallbackMessages: Record<string, string> = {
    AI_WORKSPACE_NOT_FOUND: '工作区不存在',
    AI_WORKSPACE_APP_NOT_PUBLISHED: '请先发布应用后再打开',
    APP_PATH_INVALID: '子页面地址无效',
  }
  const genericMessages = ['操作失败，请稍后重试', '应用打开失败，请稍后重试', '请求的内容不存在', '数据状态已变化，请刷新后重试']
  if (genericMessages.includes(normalized.message) && fallbackMessages[normalized.code]) {
    return { ...normalized, message: fallbackMessages[normalized.code] }
  }
  return normalized
}
