export type ApiNotificationType =
  | 'POST_LIKED'
  | 'POST_COMMENTED'
  | 'COMMENT_LIKED'
  | 'COMMENT_REPLIED'
  | 'FEEDBACK_PROCESSED'
  | 'AI_IMAGE_COMPLETED'
  | 'AI_IMAGE_FAILED'
  | 'QUICK_POST_DRAFT_AI_IMAGE_COMPLETED'
  | 'QUICK_POST_DRAFT_AI_IMAGE_FAILED'
  | 'HTML_DRAFT_COMPLETED'
  | 'HTML_DRAFT_FAILED'
export type ApiNotificationSourceType =
  | 'POST_LIKE'
  | 'COMMENT_LIKE'
  | 'COMMENT'
  | 'POST'
  | 'FEEDBACK'
  | 'AI_IMAGE_JOB'
  | 'QUICK_POST_DRAFT'
  | 'HTML_DRAFT_JOB'

export type ApiNotification = {
  display_time?: string | null
  post_context?: PostNotificationContext | null
  comment_context?: CommentNotificationContext | null
  id: string | number
  type: ApiNotificationType
  post_id: string | number | null
  postId?: string | number | null
  comment_id: string | number | null
  commentId?: string | number | null
  draft_id?: string | number | null
  draft_public_id?: string | null
  source_draft_id?: string | number | null
  source_type: ApiNotificationSourceType
  source_id: string | number | null
  source_public_id?: string | null
  target_url?: string | null
  targetUrl?: string | null
  metadata?: Record<string, unknown> | null
  feedback_id?: string | number | null
  title: string
  content: string
  read: boolean
  read_at: string | null
  created_at: string
  actor: {
    id: string | number
    nickname: string | null
    avatar_url: string | null
  } | null
  comment_body?: string | null
  comment_content?: string | null
  body?: string | null
  comment?: {
    body?: string | null
    content?: string | null
  } | null
}

export type PostNotificationContext = {
  post_id?: string | number | null
  post_public_id?: string | null
  post_title?: string | null
  post_cover_url?: string | null
}

export type CommentNotificationContext = PostNotificationContext & {
  comment_id?: string | number | null
  preview_type: 'TEXT' | 'IMAGE' | 'AI_TOOL' | 'UNAVAILABLE'
  preview_text?: string | null
}

export function notificationPostContext(notification: ApiNotification) {
  return notification.post_context ?? notification.comment_context ?? null
}

export function notificationPostId(notification: ApiNotification) {
  const publicId = notification.post_context?.post_public_id?.trim() || notification.comment_context?.post_public_id?.trim()
  const targetId = publicId || (notification.post_context?.post_id ?? notification.comment_context?.post_id ?? notification.post_id ?? notification.postId)
  return targetId == null ? '' : String(targetId)
}

export function notificationCommentQuery(notification: ApiNotification) {
  const commentId = notification.comment_context?.comment_id ?? notification.comment_id ?? notification.commentId
  return commentId == null ? '' : `?commentId=${encodeURIComponent(String(commentId))}`
}

export function notificationFallbackTargetUrl(notification: ApiNotification) {
  const postId = notificationPostId(notification)
  const workUrl = postId ? `/works/${encodeURIComponent(postId)}${notificationCommentQuery(notification)}` : ''
  if (notificationPostContext(notification) && workUrl) return workUrl
  const directUrl = notification.target_url ?? notification.targetUrl
  if (directUrl && directUrl.startsWith('/') && !directUrl.startsWith('//')) return directUrl
  return workUrl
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
