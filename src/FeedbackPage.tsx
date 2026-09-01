import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Paperclip, X } from 'lucide-react'
import { makeClientId } from './lib/clientId'
import { getToken, submitFeedback as submitFeedbackRequest } from './lib/api'
import { IMAGE_UPLOAD_MAX_BYTES, IMAGE_UPLOAD_MAX_LABEL } from './lib/uploadLimits'
import { UserErrorMeta } from './components/UserErrorMeta'
import { toUserError, type UserError } from './lib/userError'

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
  const remainingImageSlots = maxFeedbackImages - feedbackImages.length

  useEffect(() => {
    feedbackImagesRef.current = feedbackImages
  }, [feedbackImages])

  useEffect(() => () => {
    feedbackImagesRef.current.forEach((image) => URL.revokeObjectURL(image.url))
  }, [])

  function pickFiles(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.currentTarget.files ?? [])
    const warnings: string[] = []
    setFeedbackImages((current) => {
      const slots = maxFeedbackImages - current.length
      if (slots <= 0) {
        warnings.push(`最多只能上传 ${maxFeedbackImages} 张截图`)
        return current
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
      return [...current, ...nextImages]
    })
    setStatus('idle')
    setMessage(warnings.length ? Array.from(new Set(warnings)).join('；') : '截图已加入预览，提交前仍可移除。')
    event.currentTarget.value = ''
  }

  function removeImage(id: string) {
    setFeedbackImages((current) => {
      const target = current.find((image) => image.id === id)
      if (target) URL.revokeObjectURL(target.url)
      return current.filter((image) => image.id !== id)
    })
    setStatus('idle')
    setMessage('截图已移除。')
  }

  async function submitFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = content.trim()
    if (!body || status === 'submitting') return
    if (!getToken()) {
      sessionStorage.setItem('aha:auth-return-to', `${window.location.pathname}${window.location.search}${window.location.hash}`)
      window.location.href = '/login'
      return
    }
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
      setStatus('submitted')
      setMessage('反馈已提交，我们会认真阅读，并尽量回复。')
      setContent('')
      setContact('')
      setFeedbackImages((current) => {
        current.forEach((image) => URL.revokeObjectURL(image.url))
        return []
      })
    } catch (error) {
      setStatus('error')
      setMessage(toUserError(error, '反馈提交失败，请稍后重试'))
    }
  }

  const displayMessage = toUserError(message)

  return (
    <main className="feedback-page">
      <a className="feedback-brand" href="/" aria-label="回到主页">
        <img className="brand-logo" src="/aha-logo-horizontal.svg" alt="Aha！灵光一现" />
      </a>
      <form className="feedback-shell" aria-label="写给我们" onSubmit={submitFeedback}>

        <div className="feedback-heading">
          <h1>写给我们</h1>
          <p>
            我们想把 Aha！灵光一现做得更好。            <br />
            告诉我们哪里不够舒服，也欢迎留下值得继续保持的地方。          </p>
        </div>

        <label className="feedback-field">
          <span>你想说什么？</span>
          <textarea
            value={content}
            onInput={(event) => setContent(event.currentTarget.value)}
            onChange={(event) => {
              setContent(event.currentTarget.value)
              setStatus('idle')
              setMessage('我们会认真阅读每一条反馈，并尽量回复。')
            }}
            onBlur={(event) => setContent(event.currentTarget.value)}
            onCompositionEnd={(event) => setContent(event.currentTarget.value)}
            placeholder={'尽管告诉我们吧，越具体越好。\n你可以描述遇到的问题、希望改进的地方，\n或分享你的想法与感受。'}
          />
        </label>

        <label className="feedback-upload">
          <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={pickFiles} />
          <Paperclip size={22} />
          <strong>{feedbackImages.length ? `已选择 ${feedbackImages.length} 张截图` : '上传截图（可选）'}</strong>
          <span>{feedbackImages.length ? (remainingImageSlots ? `还可以继续选择 ${remainingImageSlots} 张` : '已达到最多 9 张') : `支持 PNG、JPG、WebP，最多 9 张，单张不超过 ${IMAGE_UPLOAD_MAX_LABEL}`}</span>
        </label>
        {feedbackImages.length ? (
          <div className="feedback-previews" aria-label="已选择的截图">
            {feedbackImages.map((image) => (
              <figure className="feedback-preview" key={image.id}>
                <img src={image.url} alt={image.name} />
                <figcaption>{image.name}</figcaption>
                <button type="button" aria-label={`移除 ${image.name}`} onClick={() => removeImage(image.id)}>
                  <X size={14} />
                </button>
              </figure>
            ))}
          </div>
        ) : null}

        <label className="feedback-contact">
          <span>联系方式（可选）</span>
          <input value={contact} onInput={(event) => setContact(event.currentTarget.value)} onChange={(event) => {
            setContact(event.currentTarget.value)
            setStatus('idle')
          }} onBlur={(event) => setContact(event.currentTarget.value)} onCompositionEnd={(event) => setContact(event.currentTarget.value)} placeholder="如电子邮箱，方便我们在必要时与你联系" />
        </label>

        <button
          className={`feedback-submit is-${status} ${content.trim() ? 'has-content' : 'is-empty'}`}
          type="submit"
          title={!content.trim() && status !== 'submitting' && status !== 'submitted' ? '请先输入' : undefined}
        >
          {status === 'submitting' ? '提交中' : status === 'submitted' ? '已提交' : '提交反馈'}
        </button>
        <p className={`feedback-note ${status === 'error' ? 'is-error' : status === 'submitted' ? 'is-saved' : ''}`} role="status">
          <span>{displayMessage.message}</span>
          {status === 'error' ? <UserErrorMeta errorId={displayMessage.errorId} /> : null}
        </p>
        <section className="feedback-community" aria-label="Aha！官方社群">
          <img src="/community/wechat-group-qr.jpg" alt="Aha！官方社群微信二维码" />
          <strong>加入 Aha！社群更快获得反馈结果</strong>
        </section>
      </form>
    </main>
  )
}
