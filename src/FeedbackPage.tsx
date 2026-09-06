import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type FormEvent } from 'react'
import { ArrowRight, ChevronRight, MessageCircle, Paperclip, X } from 'lucide-react'
import { makeClientId } from './lib/clientId'
import { getToken, submitFeedback as submitFeedbackRequest } from './lib/api'
import { IMAGE_UPLOAD_MAX_BYTES, IMAGE_UPLOAD_MAX_LABEL } from './lib/uploadLimits'
import { UserErrorMeta } from './components/UserErrorMeta'
import { toUserError, type UserError } from './lib/userError'
import './styles/feedback.css'

const maxFeedbackImages = 9
const maxFeedbackImageSize = IMAGE_UPLOAD_MAX_BYTES
const allowedFeedbackImageTypes = new Set(['image/png', 'image/jpeg', 'image/webp'])

type FeedbackImage = {
  id: string
  file: File
  name: string
  url: string
}

type FeedbackStatus = 'idle' | 'submitting' | 'submitted' | 'error'

export function FeedbackPage() {
  const [content, setContent] = useState('')
  const [contact, setContact] = useState('')
  const [feedbackImages, setFeedbackImages] = useState<FeedbackImage[]>([])
  const [status, setStatus] = useState<FeedbackStatus>('idle')
  const [message, setMessage] = useState<string | UserError>('我们会认真阅读每一条反馈，并尽量回复。')
  const feedbackImagesRef = useRef<FeedbackImage[]>([])
  const mountedRef = useRef(false)
  const submittingRef = useRef(false)
  const remainingImageSlots = maxFeedbackImages - feedbackImages.length

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      feedbackImagesRef.current.forEach((image) => URL.revokeObjectURL(image.url))
    }
  }, [])

  function addFiles(selectedFiles: File[]) {
    if (!selectedFiles.length || submittingRef.current) return
    const warnings: string[] = []
    const current = feedbackImagesRef.current
    const slots = maxFeedbackImages - current.length
    if (slots <= 0) {
      setMessage(`最多只能上传 ${maxFeedbackImages} 张截图`)
      return
    }
    const nextImages: FeedbackImage[] = []
    for (const file of selectedFiles) {
      if (nextImages.length >= slots) {
        warnings.push(`已达到最多 ${maxFeedbackImages} 张，超出的图片没有加入`)
        break
      }
      if (!allowedFeedbackImageTypes.has(file.type)) {
        warnings.push(`${file.name} 不是支持的图片类型`)
        continue
      }
      if (file.size > maxFeedbackImageSize) {
        warnings.push(`${file.name} 超过 ${IMAGE_UPLOAD_MAX_LABEL}`)
        continue
      }
      nextImages.push({
        id: `${file.name}-${file.lastModified}-${makeClientId()}`,
        file,
        name: file.name,
        url: URL.createObjectURL(file),
      })
    }
    feedbackImagesRef.current = [...current, ...nextImages]
    setFeedbackImages(feedbackImagesRef.current)
    setStatus('idle')
    setMessage(warnings.length ? Array.from(new Set(warnings)).join('；') : '截图已加入预览，提交前仍可移除。')
  }

  function pickFiles(event: ChangeEvent<HTMLInputElement>) {
    addFiles(Array.from(event.currentTarget.files ?? []))
    event.currentTarget.value = ''
  }

  function pasteImages(event: ClipboardEvent<HTMLFormElement>) {
    const files = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith('image/'))
    if (!files.length) return
    event.preventDefault()
    addFiles(files)
  }

  function removeImage(id: string) {
    if (submittingRef.current) return
    const target = feedbackImagesRef.current.find((image) => image.id === id)
    if (target) URL.revokeObjectURL(target.url)
    feedbackImagesRef.current = feedbackImagesRef.current.filter((image) => image.id !== id)
    setFeedbackImages(feedbackImagesRef.current)
    setStatus('idle')
    setMessage('截图已移除。')
  }

  async function submitFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = content.trim()
    if (!body || submittingRef.current) return
    if (!getToken()) {
      sessionStorage.setItem('aha:auth-return-to', `${window.location.pathname}${window.location.search}${window.location.hash}`)
      window.location.href = '/login'
      return
    }
    submittingRef.current = true
    setStatus('submitting')
    setMessage('正在提交反馈...')
    try {
      await submitFeedbackRequest({
        content: body,
        contact: contact.trim(),
        pageLabel: document.title || 'Aha！灵光一现',
        pageUrl: window.location.href,
        images: feedbackImages.map((image) => image.file),
      })
      if (!mountedRef.current) return
      setStatus('submitted')
      setMessage('反馈已提交，我们会认真阅读，并尽量回复。')
      setContent('')
      setContact('')
      feedbackImagesRef.current.forEach((image) => URL.revokeObjectURL(image.url))
      feedbackImagesRef.current = []
      setFeedbackImages([])
    } catch (error) {
      if (!mountedRef.current) return
      setStatus('error')
      setMessage(toUserError(error, '反馈提交失败，请稍后重试'))
    } finally {
      submittingRef.current = false
    }
  }

  const displayMessage = toUserError(message)

  return (
    <main className="feedback-page feedback-redesign">
      <header className="feedback-topbar">
        <a className="feedback-brand" href="/" aria-label="回到主页">
          <img className="brand-logo" src="/aha-logo-horizontal.svg" alt="Aha！灵光一现" />
        </a>
        <a className="feedback-home-link" href="/">返回广场<ChevronRight size={16} aria-hidden="true" /></a>
      </header>
      <section className="feedback-shell" aria-labelledby="feedback-title">

        <div className="feedback-heading">
          <h1 id="feedback-title">写给我们</h1>
        </div>

        <div className="feedback-columns">
          <form className="feedback-form" aria-label="反馈表单" onSubmit={submitFeedback} onPaste={pasteImages}>
            <label className="feedback-field">
              <span>你想告诉我们什么？</span>
              <textarea
                disabled={status === 'submitting'}
                value={content}
                onInput={(event) => setContent(event.currentTarget.value)}
                onChange={(event) => {
                  setContent(event.currentTarget.value)
                  setStatus('idle')
                  setMessage('我们会认真阅读每一条反馈，并尽量回复。')
                }}
                onBlur={(event) => setContent(event.currentTarget.value)}
                onCompositionEnd={(event) => setContent(event.currentTarget.value)}
                placeholder={'在哪个页面遇到了问题？\n发生了什么，原本希望它怎么工作？\n也欢迎分享建议和喜欢的地方。'}
              />
            </label>

            <label className="feedback-upload">
              <input type="file" accept="image/png,image/jpeg,image/webp" multiple disabled={status === 'submitting' || remainingImageSlots === 0} onChange={pickFiles} />
              <span className="feedback-upload-icon"><Paperclip size={25} aria-hidden="true" /></span>
              <strong>{feedbackImages.length ? `已选择 ${feedbackImages.length} 张截图` : '添加截图（可选）'}</strong>
              <span className="feedback-upload-hint">{feedbackImages.length ? (remainingImageSlots ? `还可以继续选择 ${remainingImageSlots} 张` : '已达到最多 9 张') : '点击上传，或直接粘贴截图'}</span>
              <small>PNG、JPG、WebP · 最多 9 张 · 单张不超过 {IMAGE_UPLOAD_MAX_LABEL}</small>
            </label>
            {feedbackImages.length ? (
              <div className="feedback-previews" aria-label="已选择的截图">
                {feedbackImages.map((image) => (
                  <figure className="feedback-preview" key={image.id}>
                    <img src={image.url} alt={image.name} />
                    <figcaption>{image.name}</figcaption>
                    <button type="button" disabled={status === 'submitting'} aria-label={`移除 ${image.name}`} onClick={() => removeImage(image.id)}>
                      <X size={14} />
                    </button>
                  </figure>
                ))}
              </div>
            ) : null}

            <label className="feedback-contact">
              <span>联系方式（可选）</span>
              <input value={contact} disabled={status === 'submitting'} onInput={(event) => setContact(event.currentTarget.value)} onChange={(event) => {
                setContact(event.currentTarget.value)
                setStatus('idle')
              }} onBlur={(event) => setContact(event.currentTarget.value)} onCompositionEnd={(event) => setContact(event.currentTarget.value)} placeholder="留下邮箱，方便我们进一步联系你" />
            </label>

            <button
              className={`feedback-submit is-${status} ${content.trim() ? 'has-content' : 'is-empty'}`}
              type="submit"
              disabled={status === 'submitting' || !content.trim()}
              title={!content.trim() && status !== 'submitting' && status !== 'submitted' ? '请先输入' : undefined}
            >
              {status === 'submitting' ? '提交中' : status === 'submitted' ? '已提交' : '提交反馈'}
              <ArrowRight size={20} aria-hidden="true" />
            </button>
            <p className={`feedback-note ${status === 'error' ? 'is-error' : status === 'submitted' ? 'is-saved' : ''}`} role="status">
              <span>{displayMessage.message}</span>
              {status === 'error' ? <UserErrorMeta errorId={displayMessage.errorId} /> : null}
            </p>
          </form>
          <aside className="feedback-community" aria-label="Aha！官方社群">
            <MessageCircle size={38} strokeWidth={1.5} aria-hidden="true" />
            <h2>想直接聊聊？</h2>
            <p>加入 Aha 社群，和我们交流想法。</p>
            <img src="/community/wechat-group-qr.jpg" alt="Aha！官方社群微信二维码" />
            <span>微信扫码加入社群</span>
          </aside>
        </div>
      </section>
    </main>
  )
}
