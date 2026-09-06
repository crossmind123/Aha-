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

export function validateShareUrl(value: unknown): string {
  if (typeof value !== 'string' || !value) throw new Error('分享链接暂不可用')
  const url = new URL(value)
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || reservedParameters.slice(0, 4).some((key) => url.searchParams.has(key))) throw new Error('分享链接暂不可用')
  return url.href
}
