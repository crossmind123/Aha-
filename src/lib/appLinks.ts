const reservedParameters = ['access_token', 'usage_session_id', 'share_id', 'shareId', 'app_path']

export function normalizeAppPath(value: unknown): string {
  if (value === null || value === undefined || value === '') return '/'
  if (typeof value !== 'string' || value.length > 2048 || !value.startsWith('/') || value.startsWith('//')) throw new Error('应用页面地址无效')
  let decoded = value
  for (let i = 0; i < 4; i += 1) {
    if (/[\\\u0000-\u001f\u007f]/.test(decoded) || decoded.startsWith('//') || decoded.split(/[/?#]/).some((part) => part === '..' || part === '.')) throw new Error('应用页面地址无效')
    let next: string
    try { next = decodeURIComponent(decoded) } catch { throw new Error('应用页面地址无效') }
    if (next === decoded) break
    decoded = next
    if (i === 3) throw new Error('应用页面地址无效')
  }
  const url = new URL(value, 'https://app.invalid')
  if (url.origin !== 'https://app.invalid') throw new Error('应用页面地址无效')
  reservedParameters.forEach((key) => url.searchParams.delete(key))
  return `${url.pathname}${url.search}${url.hash}`
}

export function currentAppPath() {
  return normalizeAppPath(new URLSearchParams(window.location.search).get('app_path'))
}

export function buildFullscreenAppPath(toolId: string, appPath: unknown = '/') {
  const normalizedToolId = toolId.trim()
  if (!normalizedToolId) throw new Error('应用标识无效')
  const query = new URLSearchParams()
  query.set('app_path', normalizeAppPath(appPath))
  return `/apps/${encodeURIComponent(normalizedToolId)}?${query}`
}

export function buildWorkAppPath(postId: string, appPath: unknown = '/') {
  const normalizedPostId = postId.trim()
  if (!normalizedPostId) throw new Error('作品标识无效')
  const query = new URLSearchParams()
  query.set('app_path', normalizeAppPath(appPath))
  return `/works/${encodeURIComponent(normalizedPostId)}?${query}`
}

export function validatePublishedRenderUrl(value: unknown, toolId: string) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('应用打开地址暂不可用')
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error('应用打开地址暂不可用')
  }
  const expectedHost = `${toolId.trim().toLowerCase()}.apps.aha-idea.com`
  if (url.protocol !== 'https:' || url.username || url.password || url.hostname.toLowerCase() !== expectedHost) {
    throw new Error('应用打开地址暂不可用')
  }
  return url.href
}

export function publishedRenderUrlForPath(renderUrl: unknown, toolId: string, appPath: unknown = '/') {
  const baseUrl = new URL(validatePublishedRenderUrl(renderUrl, toolId))
  const path = normalizeAppPath(appPath)
  return new URL(path, `${baseUrl.origin}/`).href
}

export function validateShareUrl(value: unknown): string {
  if (typeof value !== 'string' || !value) throw new Error('分享链接暂不可用')
  const url = new URL(value)
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || reservedParameters.slice(0, 4).some((key) => url.searchParams.has(key))) throw new Error('分享链接暂不可用')
  return url.href
}
