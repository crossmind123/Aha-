import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { Folder, ImagePlus, Loader2, X } from 'lucide-react'
import { normalizeBackendDocumentUrl, postRouteId, type ApiPost } from '../../lib/api'
import { fetchCommentWorks } from '../../lib/galleryApi'
import { toUserError, type UserError } from '../../lib/userError'
import { UserErrorMeta } from '../../components/UserErrorMeta'
import { postConsumedLychee } from './commentWorkMetrics'

export type WorkCommentSubmitInput = {
  body: string
  images: File[]
  attachedToolId: string | null
}

type CommentUser = {
  name: string
  avatarUrl: string | null
} | null

type PublicToolOption = {
  toolId: string
  title: string
  coverUrl: string | null
  workUrl: string
  consumedLychee: number | null
}

type Props = {
  autoFocus?: boolean
  className?: string
  currentUser: CommentUser
  placeholder: string
  onEmpty?: () => void
  onNotice: (message: string) => void
  onSubmit: (input: WorkCommentSubmitInput) => Promise<boolean>
}

const MAX_COMMENT_IMAGES = 9
const MAX_COMMENT_IMAGE_BYTES = 20 * 1024 * 1024
const acceptedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

function sourceText(source: unknown, ...keys: string[]) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return ''
  const record = source as Record<string, unknown>
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  }
  return ''
}

function publicToolFromPost(post: ApiPost): PublicToolOption | null {
  const contentType = String(post.content_type ?? post.contentType ?? '').toUpperCase()
  const tool = post.ai_tool ?? post.aiTool
  const visibility = sourceText(tool, 'visibility').toUpperCase()
  const toolStatus = sourceText(tool, 'publication_status', 'publicationStatus', 'status').toUpperCase()
  const toolId = sourceText(tool, 'tool_id', 'toolId')
  const postStatus = String(post.status ?? '').toUpperCase()
  if (contentType !== 'AI_TOOL' || !toolId) return null
  if (postStatus && postStatus !== 'APPROVED') return null
  if (toolStatus && toolStatus !== 'PUBLISHED') return null
  if (visibility && visibility !== 'PUBLIC') return null
  const routeId = postRouteId(post)
  if (!routeId) return null
  return {
    toolId,
    title: post.title?.trim() || sourceText(tool, 'title') || '未命名应用',
    coverUrl: normalizeBackendDocumentUrl(sourceText(tool, 'cover_url', 'coverUrl') || post.cover_image_url || post.image_url || null),
    workUrl: `/works/${encodeURIComponent(routeId)}`,
    consumedLychee: postConsumedLychee(post),
  }
}

function Avatar({ user }: { user: CommentUser }) {
  if (user?.avatarUrl) return <img className="aha-avatar" src={user.avatarUrl} alt="" />
  return <span className="aha-avatar">{user?.name.trim().slice(0, 1).toUpperCase() || '我'}</span>
}

