import { ThumbsUp } from 'lucide-react'
import { CommentAttachmentContent, type CommentImageAttachment, type CommentWorkAttachment } from './CommentAttachmentContent'
import { WorkCommentComposer, type WorkCommentSubmitInput } from './WorkCommentComposer'

export type WorkComment = {
  id: string
  authorId: string | null
  author: string
  authorAvatarUrl: string | null
  body: string
  date: string
  likes: number
  likedByMe: boolean
  parentId: string | null
  replyToNickname: string | null
  images: CommentImageAttachment[]
  attachedWork: CommentWorkAttachment | null
  attachedWorkUnavailable: boolean
  replies: WorkComment[]
}

type CommentUser = {
  name: string
  avatarUrl: string | null
} | null

type Props = {
  comment: WorkComment
  activeReplyId?: string
  commentLikeBusyIds?: Set<string>
  currentUser?: CommentUser
  depth?: number
  highlightedCommentId?: string
  onNotice: (message: string) => void
  onOpenReply?: (comment: WorkComment) => void
  onSubmitReply?: (comment: WorkComment, input: WorkCommentSubmitInput) => Promise<boolean>
  onToggleLike?: (comment: WorkComment) => void
}

function Avatar({ src, name }: { src?: string | null; name: string }) {
  if (src) return <img className="aha-avatar" src={src} alt="" />
  return <span className="aha-avatar">{name.trim().slice(0, 1).toUpperCase() || 'A'}</span>
}

function numberLabel(value: number) {
  if (value >= 10000) return `${(value / 10000).toFixed(value >= 100000 ? 0 : 1)}万`
  return String(value)
}

export function WorkCommentItem({
  comment,
  activeReplyId = '',
  commentLikeBusyIds,
  currentUser,
  depth = 0,
  highlightedCommentId = '',
  onNotice,
  onOpenReply,
  onSubmitReply,
  onToggleLike,
}: Props) {
  const targetReplyIndex = comment.replies.findIndex((reply) => reply.id === highlightedCommentId)
  const visibleReplyCount = Math.max(3, targetReplyIndex + 1)
  const visibleReplies = depth >= 2 ? [] : comment.replies.slice(0, visibleReplyCount)
  const replyActive = activeReplyId === comment.id
  const likeBusy = commentLikeBusyIds?.has(comment.id) ?? false
  const isHighlighted = comment.id === highlightedCommentId

  return (
    <article id={`comment-${comment.id}`} className={`aha-comment${depth ? ' is-reply' : ''}${isHighlighted ? ' is-highlighted' : ''}`}>
      <Avatar src={comment.authorAvatarUrl} name={comment.author} />
      <div>
        <header>
          <strong>{comment.author}</strong>
        </header>
        {comment.body ? <p>{comment.body}</p> : null}
        <CommentAttachmentContent
          images={comment.images}
          work={comment.attachedWork}
          unavailable={comment.attachedWorkUnavailable}
        />
        <footer className="aha-comment-actions">
          <span>{comment.date}</span>
          <button
            className={comment.likedByMe ? 'is-active' : ''}
            type="button"
            aria-label="点赞"
            disabled={likeBusy}
            onClick={() => onToggleLike?.(comment)}
          >
            <ThumbsUp size={14} />
            <span>{numberLabel(comment.likes)}</span>
          </button>
          <button className="aha-reply-trigger" type="button" onClick={() => onOpenReply?.(comment)}>回复</button>
        </footer>
        {replyActive && currentUser ? (
          <WorkCommentComposer
            autoFocus
            className="aha-inline-reply"
            currentUser={currentUser}
            placeholder={`回复 ${comment.author}`}
            onEmpty={() => onNotice('请输入文字或添加附件')}
            onNotice={onNotice}
            onSubmit={(input) => onSubmitReply?.(comment, input) ?? Promise.resolve(false)}
          />
        ) : null}
        {visibleReplies.length ? (
          <div className="aha-replies">
            {visibleReplies.map((reply) => (
              <WorkCommentItem
                activeReplyId={activeReplyId}
                comment={reply}
                commentLikeBusyIds={commentLikeBusyIds}
                currentUser={currentUser}
                depth={depth + 1}
                highlightedCommentId={highlightedCommentId}
                key={reply.id}
                onNotice={onNotice}
                onOpenReply={onOpenReply}
                onSubmitReply={onSubmitReply}
                onToggleLike={onToggleLike}
              />
            ))}
            {comment.replies.length > visibleReplies.length ? (
              <button className="aha-replies-more" type="button">
                共{comment.replies.length}条回复，点击查看
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  )
}
