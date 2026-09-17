import { Avatar } from '../../components/Avatar'
import { normalizeBackendDocumentUrl, type ApiNotification } from '../../lib/api'
import { notificationPostContext, notificationTimeLabel } from '../../lib/notificationContext'
import { NotificationCommentPreview } from './NotificationCommentPreview'

function isUserInteractionNotification(notification: ApiNotification) {
  return notification.type === 'POST_LIKED'
    || notification.type === 'POST_COMMENTED'
    || notification.type === 'COMMENT_LIKED'
    || notification.type === 'COMMENT_REPLIED'
    || notification.source_type === 'POST_LIKE'
    || notification.source_type === 'COMMENT_LIKE'
    || notification.source_type === 'COMMENT'
}

function notificationDisplayText(notification: ApiNotification, value: string | null | undefined, fallback: string) {
  const text = value?.trim() || fallback
  const isPostFavorite = notification.type === 'POST_LIKED' || notification.source_type === 'POST_LIKE'
  if (!isPostFavorite) return text
  return text.replace(/点赞/g, '收藏').replace(/获赞/g, '被收藏')
}

export function NotificationCard({ item, now, targetUrl, onOpen }: {
  item: ApiNotification
  now: number
  targetUrl: string
  onOpen: (item: ApiNotification) => void
}) {
  const userInteraction = isUserInteractionNotification(item)
  const actorName = item.actor?.nickname?.trim() || '用户'
  const actorAvatar = normalizeBackendDocumentUrl(item.actor?.avatar_url ?? null) ?? item.actor?.avatar_url ?? null
  const avatarUrl = userInteraction ? actorAvatar : '/favicon.svg'
  const primaryText = userInteraction
    ? notificationDisplayText(item, item.content, item.title || '新的互动')
    : notificationDisplayText(item, item.title, '新的通知')
  const postContext = notificationPostContext(item)
  const cover = normalizeBackendDocumentUrl(postContext?.post_cover_url)
  return (
    <article
      className={`${item.read ? '' : 'is-unread'}${targetUrl ? ' is-clickable' : ''}${userInteraction ? ' is-user-interaction' : ''}${cover ? ' has-work-cover' : ''}`}
      key={String(item.id)}
      role={targetUrl ? 'button' : undefined}
      tabIndex={targetUrl ? 0 : undefined}
      onClick={() => void onOpen(item)}
      onKeyDown={(event) => {
        if (!targetUrl || (event.key !== 'Enter' && event.key !== ' ')) return
        event.preventDefault()
        void onOpen(item)
      }}
    >
      <span className={`aha-notification-avatar ${userInteraction ? '' : 'is-official'}`}>
        <Avatar src={avatarUrl} name={userInteraction ? actorName : 'Aha'} className="aha-notification-avatar-image" />
        {!item.read ? <i className="aha-notification-dot" aria-hidden="true" /> : null}
      </span>
      <div className="aha-notification-copy">
        <strong>{primaryText}</strong>
        {!userInteraction ? (
          <p>{notificationDisplayText(item, item.content, '打开 Aha！灵光一现查看最新动态。')}</p>
        ) : null}
        <NotificationCommentPreview context={item.comment_context} />
        <time dateTime={item.created_at}>{notificationTimeLabel(item, now)}</time>
      </div>
      {cover ? <img className="aha-notification-work-cover" src={cover} alt={postContext?.post_title ? `${postContext.post_title}的封面` : '作品封面'} loading="lazy" /> : null}
    </article>
  )
}