export function WorkCommentComposer({ autoFocus = false, className = '', currentUser, placeholder, onEmpty, onNotice, onSubmit }: Props) {
  const [text, setText] = useState('')
  const [images, setImages] = useState<Array<{ id: string; file: File; previewUrl: string }>>([])
  const [selectedTool, setSelectedTool] = useState<PublicToolOption | null>(null)
  const [toolPickerOpen, setToolPickerOpen] = useState(false)
  const [toolOptions, setToolOptions] = useState<PublicToolOption[]>([])
  const [toolsLoading, setToolsLoading] = useState(false)
  const [toolsPage, setToolsPage] = useState(0)
  const [toolsHasMore, setToolsHasMore] = useState(false)
  const [toolsError, setToolsError] = useState<UserError | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const formRef = useRef<HTMLFormElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const toolPickerId = useId()
  const mountedRef = useRef(true)
  const imagesRef = useRef(images)
  imagesRef.current = images

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      imagesRef.current.forEach((image) => URL.revokeObjectURL(image.previewUrl))
    }
  }, [])

  useEffect(() => {
    if (!toolPickerOpen) return undefined
    function closePicker(event: PointerEvent) {
      const target = event.target
      if (target instanceof Node && !formRef.current?.contains(target)) setToolPickerOpen(false)
    }
    function closePickerWithEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setToolPickerOpen(false)
    }
    document.addEventListener('pointerdown', closePicker)
    window.addEventListener('keydown', closePickerWithEscape)
    return () => {
      document.removeEventListener('pointerdown', closePicker)
      window.removeEventListener('keydown', closePickerWithEscape)
    }
  }, [toolPickerOpen])

  const canSubmit = Boolean(text.trim() || images.length || selectedTool)
  const remainingImages = MAX_COMMENT_IMAGES - images.length

  async function loadPublicTools(append = false) {
    if (toolsLoading) return
    setToolsLoading(true)
    setToolsError(null)
    if (!append) setToolOptions([])
    try {
      const pageIndex = append ? toolsPage : 0
      const page = await fetchCommentWorks(pageIndex)
      if (!mountedRef.current) return
      const options = page.items.map(publicToolFromPost).filter((item): item is PublicToolOption => Boolean(item))
      setToolOptions((current) => append ? [...current, ...options.filter((item) => !current.some((other) => other.toolId === item.toolId))] : options)
      setToolsPage(pageIndex + 1)
      setToolsHasMore(page.has_next)
    } catch (error) {
      if (mountedRef.current) setToolsError(toUserError(error, '应用列表读取失败，请稍后重试'))
    } finally {
      if (mountedRef.current) setToolsLoading(false)
    }
  }

  function addImages(files: File[]) {
    if (selectedTool) {
      onNotice('图片和作品不能同时添加')
      return
    }
    const accepted: File[] = []
    for (const file of files) {
      if (!acceptedImageTypes.has(file.type)) {
        onNotice('评论图片支持 JPEG、PNG、WebP 和 GIF')
        continue
      }
      if (file.size > MAX_COMMENT_IMAGE_BYTES) {
        onNotice(`图片“${file.name}”超过 20MB`)
        continue
      }
      accepted.push(file)
    }
    if (!accepted.length) return
    if (accepted.length > remainingImages) onNotice('一条评论最多添加 9 张图片')
    const next = accepted.slice(0, remainingImages).map((file) => ({
      id: `${Date.now()}-${crypto.randomUUID?.() || Math.random().toString(36).slice(2)}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }))
    setImages((current) => [...current, ...next])
  }

  function removeImage(id: string) {
    setImages((current) => {
      const target = current.find((image) => image.id === id)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return current.filter((image) => image.id !== id)
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    if (!canSubmit) {
      onEmpty?.()
      return
    }
    setSubmitting(true)
    try {
      const submitted = await onSubmit({
        body: text.trim(),
        images: images.map((image) => image.file),
        attachedToolId: selectedTool?.toolId ?? null,
      })
      if (!mountedRef.current) return
      if (!submitted) {
        if (selectedTool) {
          setSelectedTool(null)
          setToolPickerOpen(true)
          void loadPublicTools()
        }
        return
      }
      images.forEach((image) => URL.revokeObjectURL(image.previewUrl))
      setText('')
      setImages([])
      setSelectedTool(null)
    } finally {
      if (mountedRef.current) setSubmitting(false)
    }
  }

  const selectedToolLabel = useMemo(() => selectedTool?.title || '', [selectedTool])

  return (
    <form
      ref={formRef}
      className={`aha-comment-composer aha-comment-composer-rich${className ? ` ${className}` : ''}${canSubmit ? ' has-draft' : ''}${toolPickerOpen ? ' has-picker-open' : ''}`}
      onSubmit={handleSubmit}
    >
      <Avatar user={currentUser} />
      <div className="aha-comment-compose-main">
        <div className="aha-comment-compose-row">
          <input
            autoFocus={autoFocus}
            value={text}
            maxLength={8000}
            onChange={(event) => setText(event.currentTarget.value)}
            placeholder={placeholder}
          />
          <div className="aha-comment-compose-actions">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              hidden
              onChange={(event) => {
                addImages(Array.from(event.currentTarget.files ?? []))
                event.currentTarget.value = ''
              }}
            />
            <button
              className="aha-comment-attachment-button"
              type="button"
              disabled={Boolean(selectedTool) || remainingImages <= 0}
              onClick={() => {
                setToolPickerOpen(false)
                fileInputRef.current?.click()
              }}
              title="添加图片"
              aria-label="添加图片"
            >
              <ImagePlus size={17} />
            </button>
            <button
              className="aha-comment-attachment-button"
              type="button"
              disabled={images.length > 0}
              aria-expanded={toolPickerOpen}
              aria-controls={toolPickerId}
              onClick={() => {
                setToolPickerOpen((open) => !open)
                if (!toolPickerOpen) void loadPublicTools()
              }}
              title="选择我的作品"
              aria-label="选择我的作品"
            >
              <Folder size={17} />
            </button>
            <button className="aha-comment-submit" type="submit" disabled={submitting || !canSubmit}>
              {submitting ? '发送中' : '发送'}
            </button>
          </div>
        </div>
        {images.length ? (
          <div className="aha-comment-image-drafts" aria-label="待发送图片">
            {images.map((image, index) => (
              <figure key={image.id}>
                <img src={image.previewUrl} alt={`待发送图片 ${index + 1}`} />
                <button
                  className="aha-comment-image-remove"
                  type="button"
                  onClick={() => removeImage(image.id)}
                  aria-label={`移除图片 ${index + 1}`}
                >
                  <X size={10} />
                </button>
              </figure>
            ))}
          </div>
        ) : null}
        {selectedTool ? (
          <div className="aha-comment-selected-tool">
            {selectedTool.coverUrl ? <img src={selectedTool.coverUrl} alt="" /> : <Folder size={20} />}
            <span>
              <strong>{selectedToolLabel}</strong>
              <small
                className="aha-comment-work-consumption"
                aria-label={`累计消耗 ${selectedTool.consumedLychee?.toLocaleString('zh-CN') ?? '未知'} 灵感`}
              >
                <img src="/inspiration.svg" alt="" aria-hidden="true" />
                <span className="aha-inspiration-number">{selectedTool.consumedLychee?.toLocaleString('zh-CN') ?? '--'}</span>
              </small>
            </span>
            <button type="button" onClick={() => setSelectedTool(null)} aria-label="移除作品"><X size={13} /></button>
          </div>
        ) : null}
      </div>

      {toolPickerOpen ? (
        <section
          className="aha-comment-tool-picker"
          id={toolPickerId}
          role="dialog"
          aria-label="选择我的公开应用"
        >
          <button className="aha-comment-tool-picker-close" type="button" onClick={() => setToolPickerOpen(false)} aria-label="关闭"><X size={14} /></button>
          {toolsLoading ? <p className="aha-comment-picker-state"><Loader2 size={18} /> 正在读取作品</p> : null}
          {toolsError ? <p className="aha-comment-picker-state is-error">{toolsError.message}<UserErrorMeta errorId={toolsError.errorId} /><button type="button" onClick={() => void loadPublicTools()}>重试</button></p> : null}
          {!toolsLoading && !toolsError && !toolOptions.length ? <p className="aha-comment-picker-state">暂无已进入广场的作品</p> : null}
          <div className="aha-comment-tool-options">
            {toolOptions.map((tool) => (
              <button
                type="button"
                className={selectedTool?.toolId === tool.toolId ? 'is-active' : ''}
                key={tool.toolId}
                onClick={() => {
                  setSelectedTool(tool)
                  setToolPickerOpen(false)
                }}
              >
                <strong>{tool.title}</strong>
              </button>
            ))}
          </div>
          {toolsHasMore && !toolsError ? <button type="button" disabled={toolsLoading} onClick={() => void loadPublicTools(true)}>加载更多作品</button> : null}
        </section>
      ) : null}
    </form>
  )
}
