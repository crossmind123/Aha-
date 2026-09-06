import { commentPreviewText, type CommentNotificationContext } from '../../lib/notificationContext'
import './notifications.css'

export function NotificationCommentPreview({ context }: { context: CommentNotificationContext | null | undefined }) {
  if (!context) return null
  return (
    <p className={`aha-notification-comment-preview${context.preview_type === 'UNAVAILABLE' ? ' is-unavailable' : ''}`}>
      {commentPreviewText(context)}
    </p>
  )
}
