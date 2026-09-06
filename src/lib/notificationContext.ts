import type { ApiNotification } from './api'

export type CommentNotificationContext = {
  post_id?: string | number | null
  post_public_id?: string | null
  post_title?: string | null
  post_cover_url?: string | null
  comment_id?: string | number | null
  preview_type: 'TEXT' | 'IMAGE' | 'AI_TOOL' | 'UNAVAILABLE'
  preview_text?: string | null
}

export function notificationTimeLabel(notification: ApiNotification, now = Date.now()) {
  const raw = notification.created_at || notification.display_time
  if (!raw) return ''
  // Backend timestamps without an offset use China Standard Time.
  const timestamp = /(?:Z|[+-]\d\d:\d\d)$/.test(raw) ? raw : `${raw.replace(' ', 'T')}+08:00`
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''
  const elapsed = Math.max(0, now - date.getTime())
  if (elapsed < 60_000) return '刚刚'
  if (elapsed < 3_600_000) return `${Math.floor(elapsed / 60_000)}分钟前`
  if (elapsed < 86_400_000) return `${Math.floor(elapsed / 3_600_000)}小时前`
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

export function commentPreviewText(context: CommentNotificationContext) {
  switch (context.preview_type) {
    case 'TEXT': {
      const text = (context.preview_text ?? '').replace(/\s+/g, ' ').trim()
      const characters = Array.from(text)
      return characters.length > 60 ? `${characters.slice(0, 60).join('')}…` : text
    }
    case 'IMAGE': return '评论了图片'
    case 'AI_TOOL': return '评论了一个应用'
    default: return '评论内容不可用'
  }
}
