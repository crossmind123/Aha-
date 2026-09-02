import { useEffect, useState } from 'react'
import { Code2, X } from 'lucide-react'
import { fetchPostDetail } from '../../lib/api'
import { postConsumedLychee } from './commentWorkMetrics'

export type CommentImageAttachment = {
  id: string
  url: string
}

export type CommentWorkAttachment = {
  toolId: string
  postId: string
  title: string
  coverUrl: string | null
  galleryTag: string
  workUrl: string
  consumedLychee: number | null
  author: {
    nickname: string
    avatarUrl: string | null
    aiTreasureEngineer: boolean
  } | null
}

export function CommentAttachmentContent({
  images,
  work,
  unavailable,
}: {
  images: CommentImageAttachment[]
  work: CommentWorkAttachment | null
  unavailable: boolean
}) {
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)
  const [consumedLychee, setConsumedLychee] = useState<number | null | undefined>(work?.consumedLychee ?? undefined)

  useEffect(() => {
    if (!work) {
      setConsumedLychee(undefined)
      return undefined
    }
    if (work.consumedLychee !== null) {
      setConsumedLychee(work.consumedLychee)
      return undefined
    }
    if (!work.postId) {
      setConsumedLychee(null)
      return undefined
    }

    let active = true
    setConsumedLychee(undefined)
    fetchPostDetail(work.postId)
      .then((post) => {
        if (active) setConsumedLychee(postConsumedLychee(post))
      })
      .catch(() => {
        if (active) setConsumedLychee(null)
      })
    return () => {
      active = false
    }
  }, [work])

  return (
    <>
      {images.length ? (
        <div className={`aha-comment-image-grid count-${Math.min(images.length, 9)}`}>
          {images.map((image, index) => (
            <button type="button" key={image.id} onClick={() => setPreviewIndex(index)} aria-label={`查看评论图片 ${index + 1}`}>
              <img src={image.url} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      ) : null}
      {work ? (
        <a className="aha-comment-work-attachment" href={work.workUrl}>
          {work.coverUrl
            ? <img className="aha-comment-work-cover" src={work.coverUrl} alt="" loading="lazy" />
            : <span className="aha-comment-work-cover is-placeholder"><Code2 size={25} /></span>}
          <span className="aha-comment-work-info">
            <strong>{work.title}</strong>
            <small
              className="aha-comment-work-consumption"
              aria-label={`累计消耗 ${consumedLychee?.toLocaleString('zh-CN') ?? '未知'} 灵感`}
            >
              <img src="/inspiration.svg" alt="" aria-hidden="true" />
              <span className="aha-inspiration-number">{consumedLychee?.toLocaleString('zh-CN') ?? '--'}</span>
            </small>
          </span>
        </a>
      ) : null}
      {unavailable && !work ? <p className="aha-comment-work-unavailable">作品已不可用</p> : null}
      {previewIndex !== null && images[previewIndex] ? (
        <div className="aha-comment-image-viewer" role="dialog" aria-modal="true" aria-label="评论图片预览" onMouseDown={() => setPreviewIndex(null)}>
          <button type="button" onClick={() => setPreviewIndex(null)} aria-label="关闭"><X size={22} /></button>
          <img src={images[previewIndex].url} alt="" onMouseDown={(event) => event.stopPropagation()} />
        </div>
      ) : null}
    </>
  )
}
