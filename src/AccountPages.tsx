import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type SyntheticEvent, type WheelEvent as ReactWheelEvent } from 'react'
import {
  ArrowUp,
  Bookmark,
  Check,
  ChevronRight,
  Code2,
  Eye,
  ImagePlus,
  Lightbulb,
  MessageCircle,
  Pencil,
  Trash2,
  X,
} from 'lucide-react'
import {
  deleteMe,
  deletePost,
  fetchCaptchaConfig,
  fetchMe,
  fetchMyLikedPosts,
  fetchMyPosts,
  getToken,
  loginRequest,
  logoutRequest,
  normalizeBackendDocumentUrl,
  postRouteId,
  recordAnalyticsEvent,
  registerRequest,
  resetPasswordRequest,
  sendSmsCode,
  unlikePost,
  updateMe,
  updatePost,
  type CaptchaConfig,
  type ApiPost,
  type UserMe,
} from './lib/api'
import { createPortal } from 'react-dom'
import { readTheme, writeTheme, type ThemeMode } from './theme'
import { requestGuideAfterRegister } from './lib/tutorial'
import { getImageUploadSizeIssue } from './lib/uploadLimits'
import { takeAuthPrompt, takeAuthReturnTo } from './lib/authRedirect'
import { AhaToast } from './AhaToast'
import { CreatorCertificationBadge } from './components/CreatorCertificationBadge'
import { useInfiniteSentinel } from './hooks/useInfiniteSentinel'
import { MyStateSharesPanel } from './features/stateShares/MyStateSharesPanel'
import { getApiErrorCode, safeUserErrorMessage, toUserError } from './lib/userError'

const PROFILE_PAGE_SIZE = 30

export type AuthView = 'login' | 'register' | 'reset'
type CaptchaStatus = 'loading' | 'challenge' | 'verified' | 'error'
type CaptchaVerifier = () => Promise<string>
type CaptchaReadyWaiter = {
  resolve: () => void
  reject: (error: Error) => void
  timer: number
}
type AliyunCaptchaInstance = {
  show?: () => void
  hide?: () => void
  startTracelessVerification?: () => void
  destroyCaptcha?: () => void
}
type AliyunCaptchaInitOptions = {
  SceneId: string
  EncryptedSceneId?: string
  mode: 'popup'
  element: string
  button: string
  success: (captchaVerifyParam: string) => void
  fail?: (result: unknown) => void
  getInstance: (instance: AliyunCaptchaInstance) => void
  slideStyle?: {
    width: number
    height: number
  }
  language?: string
  timeout?: number
  delayBeforeSuccess?: boolean
  zIndex?: number
  onError?: (errorInfo: unknown) => void
  onClose?: () => void
}

declare global {
  interface Window {
    AliyunCaptchaConfig?: {
      region: string
      prefix: string
    }
    initAliyunCaptcha?: (options: AliyunCaptchaInitOptions) => void
    __aliyunCaptchaLoading?: Promise<void>
  }
}

const ALIYUN_CAPTCHA_SCRIPT_URL = 'https://o.alicdn.com/captcha-frontend/aliyunCaptcha/AliyunCaptcha.js'
const ALIYUN_CAPTCHA_VERIFY_TIMEOUT_MS = 15_000
const ALIYUN_CAPTCHA_READY_TIMEOUT_MS = 10_000
const THEME_SWITCH_STARS_PATH = 'M135.831 3.00688C135.055 3.85027 134.111 4.29946 133 4.35447C134.111 4.40947 135.055 4.85867 135.831 5.71123C136.607 6.55462 136.996 7.56303 136.996 8.72727C136.996 7.95722 137.172 7.25134 137.525 6.59129C137.886 5.93124 138.372 5.39954 138.98 5.00535C139.598 4.60199 140.268 4.39114 141 4.35447C139.88 4.2903 138.936 3.85027 138.16 3.00688C137.384 2.16348 136.996 1.16425 136.996 0C136.996 1.16425 136.607 2.16348 135.831 3.00688ZM31 23.3545C32.1114 23.2995 33.0551 22.8503 33.8313 22.0069C34.6075 21.1635 34.9956 20.1642 34.9956 19C34.9956 20.1642 35.3837 21.1635 36.1599 22.0069C36.9361 22.8503 37.8798 23.2903 39 23.3545C38.2679 23.3911 37.5976 23.602 36.9802 24.0053C36.3716 24.3995 35.8864 24.9312 35.5248 25.5913C35.172 26.2513 34.9956 26.9572 34.9956 27.7273C34.9956 26.563 34.6075 25.5546 33.8313 24.7112C33.0551 23.8587 32.1114 23.4095 31 23.3545ZM0 36.3545C1.11136 36.2995 2.05513 35.8503 2.83131 35.0069C3.6075 34.1635 3.99559 33.1642 3.99559 32C3.99559 33.1642 4.38368 34.1635 5.15987 35.0069C5.93605 35.8503 6.87982 36.2903 8 36.3545C7.26792 36.3911 6.59757 36.602 5.98015 37.0053C5.37155 37.3995 4.88644 37.9312 4.52481 38.5913C4.172 39.2513 3.99559 39.9572 3.99559 40.7273C3.99559 39.563 3.6075 38.5546 2.83131 37.7112C2.05513 36.8587 1.11136 36.4095 0 36.3545ZM56.8313 24.0069C56.0551 24.8503 55.1114 25.2995 54 25.3545C55.1114 25.4095 56.0551 25.8587 56.8313 26.7112C57.6075 27.5546 57.9956 28.563 57.9956 29.7273C57.9956 28.9572 58.172 28.2513 58.5248 27.5913C58.8864 26.9312 59.3716 26.3995 59.9802 26.0053C60.5976 25.602 61.2679 25.3911 62 25.3545C60.8798 25.2903 59.9361 24.8503 59.1599 24.0069C58.3837 23.1635 57.9956 22.1642 57.9956 21C57.9956 22.1642 57.6075 23.1635 56.8313 24.0069ZM81 25.3545C82.1114 25.2995 83.0551 24.8503 83.8313 24.0069C84.6075 23.1635 84.9956 22.1642 84.9956 21C84.9956 22.1642 85.3837 23.1635 86.1599 24.0069C86.9361 24.8503 87.8798 25.2903 89 25.3545C88.2679 25.3911 87.5976 25.602 86.9802 26.0053C86.3716 26.3995 85.8864 26.9312 85.5248 27.5913C85.172 28.2513 84.9956 28.9572 84.9956 29.7273C84.9956 28.563 84.6075 27.5546 83.8313 26.7112C83.0551 25.8587 82.1114 25.4095 81 25.3545ZM136 36.3545C137.111 36.2995 138.055 35.8503 138.831 35.0069C139.607 34.1635 139.996 33.1642 139.996 32C139.996 33.1642 140.384 34.1635 141.16 35.0069C141.936 35.8503 142.88 36.2903 144 36.3545C143.268 36.3911 142.598 36.602 141.98 37.0053C141.372 37.3995 140.886 37.9312 140.525 38.5913C140.172 39.2513 139.996 39.9572 139.996 40.7273C139.996 39.563 139.607 38.5546 138.831 37.7112C138.055 36.8587 137.111 36.4095 136 36.3545ZM101.831 49.0069C101.055 49.8503 100.111 50.2995 99 50.3545C100.111 50.4095 101.055 50.8587 101.831 51.7112C102.607 52.5546 102.996 53.563 102.996 54.7273C102.996 53.9572 103.172 53.2513 103.525 52.5913C103.886 51.9312 104.372 51.3995 104.98 51.0053C105.598 50.602 106.268 50.3911 107 50.3545C105.88 50.2903 104.936 49.8503 104.16 49.0069C103.384 48.1635 102.996 47.1642 102.996 46C102.996 47.1642 102.607 48.1635 101.831 49.0069Z'

function getCaptchaSceneId(config: CaptchaConfig) {
  return (config.scene_id ?? config.sceneId ?? '').trim()
}

function getCaptchaRegion(config: CaptchaConfig) {
  return config.region?.trim() || 'cn'
}

function getCaptchaPrefix(config: CaptchaConfig) {
  return config.prefix?.trim() || ''
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = ''
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte)
  })
  return window.btoa(binary)
}

function base64ToBytes(value: string) {
  const binary = window.atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

async function encryptCaptchaSceneId(sceneId: string, ekey: string) {
  if (!window.crypto?.subtle) throw new Error('当前浏览器不支持安全验证加密')
  const iv = window.crypto.getRandomValues(new Uint8Array(16))
  const key = await window.crypto.subtle.importKey(
    'raw',
    base64ToBytes(ekey),
    { name: 'AES-CBC' },
    false,
    ['encrypt'],
  )
  const timestamp = Math.floor(Date.now() / 1000)
  const plaintext = new TextEncoder().encode(`${sceneId}&${timestamp}&3600`)
  const encrypted = new Uint8Array(await window.crypto.subtle.encrypt({ name: 'AES-CBC', iv }, key, plaintext))
  const output = new Uint8Array(iv.length + encrypted.length)
  output.set(iv, 0)
  output.set(encrypted, iv.length)
  return bytesToBase64(output)
}

async function getCaptchaEncryptedSceneId(config: CaptchaConfig, sceneId: string) {
  const provided = (config.encrypted_scene_id ?? config.encryptedSceneId ?? '').trim()
  if (provided) return provided
  const ekey = config.ekey?.trim()
  if (!ekey) return ''
  return encryptCaptchaSceneId(sceneId, ekey)
}

function formatCaptchaError(error: unknown) {
  if (error instanceof Error) return safeUserErrorMessage(error.message, '安全验证失败，请重试')
  if (typeof error === 'string') return safeUserErrorMessage(error, '安全验证失败，请重试')
  if (error && typeof error === 'object') {
    const record = error as Record<string, unknown>
    const message = typeof record.msg === 'string'
      ? record.msg
      : typeof record.message === 'string'
        ? record.message
        : ''
    return safeUserErrorMessage(message, '安全验证失败，请重试')
  }
  return '安全验证失败，请重试'
}

function loadAliyunCaptcha(config: { region: string; prefix: string }) {
  window.AliyunCaptchaConfig = config
  if (window.initAliyunCaptcha) return Promise.resolve()
  if (window.__aliyunCaptchaLoading) return window.__aliyunCaptchaLoading

  window.__aliyunCaptchaLoading = new Promise<void>((resolve, reject) => {
    const resolveIfReady = () => {
      if (window.initAliyunCaptcha) {
        resolve()
        return
      }
      window.__aliyunCaptchaLoading = undefined
      reject(new Error('安全验证组件初始化失败'))
    }
    const existing = document.querySelector<HTMLScriptElement>('script[data-aliyun-captcha-script]')
    if (existing) {
      if (window.initAliyunCaptcha) {
        resolve()
        return
      }
      existing.addEventListener('load', resolveIfReady, { once: true })
      existing.addEventListener('error', () => {
        window.__aliyunCaptchaLoading = undefined
        reject(new Error('安全验证组件加载失败'))
      }, { once: true })
      return
    }

    const script = document.createElement('script')
    script.src = ALIYUN_CAPTCHA_SCRIPT_URL
    script.async = true
    script.defer = true
    script.dataset.aliyunCaptchaScript = 'true'
    script.addEventListener('load', resolveIfReady, { once: true })
    script.addEventListener('error', () => {
      window.__aliyunCaptchaLoading = undefined
      reject(new Error('安全验证组件加载失败'))
    }, { once: true })
    document.head.appendChild(script)
  })

  return window.__aliyunCaptchaLoading
}

function AliyunCaptchaBox({
  config,
  onError,
  onReady,
  onStatus,
  onToken,
  refreshKey,
}: {
  config: CaptchaConfig
  onError: (message: string) => void
  onReady: (verify: CaptchaVerifier | null) => void
  onStatus: (status: CaptchaStatus) => void
  onToken: (token: string) => void
  refreshKey: number
}) {
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const instanceRef = useRef<AliyunCaptchaInstance | null>(null)
  const pendingRef = useRef<{
    resolve: (token: string) => void
    reject: (error: Error) => void
    timer: number
    closingTimer: number | null
  } | null>(null)
  const [aliyunStatus, setAliyunStatus] = useState<CaptchaStatus>('loading')

  const elementId = `aliyun-captcha-element-${refreshKey}`
  const buttonId = `aliyun-captcha-button-${refreshKey}`

  useEffect(() => {
    let disposed = false
    const sceneId = getCaptchaSceneId(config)
    const prefix = getCaptchaPrefix(config)
    const region = getCaptchaRegion(config)

    function setStatus(status: CaptchaStatus) {
      if (disposed) return
      setAliyunStatus(status)
      onStatus(status)
    }

    function settlePending(error: Error | null, token = '') {
      const pending = pendingRef.current
      if (!pending) return
      window.clearTimeout(pending.timer)
      if (pending.closingTimer !== null) window.clearTimeout(pending.closingTimer)
      pendingRef.current = null
      if (error) pending.reject(error)
      else pending.resolve(token)
    }

    const verify: CaptchaVerifier = () => new Promise((resolve, reject) => {
      if (pendingRef.current) {
        reject(new Error('安全验证正在进行，请稍等'))
        return
      }
      const instance = instanceRef.current
      if (!instance) {
        reject(new Error('安全验证还未准备好，请稍后再试'))
        return
      }
      onToken('')
      setStatus('loading')
      const timer = window.setTimeout(() => {
        settlePending(new Error('安全验证超时，请重试'))
        setStatus('challenge')
      }, ALIYUN_CAPTCHA_VERIFY_TIMEOUT_MS)
      pendingRef.current = { resolve, reject, timer, closingTimer: null }
      try {
        let triggered = false
        if (instance.show) {
          instance.show()
          triggered = true
        }
        if (instance.startTracelessVerification) {
          instance.startTracelessVerification()
          return
        }
        if (triggered) {
          return
        }
        if (buttonRef.current) {
          buttonRef.current.click()
          return
        }
        throw new Error('安全验证组件缺少触发入口')
      } catch (error) {
        settlePending(new Error(formatCaptchaError(error)))
        setStatus('challenge')
      }
    })

    setAliyunStatus('loading')
    onStatus('loading')
    onToken('')
    onReady(null)

    if (!sceneId || !prefix) {
      setStatus('error')
      onError('当前环境缺少安全验证配置，请刷新或联系管理员')
      return
    }

    loadAliyunCaptcha({ region, prefix })
      .then(async () => {
        if (disposed || !containerRef.current || !window.initAliyunCaptcha) return
        try {
          const encryptedSceneId = await getCaptchaEncryptedSceneId(config, sceneId)
          if (disposed || !containerRef.current || !window.initAliyunCaptcha) return
          containerRef.current.innerHTML = ''
          window.initAliyunCaptcha({
            SceneId: sceneId,
            ...(encryptedSceneId ? { EncryptedSceneId: encryptedSceneId } : {}),
            mode: 'popup',
            element: `#${elementId}`,
            button: `#${buttonId}`,
            success: (captchaVerifyParam) => {
              if (!pendingRef.current) return
              const token = String(captchaVerifyParam || '')
              if (!token) {
                const error = new Error('安全验证参数为空，请重试')
                settlePending(error)
                setStatus('challenge')
                onError(error.message)
                return
              }
              onToken(token)
              setStatus('verified')
              settlePending(null, token)
            },
            fail: (result) => {
              onToken('')
              setStatus('challenge')
              void result
            },
            getInstance: (instance) => {
              if (disposed) return
              instanceRef.current = instance
              onReady(verify)
              setStatus('challenge')
            },
            slideStyle: {
              width: 360,
              height: 40,
            },
            language: 'cn',
            delayBeforeSuccess: false,
            zIndex: 1000002,
            onError: (errorInfo) => {
              const message = formatCaptchaError(errorInfo)
              onToken('')
              settlePending(new Error(message))
              setStatus('error')
              onReady(null)
              onError(message)
            },
            onClose: () => {
              const pending = pendingRef.current
              if (!pending) return
              pending.closingTimer = window.setTimeout(() => {
                const error = new Error('安全验证已关闭，请重试')
                settlePending(error)
                setStatus('challenge')
                onError(error.message)
              }, 500)
            },
          })
        } catch (error) {
          setStatus('error')
          onReady(null)
          onError(formatCaptchaError(error))
        }
      })
      .catch((error) => {
        setStatus('error')
        onReady(null)
        onError(formatCaptchaError(error))
      })

    return () => {
      disposed = true
      settlePending(new Error('安全验证已重置'))
      onReady(null)
      onToken('')
      try {
        instanceRef.current?.destroyCaptcha?.()
      } catch {
        /* 阿里云脚本未暴露销毁能力时跳过清理。 */
      }
      instanceRef.current = null
      if (containerRef.current) containerRef.current.innerHTML = ''
    }
  }, [config, elementId, buttonId, onError, onReady, onStatus, onToken, refreshKey])

  return (
    <div className={`auth-aliyun-captcha is-${aliyunStatus}`} aria-hidden="true">
      <div className="auth-turnstile-widget auth-aliyun-captcha-element" id={elementId} ref={containerRef} />
      <button
        className="auth-aliyun-captcha-trigger"
        id={buttonId}
        ref={buttonRef}
        tabIndex={-1}
        type="button"
      >
        安全验证
      </button>
    </div>
  )
}

type AccountUser = {
  id: string
  name: string
  phone: string
  avatarUrl: string | null
  lycheeCount: number
  createdAt: string | null
}

type AvatarCropSource = {
  file: File
  url: string
}

type AvatarCropTransform = {
  scale: number
  offsetX: number
  offsetY: number
}

type AvatarCropPoint = {
  x: number
  y: number
}

type AvatarCropPinch = {
  startDistance: number
  startCenterLocal: AvatarCropPoint
  startTransform: AvatarCropTransform
}

type AvatarCropImageSize = {
  width: number
  height: number
}

const AVATAR_CROP_OUTPUT_SIZE = 512
const AVATAR_CROP_WHEEL_ZOOM_SENSITIVITY = 0.0022
const AVATAR_CROP_TRACKPAD_PINCH_ZOOM_SENSITIVITY = 0.01
const AVATAR_CROP_TRACKPAD_PINCH_MAX_STEP = 1.28
const AVATAR_CROP_TRACKPAD_PINCH_MIN_STEP = 1 / AVATAR_CROP_TRACKPAD_PINCH_MAX_STEP
const AVATAR_CROP_TRACKPAD_PINCH_MIN_DELTA = 0.35

function clampNumber(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function normalizeAvatarWheelDeltaValue(delta: number, deltaMode: number, pageSize: number) {
  if (deltaMode === WheelEvent.DOM_DELTA_LINE) return delta * 16
  if (deltaMode === WheelEvent.DOM_DELTA_PAGE) return delta * pageSize
  return delta
}

function normalizeAvatarWheelDeltaY(event: Pick<WheelEvent, 'deltaMode' | 'deltaY'>) {
  return normalizeAvatarWheelDeltaValue(event.deltaY, event.deltaMode, window.innerHeight)
}

function getAvatarWheelZoomFactor(event: Pick<WheelEvent, 'deltaMode' | 'deltaY'>) {
  const deltaY = normalizeAvatarWheelDeltaY(event)
  return Math.exp(-deltaY * AVATAR_CROP_WHEEL_ZOOM_SENSITIVITY)
}

function getAvatarTrackpadPinchZoomFactor(event: Pick<WheelEvent, 'deltaMode' | 'deltaY'>) {
  const deltaY = normalizeAvatarWheelDeltaY(event)
  if (Math.abs(deltaY) < AVATAR_CROP_TRACKPAD_PINCH_MIN_DELTA) return 1
  return clampNumber(
    Math.exp(-deltaY * AVATAR_CROP_TRACKPAD_PINCH_ZOOM_SENSITIVITY),
    AVATAR_CROP_TRACKPAD_PINCH_MIN_STEP,
    AVATAR_CROP_TRACKPAD_PINCH_MAX_STEP,
  )
}

function pointDistance(left: AvatarCropPoint, right: AvatarCropPoint) {
  return Math.hypot(left.x - right.x, left.y - right.y)
}

function pointCenter(left: AvatarCropPoint, right: AvatarCropPoint): AvatarCropPoint {
  return {
    x: (left.x + right.x) / 2,
    y: (left.y + right.y) / 2,
  }
}

function avatarCropMinScale(image: AvatarCropImageSize, frameSize: number) {
  return Math.max(frameSize / image.width, frameSize / image.height)
}

function clampAvatarCropTransform(
  transform: AvatarCropTransform,
  image: AvatarCropImageSize,
  frameSize: number,
): AvatarCropTransform {
  const minScale = avatarCropMinScale(image, frameSize)
  const scale = Math.max(transform.scale, minScale)
  const renderedWidth = image.width * scale
  const renderedHeight = image.height * scale
  const maxOffsetX = Math.max(0, (renderedWidth - frameSize) / 2)
  const maxOffsetY = Math.max(0, (renderedHeight - frameSize) / 2)
  return {
    scale,
    offsetX: clampNumber(transform.offsetX, -maxOffsetX, maxOffsetX),
    offsetY: clampNumber(transform.offsetY, -maxOffsetY, maxOffsetY),
  }
}

function avatarCropOutputName(fileName: string) {
  const cleanName = fileName.trim().replace(/\.[^.]+$/, '')
  return `${cleanName || 'avatar'}-crop.jpg`
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('头像裁剪失败，请重新选择图片'))
    }, type, quality)
  })
}

async function createCroppedAvatarFile(
  source: AvatarCropSource,
  imageElement: HTMLImageElement,
  transform: AvatarCropTransform,
  frameSize: number,
) {
  const canvas = document.createElement('canvas')
  canvas.width = AVATAR_CROP_OUTPUT_SIZE
  canvas.height = AVATAR_CROP_OUTPUT_SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('当前浏览器不支持头像裁剪')

  const sourceLeft = frameSize / 2 - (imageElement.naturalWidth * transform.scale) / 2 + transform.offsetX
  const sourceTop = frameSize / 2 - (imageElement.naturalHeight * transform.scale) / 2 + transform.offsetY
  const sourceX = clampNumber(-sourceLeft / transform.scale, 0, imageElement.naturalWidth)
  const sourceY = clampNumber(-sourceTop / transform.scale, 0, imageElement.naturalHeight)
  const sourceSize = Math.min(
    frameSize / transform.scale,
    imageElement.naturalWidth - sourceX,
    imageElement.naturalHeight - sourceY,
  )
  if (sourceSize <= 0) throw new Error('头像裁剪区域无效，请重新调整图片')

  context.fillStyle = '#fff'
  context.fillRect(0, 0, AVATAR_CROP_OUTPUT_SIZE, AVATAR_CROP_OUTPUT_SIZE)
  context.drawImage(
    imageElement,
    sourceX,
    sourceY,
    sourceSize,
    sourceSize,
    0,
    0,
    AVATAR_CROP_OUTPUT_SIZE,
    AVATAR_CROP_OUTPUT_SIZE,
  )

  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.92)
  return new File([blob], avatarCropOutputName(source.file.name), {
    type: 'image/jpeg',
    lastModified: Date.now(),
  })
}

type AccountItem = {
  id: string
  routeId: string
  title: string
  excerpt: string
  body: string
  date: string
  category: string
  imageUrl?: string | null
  imageUrls: string[]
  likes: number
  comments: number
  status: string
  kind: 'quick' | 'html'
  rejectReason?: string | null
  detailRoute: string
  source: string
  authorAvatarUrl: string | null
  aiTreasureEngineer: boolean
}

type ProfileMainTab = 'published' | 'liked' | 'shares' | 'settings'
type ProfileItemKindTab = 'html' | 'quick'

type ProfileColumnItem = {
  item: AccountItem
}

type EditUploadImage = {
  id: string
  src: string
  name: string
  file: File
}

type EditPostImagesInput = {
  keptExistingUrls: string[]
  newFiles: File[]
}

type PostActionState = {
  id: string
  action: 'edit' | 'delete' | 'unlike'
} | null

function splitProfileColumns(items: AccountItem[], columnCount: number) {
  const count = Math.max(1, columnCount)
  const columns = Array.from({ length: count }, () => [] as ProfileColumnItem[])
  items.forEach((item, index) => {
    columns[index % count].push({ item })
  })
  return columns
}

function resolveProfileColumnCount() {
  if (typeof window === 'undefined') return 3
  if (window.matchMedia('(max-width: 620px)').matches) return 2
  if (window.matchMedia('(max-width: 1180px)').matches) return 2
  return 3
}

function useProfileColumnCount() {
  const [columnCount, setColumnCount] = useState(resolveProfileColumnCount)

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const mediaQueries = [
      window.matchMedia('(max-width: 1180px)'),
      window.matchMedia('(max-width: 620px)'),
    ]
    const update = () => setColumnCount(resolveProfileColumnCount())
    update()
    mediaQueries.forEach((mediaQuery) => mediaQuery.addEventListener('change', update))
    return () => mediaQueries.forEach((mediaQuery) => mediaQuery.removeEventListener('change', update))
  }, [])

  return columnCount
}

const postStatusLabels: Record<string, string> = {
  PENDING: '待审核',
  APPROVED: '已发布',
  REJECTED: '未通过',
  DELETED: '已删除',
}

const todayTopics = ['一句话，也可以有画面', '用 AI 把脑洞真正实现', '把作品发布到作品广场', '让同频的人看见你']

function authViewFromPath(): AuthView {
  if (window.location.pathname === '/register') return 'register'
  return new URLSearchParams(window.location.search).get('mode') === 'register' ? 'register' : 'login'
}

function userFromApi(user: UserMe): AccountUser {
  const phone = user.phone || user.email || ''
  return {
    id: user.id,
    name: user.display_name || phone,
    phone: maskPhone(phone),
    avatarUrl: user.avatar_url,
    lycheeCount: Number.isFinite(user.lychee_count) ? user.lychee_count : 0,
    createdAt: user.created_at,
  }
}

function appendAvatarCacheBuster(url: string, version = Date.now()) {
  const hashIndex = url.indexOf('#')
  const base = hashIndex >= 0 ? url.slice(0, hashIndex) : url
  const hash = hashIndex >= 0 ? url.slice(hashIndex) : ''
  const connector = base.includes('?') ? '&' : '?'
  return `${base}${connector}avatarUpdated=${version}${hash}`
}

function userWithFreshAvatar(user: AccountUser) {
  if (!user.avatarUrl) return user
  return {
    ...user,
    avatarUrl: appendAvatarCacheBuster(user.avatarUrl),
  }
}

function maskPhone(value: string) {
  const digits = value.replace(/\D/g, '')
  if (digits.length < 7) return value
  return `${digits.slice(0, 3)}****${digits.slice(-4)}`
}

function dateLabel(value?: string) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function fullDateLabel(value?: string | null) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function stripPostHtml(value?: string | null) {
  return (value ?? '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

function compactPostText(value: string | null | undefined, maxLength: number) {
  const text = (value ?? '').replace(/\s+/g, ' ').trim()
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text
}

function isRetiredSkillPost(post: ApiPost) {
  return String(post.content_type ?? post.contentType ?? '').toUpperCase() === 'AI_SKILL'
}

function itemFromPost(post: ApiPost): AccountItem {
  const routeId = postRouteId(post)
  const kind: AccountItem['kind'] = post.type === 'html'
    ? 'html'
    : post.content_type === 'HTML' || post.content_type === 'AI_TOOL'
      ? 'html'
      : 'quick'
  const plainText = post.excerpt || post.plain_body || stripPostHtml(post.body || post.html) || (kind === 'html' ? '这个作品还没有介绍。' : '这个需求还没有补充。')
  const body = post.body || post.plain_body || post.excerpt || stripPostHtml(post.html) || plainText
  const status = post.status || 'PENDING'
  const detailRoute = kind === 'html'
    ? `/works/${encodeURIComponent(routeId)}`
    : `/brainstorm/${encodeURIComponent(routeId)}`
  const source = typeof post.author === 'string' ? post.author : post.author?.nickname || '同学'
  const authorAvatarUrl = typeof post.author === 'string'
    ? null
    : normalizeBackendDocumentUrl(post.author?.avatar_url ?? null) ?? post.author?.avatar_url ?? null
  const aiTreasureEngineer = typeof post.author === 'string'
    ? false
    : Boolean(post.author?.ai_treasure_engineer ?? post.author?.aiTreasureEngineer)
  const assetImages = post.assets?.filter((asset) => {
    const mime = asset.mime_type?.toLowerCase() ?? ''
    return mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(asset.url)
  }).map((asset) => asset.url) ?? []
  const imageUrls = Array.from(new Set([
    post.cover_image_url,
    post.image_url,
    ...(post.images ?? []),
    ...assetImages,
  ].filter((url): url is string => Boolean(url))))
  return {
    id: String(post.id),
    routeId,
    title: compactPostText(post.title || post.excerpt || post.plain_body || stripPostHtml(post.body || post.html), 34) || (kind === 'html' ? '未命名作品' : '未命名需求'),
    excerpt: compactPostText(plainText, 92),
    body,
    date: dateLabel(post.created_at),
    category: post.category || post.address || '作品',
    imageUrl: imageUrls[0] || null,
    imageUrls,
    likes: post.like_count ?? 0,
    comments: post.comment_count ?? 0,
    status: postStatusLabels[status] || status,
    kind,
    rejectReason: post.reject_reason ?? null,
    detailRoute,
    source,
    authorAvatarUrl,
    aiTreasureEngineer,
  }
}

export function AccountRoutes() {
  const [theme, setTheme] = useState<ThemeMode>(() => readTheme())

  useEffect(() => {
    writeTheme(theme)
  }, [theme])

  const handleThemeChange = useCallback((nextTheme: ThemeMode) => {
    setTheme(nextTheme)
    writeTheme(nextTheme)
  }, [])

  const pathname = window.location.pathname
  if (pathname === '/login' || pathname === '/register') return <AuthPage initialView={authViewFromPath()} />
  return (
    <ProfilePage
      theme={theme}
      onThemeChange={handleThemeChange}
    />
  )
}

function Brand() {
  return (
    <a className="account-brand" href="/" aria-label="回到 Aha！广场">
      <img className="brand-logo" src="/aha-logo-horizontal.svg" alt="Aha！灵光一现" />
    </a>
  )
}

function ProfileRouteBrand() {
  return (
    <a className="profile-route-brand" href="/" aria-label="回到 Aha！广场">
      <img className="brand-logo" src="/aha-logo-horizontal.svg" alt="Aha！灵光一现" />
    </a>
  )
}

export function AuthPage({
  initialView,
  modal = false,
  successFallback = '/',
  onSuccess,
}: {
  initialView: AuthView
  modal?: boolean
  successFallback?: string
  onSuccess?: (returnTo: string) => void | Promise<void>
}) {
  const [view, setView] = useState<AuthView>(initialView)
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [smsCode, setSmsCode] = useState('')
  const [inviteCode, setInviteCode] = useState(() => (
    new URLSearchParams(window.location.search).get('inviteCode')?.trim().slice(0, 32) ?? ''
  ))
  const [visible, setVisible] = useState(false)
  const [message, setMessage] = useState(takeAuthPrompt)
  const [submitting, setSubmitting] = useState(false)
  const [submitKind, setSubmitKind] = useState<'primary' | null>(null)
  const [smsSending, setSmsSending] = useState(false)
  const [smsCooldown, setSmsCooldown] = useState(0)
  const [captchaToken, setCaptchaToken] = useState('')
  const [captchaStatus, setCaptchaStatus] = useState<CaptchaStatus>('loading')
  const [captchaRefreshKey, setCaptchaRefreshKey] = useState(0)
  const [captchaConfig, setCaptchaConfig] = useState<CaptchaConfig | null>(null)
  const [policyAccepted, setPolicyAccepted] = useState(false)
  const captchaVerifierRef = useRef<CaptchaVerifier | null>(null)
  const captchaReadyWaitersRef = useRef<CaptchaReadyWaiter[]>([])
  const referralOpenReportedRef = useRef(false)

  const isRegister = view === 'register'
  const isReset = view === 'reset'
  const captchaConfigReady = captchaConfig !== null
  const captchaEnabled = captchaConfig?.enabled ?? false
  const captchaReady = captchaConfigReady && (!captchaEnabled || captchaStatus === 'challenge' || captchaStatus === 'verified')

  useEffect(() => {
    let alive = true
    fetchCaptchaConfig()
      .then((config) => {
        if (!alive) return
        if (typeof config?.enabled !== 'boolean') {
          setCaptchaConfig({ enabled: false, provider: 'aliyun' })
          setCaptchaStatus('verified')
          return
        }
        setCaptchaConfig(config)
        setCaptchaStatus(config.enabled ? 'loading' : 'verified')
      })
      .catch(() => {
        if (!alive) return
        setCaptchaConfig({ enabled: true, provider: 'aliyun', region: 'cn', prefix: '', scene_id: '' })
        setCaptchaStatus('error')
        setMessage('安全验证配置获取失败，请刷新后再试')
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (initialView !== 'register' || referralOpenReportedRef.current) return
    const landingInviteCode = new URLSearchParams(window.location.search).get('inviteCode')?.trim()
    if (!landingInviteCode) return
    referralOpenReportedRef.current = true
    void recordAnalyticsEvent({
      eventName: 'REFERRAL_LINK_OPEN',
      pageKey: 'register',
      source: 'invite_link',
    }).catch(() => undefined)
  }, [initialView])

  const handleCaptchaReady = useCallback((verify: CaptchaVerifier | null) => {
    captchaVerifierRef.current = verify
    if (!verify) return
    const waiters = captchaReadyWaitersRef.current.splice(0)
    waiters.forEach((waiter) => {
      window.clearTimeout(waiter.timer)
      waiter.resolve()
    })
  }, [])

  useEffect(() => () => {
    const waiters = captchaReadyWaitersRef.current.splice(0)
    waiters.forEach((waiter) => {
      window.clearTimeout(waiter.timer)
      waiter.reject(new Error('安全验证已关闭'))
    })
  }, [])

  useEffect(() => {
    if (smsCooldown <= 0) return
    const timer = window.setTimeout(() => {
      setSmsCooldown((current) => Math.max(0, current - 1))
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [smsCooldown])

  function waitForCaptchaReady() {
    if (captchaVerifierRef.current) return Promise.resolve()
    return new Promise<void>((resolve, reject) => {
      const waiter: CaptchaReadyWaiter = {
        resolve,
        reject,
        timer: 0,
      }
      waiter.timer = window.setTimeout(() => {
        captchaReadyWaitersRef.current = captchaReadyWaitersRef.current.filter((item) => item !== waiter)
        reject(new Error('安全验证准备超时，请刷新后再试'))
      }, ALIYUN_CAPTCHA_READY_TIMEOUT_MS)
      captchaReadyWaitersRef.current.push(waiter)
    })
  }

  function resetCaptcha(_options: { silent?: boolean } = {}) {
    setCaptchaToken('')
    if (!captchaEnabled) {
      setCaptchaStatus('verified')
      return true
    }
    captchaVerifierRef.current = null
    setCaptchaStatus('loading')
    setCaptchaRefreshKey((current) => current + 1)
    return true
  }

  async function requestCaptchaToken() {
    if (!captchaConfigReady) {
      throw new Error('安全验证加载中，请稍等')
    }
    if (!captchaEnabled) return ''
    if (!captchaConfig || !getCaptchaSceneId(captchaConfig) || !getCaptchaPrefix(captchaConfig)) {
      setCaptchaStatus('error')
      throw new Error('当前环境缺少安全验证配置，请刷新或联系管理员')
    }
    if (!captchaVerifierRef.current) await waitForCaptchaReady()
    const verify = captchaVerifierRef.current
    if (!verify) throw new Error('安全验证还未准备好，请稍后再试')
    return verify()
  }

  function isCaptchaRetryError(error: unknown) {
    const code = getApiErrorCode(error)
    const message = error instanceof Error ? error.message : String(error)
    return code === 'CAPTCHA_REQUIRED' ||
      code === 'CAPTCHA_FAILED' ||
      message.includes('CAPTCHA_REQUIRED') ||
      message.includes('CAPTCHA_FAILED') ||
      message.includes('F008') ||
      message.includes('过期') ||
      message.includes('重复提交') ||
      message.includes('请先完成安全验证') ||
      message.includes('安全校验没有通过')
  }

  function formatAuthError(error: unknown) {
    const code = getApiErrorCode(error)
    const message = error instanceof Error ? error.message : String(error)
    if (code === 'F001' || message.includes('F001')) return '安全验证风险校验未通过，请重新验证或稍后再试'
    if (code === 'F008' || message.includes('F008') || message.includes('重复提交')) return '安全验证已失效，请重新验证'
    if (code === 'F014' || message.includes('F014') || message.includes('过期')) return '安全验证已过期，请重新验证'
    if (message.includes('verifyResult') || message.includes('VerifyResult')) return '安全验证没有通过，请重试'
    return toUserError(error, '登录操作失败，请稍后重试').message
  }

  async function withCaptchaRetry<T>(operation: (token: string) => Promise<T>) {
    const token = await requestCaptchaToken()
    try {
      return await operation(token)
    } catch (error) {
      if (!captchaEnabled || !isCaptchaRetryError(error)) throw error
      resetCaptcha({ silent: true })
      await waitForCaptchaReady()
      const retryToken = await requestCaptchaToken()
      return operation(retryToken)
    }
  }

  function switchView(next: AuthView) {
    setView(next)
    setMessage('')
    setSmsCode('')
    setPassword('')
    setConfirmPassword('')
    setSmsCooldown(0)
    if (next !== 'register') setPolicyAccepted(false)
    resetCaptcha({ silent: true })
    const inviteQuery = inviteCode.trim()
      ? `?${new URLSearchParams({ inviteCode: inviteCode.trim() }).toString()}`
      : ''
    if (!modal) {
      window.history.replaceState({}, '', `${next === 'register' ? '/register' : '/login'}${inviteQuery}`)
    }
  }

  async function requestSms() {
    setMessage('')
    if (!phone.trim()) {
      setMessage('请输入手机号')
      return
    }
    setSmsSending(true)
    try {
      await withCaptchaRetry((token) => sendSmsCode(phone.trim(), token, isReset ? 'reset_password' : 'register'))
      setMessage('验证码已发送')
      setSmsCooldown(60)
    } catch (error) {
      setMessage(formatAuthError(error))
    } finally {
      setSmsSending(false)
      resetCaptcha({ silent: true })
    }
  }

  async function submit() {
    setMessage('')
    if (!phone.trim() || !password.trim()) {
      setMessage('请输入手机号和密码')
      return
    }
    if ((isRegister || isReset) && password !== confirmPassword) {
      setMessage('两次密码不一致')
      return
    }
    if ((isRegister || isReset) && !smsCode.trim()) {
      setMessage('请输入验证码')
      return
    }
    if (!isReset && !policyAccepted) {
      setMessage('请先勾选同意用户协议和隐私政策')
      return
    }
    setSubmitKind('primary')
    setSubmitting(true)
    try {
      if (isRegister) {
        const registered = await withCaptchaRetry((token) => registerRequest(phone.trim(), password, token, undefined, smsCode.trim(), inviteCode))
        requestGuideAfterRegister(registered.user.id)
      } else if (isReset) {
        await withCaptchaRetry((token) => resetPasswordRequest(phone.trim(), smsCode.trim(), password, token))
        switchView('login')
        setMessage('密码已重置，请登录')
        return
      } else {
        await withCaptchaRetry((token) => loginRequest(phone.trim(), password, token))
      }
      const returnTo = takeAuthReturnTo(successFallback)
      if (onSuccess) await onSuccess(returnTo)
      else window.location.href = returnTo
    } catch (error) {
      setMessage(formatAuthError(error))
    } finally {
      setSubmitting(false)
      setSubmitKind(null)
      resetCaptcha({ silent: true })
    }
  }

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    void submit()
  }

  return (
    <main className={`account-page auth-route-page${modal ? ' auth-dialog-page' : ''}`}>
      {!modal ? <Decor /> : null}
      {!modal ? <Brand /> : null}
      <section className="auth-route-grid">
        <div className="auth-route-left">
          <form className="auth-route-card" onSubmit={submitForm}>
            <div className="auth-route-intro">
              <span className="auth-route-logo">
                <img className="auth-route-icon auth-route-icon-day" src="/aha-logo-horizontal.svg" alt="Aha！灵光一现" />
                <img className="auth-route-icon auth-route-icon-night" src="/aha-logo-horizontal-night.svg" alt="Aha！灵光一现" />
              </span>
              <h1 id={modal ? 'auth-dialog-title' : 'auth-route-title'}>
                {isRegister ? '创建你的 Aha！账号' : isReset ? '找回 Aha！账号' : '欢迎来到 Aha！社区'}
              </h1>
            </div>
            <div className="auth-route-fields">
              <label>
                <input value={phone} inputMode="tel" autoComplete="tel" onChange={(event) => setPhone(event.currentTarget.value)} placeholder="手机号" />
              </label>
              {(isRegister || isReset) && (
                <label className="auth-route-code">
                  <input value={smsCode} inputMode="numeric" autoComplete="one-time-code" onChange={(event) => setSmsCode(event.currentTarget.value)} placeholder="验证码" />
                  <button type="button" disabled={smsSending || smsCooldown > 0 || submitting || !captchaReady} onClick={requestSms}>{smsSending ? '发送中' : smsCooldown > 0 ? `${smsCooldown}s` : '获取验证码'}</button>
                </label>
              )}
              <label className="auth-password-field">
                <input value={password} autoComplete={isRegister || isReset ? 'new-password' : 'current-password'} onChange={(event) => setPassword(event.currentTarget.value)} placeholder={isRegister || isReset ? '设置新密码' : '密码'} type={visible ? 'text' : 'password'} />
                <button type="button" aria-label={visible ? '隐藏密码' : '显示密码'} onClick={() => setVisible(!visible)}><Eye size={20} /></button>
              </label>
              {(isRegister || isReset) && (
                <label className="auth-password-field">
                  <input value={confirmPassword} autoComplete="new-password" onChange={(event) => setConfirmPassword(event.currentTarget.value)} placeholder="确认密码" type={visible ? 'text' : 'password'} />
                </label>
              )}
              {isRegister ? (
                <label className="auth-route-invite">
                  <span>邀请码（选填）</span>
                  <input
                    value={inviteCode}
                    maxLength={32}
                    autoComplete="off"
                    onChange={(event) => setInviteCode(event.currentTarget.value)}
                    placeholder="请输入邀请码"
                  />
                </label>
              ) : null}
            </div>
            {captchaEnabled && captchaConfig ? (
              <AliyunCaptchaBox
                config={captchaConfig}
                refreshKey={captchaRefreshKey}
                onReady={handleCaptchaReady}
                onToken={setCaptchaToken}
                onStatus={setCaptchaStatus}
                onError={setMessage}
              />
            ) : null}
            {!isRegister && !isReset ? (
              <div className="auth-route-login-options">
                <label className="auth-route-agreement">
                  <input type="checkbox" checked={policyAccepted} onChange={(event) => setPolicyAccepted(event.currentTarget.checked)} />
                  <span>
                    我已阅读并同意
                    <a href="/legal/user-agreement">用户协议</a>
                    和
                    <a href="/legal/privacy-policy">隐私政策</a>
                  </span>
                </label>
                <button className="auth-route-link-button" type="button" onClick={() => switchView('reset')}>忘记密码？</button>
              </div>
            ) : isRegister ? (
              <div className="auth-route-policy auth-route-policy-check">
                <label>
                  <input type="checkbox" checked={policyAccepted} onChange={(event) => setPolicyAccepted(event.currentTarget.checked)} />
                  <span>我已阅读并同意</span>
                </label>
                <a href="/legal/user-agreement">《用户协议》</a>
                <span>与</span>
                <a href="/legal/privacy-policy">《隐私政策》</a>
              </div>
            ) : null}
            {message && <p className="auth-route-message" role="status">{message}</p>}
            <button
              className="auth-route-submit"
              type="submit"
              disabled={submitting || !captchaReady || (!isReset && !policyAccepted)}
            >
              {submitKind === 'primary' ? '提交中' : isRegister ? '注册' : isReset ? '重置密码' : '登录'}
            </button>
            <p className="auth-route-switch-prompt">
              {isRegister ? '已有 Aha！账号？' : isReset ? '想起密码了？' : '还没有 Aha！账号？'}
              <button
                className="auth-route-link-button"
                type="button"
                onClick={() => switchView(isRegister || isReset ? 'login' : 'register')}
              >
                {isRegister ? '立即登录' : isReset ? '返回登录' : '立即注册'}
              </button>
            </p>
          </form>
        </div>
      </section>
    </main>
  )
}

function MemoryShowcase() {
  return (
    <aside className="memory-showcase" aria-label="在 Aha！灵光一现，你可以这样表达">
      <div className="showcase-paper">
        <div className="showcase-stamp">
          <img className="brand-logo" src="/aha-logo-horizontal.svg" alt="Aha！灵光一现" />
        </div>
        <LycheeSketch className="showcase-sketch-top" />
        <div className="showcase-card">
          <h2>在 Aha！灵光一现，你可以这样表达</h2>
          <ul>
            {todayTopics.map((topic) => (
              <li key={topic}>
                <span>{topic}</span>
                <ChevronRight size={24} />
              </li>
            ))}
          </ul>
          <div className="showcase-divider"><LycheeSeed /></div>
        </div>
        <LycheeBranch className="showcase-branch" />
      </div>
    </aside>
  )
}

function ProfilePage({
  theme,
  onThemeChange,
}: {
  theme: ThemeMode
  onThemeChange: (theme: ThemeMode) => void
}) {
  const [user, setUser] = useState<AccountUser | null>(null)
  const [published, setPublished] = useState<AccountItem[]>([])
  const [liked, setLiked] = useState<AccountItem[]>([])
  const [approvedCount, setApprovedCount] = useState(0)
  const [likedCount, setLikedCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [publishedLoadingMore, setPublishedLoadingMore] = useState(false)
  const [publishedHasMore, setPublishedHasMore] = useState(false)
  const [publishedNextPage, setPublishedNextPage] = useState(1)
  const [likedLoadingMore, setLikedLoadingMore] = useState(false)
  const [likedHasMore, setLikedHasMore] = useState(false)
  const [likedNextPage, setLikedNextPage] = useState(1)
  const [postAction, setPostAction] = useState<PostActionState>(null)
  const [deleteTarget, setDeleteTarget] = useState<AccountItem | null>(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 2600)
    return () => window.clearTimeout(timer)
  }, [notice])

  async function loadProfile(signal?: { alive: boolean }) {
    setLoading(true)
    if (!getToken()) {
      window.location.href = '/login'
      return
    }
    try {
      const currentPostsRequest = fetchMyPosts({ page: 0, size: PROFILE_PAGE_SIZE, fresh: true }).catch(() => null)
      const likedPostsRequest = fetchMyLikedPosts({ page: 0, size: PROFILE_PAGE_SIZE }).catch(() => null)
      const approvedPostsRequest = fetchMyPosts({ size: 1, status: 'APPROVED', fresh: true }).catch(() => null)
      const [me, postsPage, likedPage, approvedPage] = await Promise.all([
        fetchMe(),
        currentPostsRequest,
        likedPostsRequest,
        approvedPostsRequest,
      ])
      if (signal && !signal.alive) return
      if (!me) {
        window.location.href = '/login'
        return
      }
      setUser(userFromApi(me))
      setPublished(postsPage?.items?.filter((post) => !isRetiredSkillPost(post)).map(itemFromPost) ?? [])
      setLiked(likedPage?.items?.filter((post) => !isRetiredSkillPost(post)).map(itemFromPost) ?? [])
      setApprovedCount(approvedPage?.total_elements ?? 0)
      setLikedCount(likedPage?.total_elements ?? 0)
      setPublishedHasMore(Boolean(postsPage?.has_next))
      setPublishedNextPage(1)
      setLikedHasMore(Boolean(likedPage?.has_next))
      setLikedNextPage(1)
    } catch (error) {
      if (signal && !signal.alive) return
      setNotice(toUserError(error, '操作失败，请稍后重试').message)
    } finally {
      if (!signal || signal.alive) setLoading(false)
    }
  }

  const loadMorePublished = useCallback(() => {
    if (loading || publishedLoadingMore || !publishedHasMore) return
    setPublishedLoadingMore(true)
    fetchMyPosts({ page: publishedNextPage, size: PROFILE_PAGE_SIZE, fresh: true })
      .then((page) => {
        setPublished((current) => {
          const existingIds = new Set(current.map((item) => item.id))
          return [...current, ...page.items.filter((post) => !isRetiredSkillPost(post)).map(itemFromPost).filter((item) => !existingIds.has(item.id))]
        })
        setPublishedHasMore(page.has_next)
        setPublishedNextPage((current) => current + 1)
      })
      .catch((error) => setNotice(toUserError(error, '操作失败，请稍后重试').message))
      .finally(() => setPublishedLoadingMore(false))
  }, [loading, publishedHasMore, publishedLoadingMore, publishedNextPage])

  const loadMoreLiked = useCallback(() => {
    if (loading || likedLoadingMore || !likedHasMore) return
    setLikedLoadingMore(true)
    fetchMyLikedPosts({ page: likedNextPage, size: PROFILE_PAGE_SIZE })
      .then((page) => {
        setLiked((current) => {
          const existingIds = new Set(current.map((item) => item.id))
          return [...current, ...page.items.filter((post) => !isRetiredSkillPost(post)).map(itemFromPost).filter((item) => !existingIds.has(item.id))]
        })
        setLikedHasMore(page.has_next)
        setLikedNextPage((current) => current + 1)
      })
      .catch((error) => setNotice(toUserError(error, '操作失败，请稍后重试').message))
      .finally(() => setLikedLoadingMore(false))
  }, [likedHasMore, likedLoadingMore, likedNextPage, loading])

  useEffect(() => {
    const signal = { alive: true }
    void loadProfile(signal)
    return () => {
      signal.alive = false
    }
  }, [])

  async function logout() {
    await logoutRequest()
    window.location.href = '/login'
  }

  async function handleUserChange(nextUser: AccountUser) {
    setUser(nextUser)
  }

  async function deleteAccount() {
    await deleteMe()
    window.location.href = '/login'
  }

  async function editPost(item: AccountItem, nextBody: string, imageInput?: EditPostImagesInput) {
    if (item.kind === 'html') {
      setNotice('HTML 类型发布后暂不支持编辑')
      return false
    }
    const body = nextBody.trim()
    if (!body) {
      setNotice('内容不能为空')
      return false
    }
    setPostAction({ id: item.id, action: 'edit' })
    try {
      if (imageInput && imageInput.keptExistingUrls.length + imageInput.newFiles.length > 9) {
        setNotice('图片最多 9 张')
        return false
      }
      const imageSizeIssue = imageInput?.newFiles.map(getImageUploadSizeIssue).find(Boolean)
      if (imageSizeIssue) {
        setNotice(imageSizeIssue)
        return false
      }
      const updateBody = imageInput
        ? {
            body,
            contentType: 'TEXT' as const,
            retainedImageUrls: imageInput.keptExistingUrls,
            images: imageInput.newFiles,
          }
        : {
            body,
            contentType: 'TEXT' as const,
          }
      await updatePost(item.routeId, updateBody)
      setNotice('发布内容已更新')
      await loadProfile()
      return true
    } catch (error) {
      setNotice(toUserError(error, '内容更新失败，请稍后重试').message)
      return false
    } finally {
      setPostAction(null)
    }
  }

  function removePost(item: AccountItem) {
    if (postAction) return
    setDeleteTarget(item)
  }

  async function confirmRemovePost() {
    const item = deleteTarget
    if (!item || postAction) return
    setPostAction({ id: item.id, action: 'delete' })
    try {
      await deletePost(item.routeId)
      setDeleteTarget(null)
      setNotice('发布已删除')
      await loadProfile()
    } catch (error) {
      setNotice(toUserError(error, '删除失败，请稍后重试').message)
    } finally {
      setPostAction(null)
    }
  }

  async function removeLike(item: AccountItem) {
    setPostAction({ id: item.id, action: 'unlike' })
    try {
      await unlikePost(item.routeId)
      setLiked((current) => current.filter((likedItem) => likedItem.id !== item.id))
      setLikedCount((current) => Math.max(0, current - 1))
      setNotice('已取消收藏')
    } catch (error) {
      setNotice(toUserError(error, '取消收藏失败，请稍后重试').message)
    } finally {
      setPostAction(null)
    }
  }

  function viewPost(item: AccountItem) {
    if (item.kind === 'html') {
      window.open(item.detailRoute, '_blank', 'noopener,noreferrer')
      return
    }
    window.location.href = item.detailRoute
  }

  return (
    <main className="account-page profile-route-page">
      <ProfileRouteBrand />
      <section className="profile-route-layout">
        <aside className="profile-route-sidebar" aria-label="账户概览">
          {user && <ProfileCard user={user} approvedCount={approvedCount} likedCount={likedCount} onUserChange={handleUserChange} />}
        </aside>
        <section className="profile-route-main" aria-label="个人中心" tabIndex={-1}>
          {loading && !user ? null : null}
          {user && (
            <ProfileOverview
              accountActions={<AccountActions onDeleteAccount={deleteAccount} onLogout={logout} />}
              user={user}
              approvedCount={approvedCount}
              likedItems={liked}
              likedHasMore={likedHasMore}
              likedLoadingMore={likedLoadingMore}
              publishedItems={published}
              publishedHasMore={publishedHasMore}
              publishedLoadingMore={publishedLoadingMore}
              publishedLoading={loading}
              postAction={postAction}
              theme={theme}
              onThemeChange={onThemeChange}
              onEditPost={editPost}
              onDeletePost={removePost}
              onLoadMoreLiked={loadMoreLiked}
              onLoadMorePublished={loadMorePublished}
              onUnlikePost={removeLike}
              onViewPost={viewPost}
            />
          )}
          {notice ? <AhaToast variant="inline">{notice}</AhaToast> : null}
        </section>
      </section>
      {deleteTarget ? createPortal((
        <div className="create-delete-overlay account-post-delete-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !postAction) setDeleteTarget(null)
        }}>
          <section
            className="create-delete-dialog account-post-delete-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-post-delete-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button type="button" aria-label="关闭删除确认" disabled={Boolean(postAction)} onClick={() => setDeleteTarget(null)}>
              <X size={18} />
            </button>
            <h2 id="account-post-delete-title">删除作品</h2>
            <p>删除后，这个作品会从个人中心列表里移除。</p>
            <footer>
              <button type="button" disabled={Boolean(postAction)} onClick={() => setDeleteTarget(null)}>取消</button>
              <button type="button" disabled={Boolean(postAction)} onClick={() => void confirmRemovePost()}>
                {postAction?.action === 'delete' ? '删除中' : '删除'}
              </button>
            </footer>
          </section>
        </div>
      ), document.body) : null}
    </main>
  )
}

function AccountActions({
  onDeleteAccount,
  onLogout,
}: {
  onDeleteAccount: () => Promise<void>
  onLogout: () => Promise<void>
}) {
  const [message, setMessage] = useState('')
  const [working, setWorking] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)

  async function runLogout() {
    setMessage('')
    setWorking(true)
    try {
      await onLogout()
    } catch (error) {
      setMessage(toUserError(error, '修改失败，请稍后重试').message)
    } finally {
      setWorking(false)
    }
  }

  async function confirmDeleteAccount() {
    setMessage('')
    setWorking(true)
    try {
      await onDeleteAccount()
      setDeleteConfirmOpen(false)
    } catch (error) {
      setMessage(toUserError(error, '修改失败，请稍后重试').message)
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="profile-sidebar-actions">
      <button type="button" disabled={working} onClick={() => void runLogout()}>
        {working ? '处理中' : '退出登录'}
      </button>
      <span aria-hidden="true" />
      <button className="is-danger" type="button" disabled={working} onClick={() => setDeleteConfirmOpen(true)}>
        注销当前账号
      </button>
      {message && <p className="profile-form-message" role="status">{message}</p>}
      {deleteConfirmOpen ? createPortal((
        <div className="create-delete-overlay account-delete-confirm-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !working) setDeleteConfirmOpen(false)
        }}>
          <section
            className="create-delete-dialog account-delete-confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-delete-confirm-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button type="button" aria-label="关闭注销确认" disabled={working} onClick={() => setDeleteConfirmOpen(false)}>
              <X size={18} />
            </button>
            <h2 id="account-delete-confirm-title">确认注销当前账号？</h2>
            <p>注销后你会退出登录，账号相关数据将被清除。</p>
            <p className="account-delete-confirm-warning">你的会员权益也会被清空，已支付费用不会退回。</p>
            <footer>
              <button className="account-delete-confirm-cancel" type="button" disabled={working} onClick={() => setDeleteConfirmOpen(false)}>取消</button>
              <button className="account-delete-confirm-submit" type="button" disabled={working} onClick={() => void confirmDeleteAccount()}>
                {working ? '正在注销' : '确认注销'}
              </button>
            </footer>
          </section>
        </div>
      ), document.body) : null}
    </div>
  )
}

function ProfileCard({
  approvedCount,
  likedCount,
  onUserChange,
  user,
}: {
  approvedCount: number
  likedCount: number
  onUserChange: (user: AccountUser) => void
  user: AccountUser
}) {
  const [editingName, setEditingName] = useState(false)
  const [nickname, setNickname] = useState(user.name)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [avatarCropSource, setAvatarCropSource] = useState<AvatarCropSource | null>(null)
  const savingRef = useRef(false)
  const nicknameInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setNickname(user.name)
  }, [user.name])

  useEffect(() => {
    if (!editingName) return
    const frame = window.requestAnimationFrame(() => {
      nicknameInputRef.current?.focus()
      nicknameInputRef.current?.select()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [editingName])

  useEffect(() => {
    return () => {
      if (avatarCropSource) URL.revokeObjectURL(avatarCropSource.url)
    }
  }, [avatarCropSource])

  async function saveNickname() {
    if (savingRef.current) return
    const nextName = nickname.trim()
    if (!nextName) {
      setNickname(user.name)
      setEditingName(false)
      return
    }
    if (nextName === user.name) {
      setEditingName(false)
      return
    }
    setNickname(nextName)
    savingRef.current = true
    setSaving(true)
    setMessage('')
    try {
      const next = await updateMe({ nickname: nextName })
      onUserChange(userFromApi(next))
      setEditingName(false)
      setMessage('')
    } catch (error) {
      setMessage(toUserError(error, '操作失败，请稍后重试').message)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  function handleNameKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault()
      void saveNickname()
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      setNickname(user.name)
      setEditingName(false)
    }
  }

  async function uploadAvatar(file: File | null | undefined) {
    if (!file) return
    if (savingRef.current) return
    savingRef.current = true
    setSaving(true)
    setMessage('')
    try {
      const next = await updateMe({ avatar: file })
      const fresh = await fetchMe({ force: true }).catch(() => next)
      onUserChange(userWithFreshAvatar(userFromApi(fresh ?? next)))
      setMessage('')
    } catch (error) {
      setMessage(toUserError(error, '操作失败，请稍后重试').message)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  function closeAvatarCrop() {
    setAvatarCropSource((source) => {
      if (source) URL.revokeObjectURL(source.url)
      return null
    })
  }

  function startAvatarCrop(file: File | null | undefined) {
    if (!file || savingRef.current) return
    const sizeIssue = getImageUploadSizeIssue(file)
    if (sizeIssue) {
      setMessage(sizeIssue)
      return
    }
    setMessage('')
    setAvatarCropSource((source) => {
      if (source) URL.revokeObjectURL(source.url)
      return { file, url: URL.createObjectURL(file) }
    })
  }

  function confirmAvatarCrop(file: File) {
    closeAvatarCrop()
    void uploadAvatar(file)
  }

  return (
    <section className="profile-route-card">
      <div className="profile-route-user">
        <Avatar user={user} saving={saving} onAvatarSelected={startAvatarCrop} />
        <div className="profile-route-user-main">
          <div className="profile-name-line">
            {editingName ? (
              <input
                ref={nicknameInputRef}
                value={nickname}
                maxLength={64}
                onChange={(event) => setNickname(event.currentTarget.value)}
                onKeyDown={handleNameKey}
              />
            ) : (
              <h2>{user.name}</h2>
            )}
            <button
              type="button"
              aria-label={editingName ? '保存昵称' : '编辑昵称'}
              disabled={saving}
              onClick={() => {
                if (editingName) void saveNickname()
                else {
                  setMessage('')
                  setEditingName(true)
                }
              }}
            >
              {editingName ? <Check size={26} /> : <Pencil size={20} />}
            </button>
          </div>
          <div className="profile-route-meta">
            <p><span>ID</span><strong>{user.id}</strong></p>
            <p><span>加入于</span><strong>{fullDateLabel(user.createdAt)}</strong></p>
          </div>
          <div className="profile-route-stats">
            <span><strong>{approvedCount}</strong>条发布</span>
            <span><strong>{likedCount}</strong>个收藏</span>
          </div>
        </div>
      </div>
      <div className="profile-save-slot">
        {message && (
          <p className="profile-card-message" role="status">
            <span>{message}</span>
          </p>
        )}
      </div>
      {avatarCropSource && (
        <AvatarCropDialog
          source={avatarCropSource}
          onCancel={closeAvatarCrop}
          onConfirm={confirmAvatarCrop}
        />
      )}
    </section>
  )
}

function Avatar({
  onAvatarSelected,
  saving,
  user,
}: {
  onAvatarSelected: (file: File | null | undefined) => void
  saving: boolean
  user: AccountUser
}) {
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    setImageFailed(false)
  }, [user.avatarUrl])

  const showAvatarImage = Boolean(user.avatarUrl && !imageFailed)

  return (
    <label className="profile-route-avatar">
      {showAvatarImage ? (
        <img className="profile-route-avatar-image" src={user.avatarUrl ?? ''} alt="" onError={() => setImageFailed(true)} />
      ) : (
        <strong className="profile-avatar-fallback">{user.name.trim().slice(0, 1) || '我'}</strong>
      )}
      <input
        type="file"
        accept="image/*"
        disabled={saving}
        onChange={(event) => {
          onAvatarSelected(event.currentTarget.files?.[0])
          event.currentTarget.value = ''
        }}
      />
      <span>{saving ? '保存中' : '换头像'}</span>
    </label>
  )
}

function AvatarCropDialog({
  onCancel,
  onConfirm,
  source,
}: {
  onCancel: () => void
  onConfirm: (file: File) => void
  source: AvatarCropSource
}) {
  const frameRef = useRef<HTMLDivElement | null>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)
  const activePointersRef = useRef(new Map<number, AvatarCropPoint>())
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    startOffsetX: number
    startOffsetY: number
  } | null>(null)
  const pinchRef = useRef<AvatarCropPinch | null>(null)
  const transformRef = useRef<AvatarCropTransform>({ scale: 1, offsetX: 0, offsetY: 0 })
  const [imageSize, setImageSize] = useState<AvatarCropImageSize | null>(null)
  const [minScale, setMinScale] = useState(1)
  const [maxScale, setMaxScale] = useState(4)
  const [transform, setTransform] = useState<AvatarCropTransform>({ scale: 1, offsetX: 0, offsetY: 0 })
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState('')

  const getFrameSize = useCallback(() => {
    return frameRef.current?.getBoundingClientRect().width || 320
  }, [])

  const clientPointToFrameLocal = useCallback((point: AvatarCropPoint, clampToFrame = false): AvatarCropPoint => {
    const rect = frameRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    const clientX = clampToFrame ? clampNumber(point.x, rect.left, rect.right) : point.x
    const clientY = clampToFrame ? clampNumber(point.y, rect.top, rect.bottom) : point.y
    return {
      x: clientX - rect.left - rect.width / 2,
      y: clientY - rect.top - rect.height / 2,
    }
  }, [])

  const zoomAvatarAtClientPoint = useCallback((factor: number, point: AvatarCropPoint, clampToFrame = false) => {
    if (!imageSize || processing || factor === 1) return
    const localPoint = clientPointToFrameLocal(point, clampToFrame)
    setTransform((current) => {
      const nextScale = clampNumber(current.scale * factor, minScale, maxScale)
      const scaleRatio = nextScale / current.scale
      return clampAvatarCropTransform({
        scale: nextScale,
        offsetX: localPoint.x - (localPoint.x - current.offsetX) * scaleRatio,
        offsetY: localPoint.y - (localPoint.y - current.offsetY) * scaleRatio,
      }, imageSize, getFrameSize())
    })
  }, [clientPointToFrameLocal, getFrameSize, imageSize, maxScale, minScale, processing])

  useEffect(() => {
    transformRef.current = transform
  }, [transform])

  useEffect(() => {
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onCancel])

  useEffect(() => {
    const isCropOverlayEvent = (target: EventTarget | null) => {
      const overlay = frameRef.current?.closest('.avatar-crop-overlay')
      if (!overlay) return true
      return target instanceof Node ? overlay.contains(target) : true
    }

    const stopBrowserZoom = (event: Event) => {
      if (event.cancelable) event.preventDefault()
      event.stopImmediatePropagation()
      event.stopPropagation()
    }

    const handleTrackpadPinchWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      if (!isCropOverlayEvent(event.target)) return
      stopBrowserZoom(event)
      const factor = getAvatarTrackpadPinchZoomFactor(event)
      zoomAvatarAtClientPoint(factor, { x: event.clientX, y: event.clientY }, true)
    }

    const handleNativeGesture = (event: Event) => {
      if (!isCropOverlayEvent(event.target)) return
      stopBrowserZoom(event)
    }

    window.addEventListener('wheel', handleTrackpadPinchWheel, { passive: false, capture: true })
    window.addEventListener('gesturestart', handleNativeGesture, { passive: false, capture: true })
    window.addEventListener('gesturechange', handleNativeGesture, { passive: false, capture: true })
    return () => {
      window.removeEventListener('wheel', handleTrackpadPinchWheel, true)
      window.removeEventListener('gesturestart', handleNativeGesture, true)
      window.removeEventListener('gesturechange', handleNativeGesture, true)
    }
  }, [zoomAvatarAtClientPoint])

  function handleImageLoaded(event: SyntheticEvent<HTMLImageElement>) {
    const image = event.currentTarget
    const nextSize = {
      width: image.naturalWidth || 1,
      height: image.naturalHeight || 1,
    }
    const frameSize = getFrameSize()
    const nextMinScale = avatarCropMinScale(nextSize, frameSize)
    setImageSize(nextSize)
    setMinScale(nextMinScale)
    setMaxScale(nextMinScale * 4)
    setTransform({ scale: nextMinScale, offsetX: 0, offsetY: 0 })
    setError('')
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!imageSize || processing) return
    event.preventDefault()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture can fail during native mobile gesture negotiation.
    }
    activePointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const points = Array.from(activePointersRef.current.values())
    if (points.length >= 2) {
      const [first, second] = points
      const center = pointCenter(first, second)
      pinchRef.current = {
        startDistance: Math.max(1, pointDistance(first, second)),
        startCenterLocal: clientPointToFrameLocal(center),
        startTransform: transformRef.current,
      }
      dragRef.current = null
      return
    }
    const currentTransform = transformRef.current
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startOffsetX: currentTransform.offsetX,
      startOffsetY: currentTransform.offsetY,
    }
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!imageSize || !activePointersRef.current.has(event.pointerId)) return
    activePointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    event.preventDefault()
    const points = Array.from(activePointersRef.current.values())
    if (points.length >= 2 && pinchRef.current) {
      const [first, second] = points
      const currentDistance = Math.max(1, pointDistance(first, second))
      const currentCenterLocal = clientPointToFrameLocal(pointCenter(first, second))
      const start = pinchRef.current
      const nextScale = clampNumber(
        start.startTransform.scale * (currentDistance / start.startDistance),
        minScale,
        maxScale,
      )
      const scaleRatio = nextScale / start.startTransform.scale
      setTransform(clampAvatarCropTransform({
        scale: nextScale,
        offsetX: currentCenterLocal.x - (start.startCenterLocal.x - start.startTransform.offsetX) * scaleRatio,
        offsetY: currentCenterLocal.y - (start.startCenterLocal.y - start.startTransform.offsetY) * scaleRatio,
      }, imageSize, getFrameSize()))
      return
    }
    if (!dragRef.current || dragRef.current.pointerId !== event.pointerId) return
    const nextTransform = {
      ...transformRef.current,
      offsetX: dragRef.current.startOffsetX + event.clientX - dragRef.current.startX,
      offsetY: dragRef.current.startOffsetY + event.clientY - dragRef.current.startY,
    }
    setTransform(clampAvatarCropTransform(nextTransform, imageSize, getFrameSize()))
  }

  function stopDragging(event: ReactPointerEvent<HTMLDivElement>) {
    activePointersRef.current.delete(event.pointerId)
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null
    if (pinchRef.current) {
      pinchRef.current = null
      const remaining = Array.from(activePointersRef.current.entries())[0]
      if (remaining) {
        const [pointerId, point] = remaining
        const currentTransform = transformRef.current
        dragRef.current = {
          pointerId,
          startX: point.x,
          startY: point.y,
          startOffsetX: currentTransform.offsetX,
          startOffsetY: currentTransform.offsetY,
        }
      }
    }
  }

  function handleZoomChange(value: string) {
    if (!imageSize) return
    const nextScale = Number(value)
    if (!Number.isFinite(nextScale)) return
    setTransform((current) => clampAvatarCropTransform({
      ...current,
      scale: nextScale,
    }, imageSize, getFrameSize()))
  }

  function handleWheelZoom(event: ReactWheelEvent<HTMLDivElement>) {
    if (!imageSize || processing) return
    event.preventDefault()
    event.stopPropagation()
    const factor = event.ctrlKey || event.metaKey
      ? getAvatarTrackpadPinchZoomFactor(event.nativeEvent)
      : getAvatarWheelZoomFactor(event.nativeEvent)
    zoomAvatarAtClientPoint(factor, { x: event.clientX, y: event.clientY })
  }

  async function confirmCrop() {
    if (!imageRef.current || !imageSize || processing) return
    setProcessing(true)
    setError('')
    try {
      const croppedFile = await createCroppedAvatarFile(source, imageRef.current, transform, getFrameSize())
      onConfirm(croppedFile)
    } catch (cropError) {
      setError(cropError instanceof Error ? cropError.message : String(cropError))
    } finally {
      setProcessing(false)
    }
  }

  const imageStyle = imageSize ? {
    width: `${imageSize.width * transform.scale}px`,
    height: `${imageSize.height * transform.scale}px`,
    transform: `translate(-50%, -50%) translate(${transform.offsetX}px, ${transform.offsetY}px)`,
  } : undefined

  return createPortal((
    <div className="avatar-crop-overlay" role="presentation">
      <section className="avatar-crop-dialog" role="dialog" aria-modal="true" aria-label="头像裁剪">
        <div
          className="avatar-crop-frame"
          ref={frameRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={stopDragging}
          onPointerCancel={stopDragging}
          onWheel={handleWheelZoom}
        >
          <img
            ref={imageRef}
            src={source.url}
            alt=""
            draggable={false}
            style={imageStyle}
            onLoad={handleImageLoaded}
            onError={() => setError('当前图片无法裁剪，请换一张图片')}
          />
          <span className="avatar-crop-grid" aria-hidden="true" />
        </div>

        <label className="avatar-crop-zoom">
          <span>缩放</span>
          <input
            type="range"
            min={minScale}
            max={maxScale}
            step={(maxScale - minScale) / 160 || 0.01}
            value={transform.scale}
            disabled={!imageSize || processing}
            onChange={(event) => handleZoomChange(event.currentTarget.value)}
          />
        </label>

        {error && <p className="avatar-crop-error" role="alert">{error}</p>}

        <footer className="avatar-crop-actions">
          <button type="button" onClick={onCancel} disabled={processing}>取消</button>
          <button type="button" className="is-primary" onClick={() => void confirmCrop()} disabled={!imageSize || processing}>
            <span>{processing ? '处理中' : '保存头像'}</span>
          </button>
        </footer>
      </section>
    </div>
  ), document.body)
}

function ProfileOverview({
  accountActions,
  approvedCount,
  likedHasMore,
  likedItems,
  likedLoadingMore,
  onDeletePost,
  onEditPost,
  onLoadMoreLiked,
  onLoadMorePublished,
  onThemeChange,
  onUnlikePost,
  onViewPost,
  postAction,
  publishedHasMore,
  publishedItems,
  publishedLoadingMore,
  publishedLoading,
  theme,
  user,
}: {
  accountActions: ReactNode
  approvedCount: number
  likedHasMore: boolean
  likedItems: AccountItem[]
  likedLoadingMore: boolean
  onDeletePost: (item: AccountItem) => void
  onEditPost: (item: AccountItem, body: string, imageInput?: EditPostImagesInput) => Promise<boolean>
  onLoadMoreLiked: () => void
  onLoadMorePublished: () => void
  onUnlikePost: (item: AccountItem) => void
  onViewPost: (item: AccountItem) => void
  onThemeChange: (theme: ThemeMode) => void
  postAction: PostActionState
  publishedHasMore: boolean
  publishedItems: AccountItem[]
  publishedLoadingMore: boolean
  publishedLoading: boolean
  theme: ThemeMode
  user: AccountUser
}) {
  return (
    <div className="profile-overview">
      <PublishedPage
        accountActions={accountActions}
        approvedCount={approvedCount}
        likedHasMore={likedHasMore}
        likedItems={likedItems}
        likedLoadingMore={likedLoadingMore}
        items={publishedItems}
        loading={publishedLoading}
        onLoadMoreLiked={onLoadMoreLiked}
        onLoadMorePublished={onLoadMorePublished}
        theme={theme}
        user={user}
        postAction={postAction}
        publishedHasMore={publishedHasMore}
        publishedLoadingMore={publishedLoadingMore}
        onEditPost={onEditPost}
        onDeletePost={onDeletePost}
        onThemeChange={onThemeChange}
        onUnlikePost={onUnlikePost}
        onViewPost={onViewPost}
      />
    </div>
  )
}

function LycheeAmount({ value }: { value: number }) {
  return (
    <span className="profile-lychee-amount" aria-label={`${value} 灵感`}>
      <strong className="aha-inspiration-number">{value}</strong>
      <img className="profile-lychee-icon" src="/inspiration.svg" alt="" aria-hidden="true" />
    </span>
  )
}

function MiniAuthorAvatar({ name, src }: { name: string; src: string | null }) {
  const initial = name.trim().slice(0, 1).toUpperCase() || 'A'
  return src ? <img className="aha-mini-avatar" src={src} alt="" /> : <span className="aha-mini-avatar">{initial}</span>
}

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="profile-info-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function PublishedPage({
  accountActions,
  approvedCount,
  items,
  likedHasMore,
  likedItems,
  likedLoadingMore,
  loading,
  onDeletePost,
  onEditPost,
  onLoadMoreLiked,
  onLoadMorePublished,
  onThemeChange,
  onUnlikePost,
  onViewPost,
  postAction,
  publishedHasMore,
  publishedLoadingMore,
  theme,
  user,
}: {
  accountActions: ReactNode
  approvedCount: number
  items: AccountItem[]
  likedHasMore: boolean
  likedItems: AccountItem[]
  likedLoadingMore: boolean
  loading: boolean
  onDeletePost: (item: AccountItem) => void
  onEditPost: (item: AccountItem, body: string, imageInput?: EditPostImagesInput) => Promise<boolean>
  onLoadMoreLiked: () => void
  onLoadMorePublished: () => void
  onThemeChange: (theme: ThemeMode) => void
  onUnlikePost: (item: AccountItem) => void
  onViewPost: (item: AccountItem) => void
  postAction: PostActionState
  publishedHasMore: boolean
  publishedLoadingMore: boolean
  theme: ThemeMode
  user: AccountUser
}) {
  const [activeTab, setActiveTab] = useState<ProfileMainTab>('published')
  const [publishedKind, setPublishedKind] = useState<ProfileItemKindTab>('html')
  const [likedKind, setLikedKind] = useState<ProfileItemKindTab>('html')
  const [mobileContent, setMobileContent] = useState(() => window.matchMedia('(max-width: 980px)').matches)
  const [listExpanded, setListExpanded] = useState(true)
  const [editingId, setEditingId] = useState('')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [editUploads, setEditUploads] = useState<Record<string, EditUploadImage[]>>({})
  const editUploadsRef = useRef<Record<string, EditUploadImage[]>>({})
  const [editRemovedUrls, setEditRemovedUrls] = useState<Record<string, string[]>>({})
  const [editDragActive, setEditDragActive] = useState(false)
  const [editImageViewerIndex, setEditImageViewerIndex] = useState<number | null>(null)
  const listLoadMoreRef = useRef<HTMLDivElement>(null)
  const profileColumnCount = useProfileColumnCount()
  const contentTab = activeTab === 'published' || activeTab === 'liked'
  const activeKind = activeTab === 'liked' ? likedKind : publishedKind
  const sourceItems = activeTab === 'liked' ? likedItems : items
  const activeItems = useMemo(() => (
    contentTab ? sourceItems.filter((item) => item.kind === activeKind) : []
  ), [activeKind, contentTab, sourceItems])
  const useColumnLayout = contentTab && activeKind === 'html'
  const activeColumns = useMemo(() => (
    useColumnLayout ? splitProfileColumns(activeItems, profileColumnCount) : []
  ), [activeItems, profileColumnCount, useColumnLayout])
  const editingItem = editingId ? items.find((item) => item.id === editingId) ?? null : null
  const emptyText = activeTab === 'liked'
    ? activeKind === 'html' ? '暂无收藏的 AI 作品' : '暂无收藏的需求'
    : activeKind === 'html' ? '暂无发布的 AI 作品' : '暂无发布的需求'
  const activeHasMore = activeTab === 'liked' ? likedHasMore : publishedHasMore
  const activeLoadingMore = activeTab === 'liked' ? likedLoadingMore : publishedLoadingMore
  const listOpen = !mobileContent || listExpanded || activeTab === 'settings' || activeTab === 'shares'
  const editingRemovedUrls = editingItem ? editRemovedUrls[editingItem.id] ?? [] : []
  const editingExistingImageUrls = editingItem
    ? editingItem.imageUrls.filter((url) => !editingRemovedUrls.includes(url))
    : []
  const editingUploadedImages = editingItem ? editUploads[editingItem.id] ?? [] : []
  const hasEditingImages = editingExistingImageUrls.length > 0 || editingUploadedImages.length > 0
  const editingViewerImages = editingItem
    ? [
        ...editingExistingImageUrls.map((url, index) => ({ id: `existing-${index}-${url}`, src: url, name: `已上传图片 ${index + 1}` })),
        ...editingUploadedImages.map((image) => ({ id: image.id, src: image.src, name: image.name })),
      ]
    : []

  useEffect(() => {
    const query = window.matchMedia('(max-width: 980px)')
    const sync = () => {
      setMobileContent(query.matches)
      setListExpanded(true)
    }
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    editUploadsRef.current = editUploads
  }, [editUploads])

  useEffect(() => () => {
    Object.values(editUploadsRef.current).flat().forEach((image) => URL.revokeObjectURL(image.src))
  }, [])

  useEffect(() => {
    if (!editingItem) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (editImageViewerIndex !== null) {
        if (event.key === 'Escape') setEditImageViewerIndex(null)
        if (event.key === 'ArrowLeft') setEditImageViewerIndex((current) => current === null ? current : clampNumber(current - 1, 0, editingViewerImages.length - 1))
        if (event.key === 'ArrowRight') setEditImageViewerIndex((current) => current === null ? current : clampNumber(current + 1, 0, editingViewerImages.length - 1))
        return
      }
      if (event.key === 'Escape') cancelEdit(editingItem)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [editingItem, editImageViewerIndex, editingViewerImages.length])

  useEffect(() => {
    if (editImageViewerIndex === null) return
    if (!editingViewerImages.length) {
      setEditImageViewerIndex(null)
      return
    }
    if (editImageViewerIndex > editingViewerImages.length - 1) {
      setEditImageViewerIndex(editingViewerImages.length - 1)
    }
  }, [editImageViewerIndex, editingViewerImages.length])

  const loadMoreActiveItems = useCallback(() => {
    if (activeTab === 'liked') onLoadMoreLiked()
    else if (activeTab === 'published') onLoadMorePublished()
  }, [activeTab, onLoadMoreLiked, onLoadMorePublished])

  useInfiniteSentinel(listLoadMoreRef, contentTab && listOpen && activeHasMore && !activeLoadingMore && !loading, loadMoreActiveItems)

  function switchTab(nextTab: ProfileMainTab) {
    if (mobileContent && nextTab === activeTab && (nextTab === 'published' || nextTab === 'liked')) {
      setListExpanded((expanded) => !expanded)
      if (editingId) clearEditImageState(editingId)
      setEditingId('')
      return
    }
    setActiveTab(nextTab)
    if (mobileContent) setListExpanded(true)
    if (editingId) clearEditImageState(editingId)
    setEditImageViewerIndex(null)
    setEditingId('')
  }

  function beginEdit(item: AccountItem) {
    if (item.kind === 'html') return
    if (editingId && editingId !== item.id) clearEditImageState(editingId)
    setEditDragActive(false)
    setEditImageViewerIndex(null)
    setEditingId(item.id)
    setDrafts((current) => ({ ...current, [item.id]: item.body }))
  }

  function cancelEdit(item: AccountItem) {
    setEditingId('')
    setEditDragActive(false)
    setEditImageViewerIndex(null)
    clearEditImageState(item.id)
    setDrafts((current) => {
      const next = { ...current }
      delete next[item.id]
      return next
    })
  }

  function updateDraft(item: AccountItem, text: string) {
    setDrafts((current) => ({ ...current, [item.id]: text }))
  }

  function clearEditUploads(itemId: string) {
    setEditUploads((current) => {
      const uploads = current[itemId]
      if (!uploads?.length) return current
      uploads.forEach((image) => URL.revokeObjectURL(image.src))
      const next = { ...current }
      delete next[itemId]
      return next
    })
  }

  function clearEditImageState(itemId: string) {
    clearEditUploads(itemId)
    setEditRemovedUrls((current) => {
      if (!current[itemId]?.length) return current
      const next = { ...current }
      delete next[itemId]
      return next
    })
  }

  function addEditImages(item: AccountItem, files: FileList | File[] | null) {
    const nextFiles = Array.from(files ?? []).filter((file) => {
      return file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif|heic|heif)$/i.test(file.name)
    })
    if (!nextFiles.length) return
    setEditUploads((current) => {
      const currentUploads = current[item.id] ?? []
      const removedUrls = editRemovedUrls[item.id] ?? []
      const keptExistingCount = item.imageUrls.filter((url) => !removedUrls.includes(url)).length
      const remainingSlots = Math.max(0, 9 - keptExistingCount - currentUploads.length)
      if (remainingSlots <= 0) return current
      const nextUploads = nextFiles.slice(0, remainingSlots).map((file) => ({
        id: `${Date.now()}-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`,
        src: URL.createObjectURL(file),
        name: file.name,
        file,
      }))
      return {
        ...current,
        [item.id]: [...currentUploads, ...nextUploads],
      }
    })
  }

  function removeEditImage(itemId: string, imageId: string) {
    setEditUploads((current) => {
      const currentUploads = current[itemId] ?? []
      const target = currentUploads.find((image) => image.id === imageId)
      if (target) URL.revokeObjectURL(target.src)
      const nextUploads = currentUploads.filter((image) => image.id !== imageId)
      const next = { ...current }
      if (nextUploads.length) next[itemId] = nextUploads
      else delete next[itemId]
      return next
    })
  }

  function removeExistingEditImage(itemId: string, imageUrl: string) {
    setEditRemovedUrls((current) => {
      const currentUrls = current[itemId] ?? []
      if (currentUrls.includes(imageUrl)) return current
      return {
        ...current,
        [itemId]: [...currentUrls, imageUrl],
      }
    })
  }

  function handleEditImageDrop(event: DragEvent<HTMLElement>, item: AccountItem) {
    event.preventDefault()
    setEditDragActive(false)
    addEditImages(item, Array.from(event.dataTransfer.files))
  }

  function switchEditViewerImageByWheel(event: ReactWheelEvent<HTMLDivElement>) {
    event.preventDefault()
    event.stopPropagation()
    if (editingViewerImages.length < 2) return
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
    if (Math.abs(delta) < 6) return
    setEditImageViewerIndex((current) => {
      if (current === null) return current
      return clampNumber(current + (delta > 0 ? 1 : -1), 0, editingViewerImages.length - 1)
    })
  }

  async function saveEdit(item: AccountItem) {
    const removedUrls = editRemovedUrls[item.id] ?? []
    const uploadedImages = editUploads[item.id] ?? []
    const imagesChanged = removedUrls.length > 0 || uploadedImages.length > 0
    const saved = await onEditPost(
      item,
      drafts[item.id] ?? item.body,
      imagesChanged
        ? {
            keptExistingUrls: item.imageUrls.filter((url) => !removedUrls.includes(url)),
            newFiles: uploadedImages.map((image) => image.file),
          }
        : undefined,
    )
    if (!saved) return
    cancelEdit(item)
  }

  function switchKind(nextKind: ProfileItemKindTab) {
    if (activeTab === 'liked') setLikedKind(nextKind)
    else setPublishedKind(nextKind)
    if (mobileContent) setListExpanded(true)
    if (editingId) clearEditImageState(editingId)
    setEditImageViewerIndex(null)
    setEditingId('')
  }

  function renderContentCard(item: AccountItem) {
    const isPublished = activeTab === 'published'
    const isLiked = activeTab === 'liked'
    const isDeleting = postAction?.id === item.id && postAction.action === 'delete'
    const isUnliking = postAction?.id === item.id && postAction.action === 'unlike'

    if (item.kind === 'html') {
      return (
        <article className="aha-work-card published-work-card" key={item.id} aria-busy={postAction?.id === item.id}>
          <button className="published-work-open" type="button" onClick={() => onViewPost(item)}>
            <div className="aha-work-cover">
              {item.imageUrl ? (
                <img src={item.imageUrl} alt="" loading="lazy" />
              ) : (
                <div className="aha-work-cover-fallback">
                  <Code2 size={34} />
                  <span>Web Work</span>
                </div>
              )}
            </div>
            <h2>{item.title}</h2>
          </button>
          <footer>
            <span className="aha-work-author">
              <MiniAuthorAvatar src={item.authorAvatarUrl} name={item.source} />
              <em>{item.source}</em>
              {item.aiTreasureEngineer ? <CreatorCertificationBadge /> : null}
            </span>
            <span title="收藏数"><Bookmark size={15} /> {item.likes}</span>
            <span><MessageCircle size={15} /> {item.comments}</span>
            {isPublished ? (
              <button
                className="published-work-delete"
                type="button"
                aria-label="删除作品"
                title="删除"
                disabled={Boolean(postAction)}
                onClick={() => onDeletePost(item)}
              >
                <Trash2 size={15} />
              </button>
            ) : null}
          </footer>
        </article>
      )
    }

    return (
      <article className={`aha-idea-card published-idea-card ${isLiked ? 'is-liked' : ''}`} key={item.id} aria-busy={postAction?.id === item.id}>
        <button className="published-idea-cover" type="button" onClick={() => onViewPost(item)} aria-label={`查看${item.title}`}>
          {item.imageUrl ? (
            <img src={item.imageUrl} alt="" loading="lazy" />
          ) : (
            <span><Lightbulb size={28} /></span>
          )}
        </button>
        <div>
          <button className="published-card-main" type="button" onClick={() => onViewPost(item)}>
            <h2>{item.title}</h2>
          </button>
          <footer className="published-card-footer">
            <span className="published-card-metrics">
              <span className="published-card-author">
                <em>{item.source}</em>
                {item.aiTreasureEngineer ? <CreatorCertificationBadge /> : null}
              </span>
              <span title="收藏数"><Bookmark size={15} /> {item.likes}</span>
              <span><MessageCircle size={15} /> {item.comments}</span>
            </span>
            <span className="published-row-actions">
              <button type="button" disabled={Boolean(postAction)} onClick={() => onViewPost(item)}>查看</button>
              {isPublished ? (
                <button type="button" disabled={Boolean(postAction)} onClick={() => onDeletePost(item)}>{isDeleting ? '删除中' : '删除'}</button>
              ) : (
                <button type="button" disabled={Boolean(postAction)} onClick={() => onUnlikePost(item)}>{isUnliking ? '取消中' : '取消收藏'}</button>
              )}
            </span>
          </footer>
          <div className="published-card-meta">
            <span className="published-card-date">{item.date}</span>
            {isPublished ? <span className="published-status">{item.status}</span> : null}
          </div>
          {item.rejectReason ? <small>{item.rejectReason}</small> : null}
        </div>
      </article>
    )
  }

  return (
    <section className={`published-panel ${listOpen ? 'is-expanded' : 'is-collapsed'}`}>
      <div className="published-tabs profile-main-tabs" role="tablist" aria-label="个人中心">
          {([
            ['published', '作品'],
            ['liked', '收藏'],
            ['shares', '我的分享'],
            ['settings', '设置'],
          ] as const).map(([tab, label]) => (
            <button
              type="button"
              className={activeTab === tab ? 'is-active' : ''}
              aria-expanded={tab === 'published' || tab === 'liked' ? activeTab === tab ? listOpen : undefined : undefined}
              aria-selected={activeTab === tab}
              role="tab"
              onClick={() => switchTab(tab)}
              key={tab}
            >
              {label}
            </button>
          ))}
      </div>
      {contentTab ? (
        <>
          <div className="published-kind-tabs" role="tablist" aria-label="内容类型">
              <button type="button" className={activeKind === 'html' ? 'is-active' : ''} aria-selected={activeKind === 'html'} role="tab" onClick={() => switchKind('html')}>AI 作品</button>
              <button type="button" className={activeKind === 'quick' ? 'is-active' : ''} aria-selected={activeKind === 'quick'} role="tab" onClick={() => switchKind('quick')}>需求发布</button>
          </div>
          <div className={`published-list-scroll published-card-list is-${activeKind}${useColumnLayout ? ' is-masonry' : ''}`}>
            {loading && !activeItems.length ? <div className="profile-empty">正在同步内容</div> : null}
            {!loading && !activeItems.length ? <div className="profile-empty">{emptyText}</div> : null}
            {useColumnLayout
              ? activeColumns.map((column, columnIndex) => (
                <div className="published-card-column" aria-label={`个人中心作品第 ${columnIndex + 1} 列`} key={columnIndex}>
                  {column.map(({ item }) => renderContentCard(item))}
                </div>
              ))
              : activeItems.map(renderContentCard)}
            <div className="profile-load-more-sentinel" ref={listLoadMoreRef} aria-hidden="true" />
            {activeLoadingMore ? <div className="profile-empty">正在加载更多内容</div> : null}
          </div>
        </>
      ) : null}
      {activeTab === 'shares' ? <MyStateSharesPanel /> : null}
      {activeTab === 'settings' ? (
        <div className="profile-settings-stack">
          <section className="profile-info-panel profile-settings-section">
            <h1>个人信息</h1>
            <InfoRow label="昵称" value={user.name} />
            <InfoRow label="用户 ID" value={user.id} />
            <InfoRow label="灵感" value={<LycheeAmount value={user.lycheeCount} />} />
            <InfoRow label="注册时间" value={fullDateLabel(user.createdAt)} />
            <InfoRow label="已发布" value={`${approvedCount} 条`} />
          </section>
          <SettingsPage
            user={user}
            theme={theme}
            onThemeChange={onThemeChange}
          />
          {accountActions}
        </div>
      ) : null}
      {editingItem ? (
        <div
          className="profile-edit-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !postAction) cancelEdit(editingItem)
          }}
        >
          <section
            className={`idea-compose-card profile-idea-edit-card ${hasEditingImages ? 'has-images' : ''} ${editDragActive ? 'is-drag-active' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-label="编辑发布内容"
            onDragEnter={(event) => {
              event.preventDefault()
              setEditDragActive(true)
            }}
            onDragOver={(event) => {
              event.preventDefault()
              event.dataTransfer.dropEffect = 'copy'
              setEditDragActive(true)
            }}
            onDragLeave={(event) => {
              event.preventDefault()
              if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
              setEditDragActive(false)
            }}
            onDrop={(event) => handleEditImageDrop(event, editingItem)}
          >
            <button className="idea-compose-back profile-edit-close" type="button" aria-label="关闭编辑" disabled={Boolean(postAction)} onClick={() => cancelEdit(editingItem)}>
              <X size={18} />
            </button>
            <div className="quick-editor profile-edit-editor">
              <div className={`quick-image-area ${hasEditingImages ? 'has-images' : ''}`} aria-hidden={!hasEditingImages}>
                {hasEditingImages ? (
                  <div className="quick-image-grid">
                    {editingExistingImageUrls.map((url, index) => (
                      <figure className="is-existing" key={`${url}-${index}`}>
                        <button
                          className="quick-image-preview"
                          type="button"
                          aria-label={`预览第 ${index + 1} 张图片`}
                          onClick={(event) => {
                            event.preventDefault()
                            event.stopPropagation()
                            setEditImageViewerIndex(index)
                          }}
                        >
                          <img src={url} alt="" />
                        </button>
                        <button
                          className="quick-image-remove"
                          aria-label="移除图片"
                          type="button"
                          onClick={(event) => {
                            event.preventDefault()
                            event.stopPropagation()
                            removeExistingEditImage(editingItem.id, url)
                          }}
                        >
                          <X size={13} />
                        </button>
                      </figure>
                    ))}
                    {editingUploadedImages.map((image, index) => (
                      <figure className="is-added" key={image.id}>
                        <button
                          className="quick-image-preview"
                          type="button"
                          aria-label={`预览第 ${editingExistingImageUrls.length + index + 1} 张图片`}
                          onClick={(event) => {
                            event.preventDefault()
                            event.stopPropagation()
                            setEditImageViewerIndex(editingExistingImageUrls.length + index)
                          }}
                        >
                          <img src={image.src} alt={image.name} />
                        </button>
                        <button
                          className="quick-image-remove"
                          aria-label="移除图片"
                          type="button"
                          onClick={(event) => {
                            event.preventDefault()
                            event.stopPropagation()
                            removeEditImage(editingItem.id, image.id)
                          }}
                        >
                          <X size={13} />
                        </button>
                      </figure>
                    ))}
                  </div>
                ) : null}
              </div>
              <textarea
                value={drafts[editingItem.id] ?? editingItem.body}
                autoFocus
                onChange={(event) => updateDraft(editingItem, event.currentTarget.value)}
                placeholder="记录此刻的需求..."
              />
              <div className="quick-editor-footer">
                <div className="quick-editor-tools">
                  <div className="quick-editor-tool-group">
                    <label className="quick-image-picker profile-edit-images" htmlFor={`profile-edit-images-${editingItem.id}`} aria-label="上传图片">
                      <ImagePlus size={25} strokeWidth={1.8} />
                      <span className="quick-tool-tip">上传图片</span>
                      <input
                        id={`profile-edit-images-${editingItem.id}`}
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={Boolean(postAction)}
                        onChange={(event) => {
                          addEditImages(editingItem, event.currentTarget.files)
                          event.currentTarget.value = ''
                        }}
                      />
                    </label>
                  </div>
                  <button
                    className="idea-publish-button"
                    type="button"
                    aria-label="保存编辑"
                    disabled={Boolean(postAction)}
                    onClick={() => void saveEdit(editingItem)}
                  >
                    <ArrowUp size={20} strokeWidth={2.4} />
                  </button>
                </div>
              </div>
            </div>
            <p className="idea-compose-tagline">需求也能继续生长。</p>
          </section>
        </div>
      ) : null}
      {editingItem && editImageViewerIndex !== null && editingViewerImages[editImageViewerIndex] ? createPortal((
        <div
          className="post-image-viewer"
          role="dialog"
          aria-modal="true"
          aria-label="图片预览"
          onClick={() => setEditImageViewerIndex(null)}
          onWheel={switchEditViewerImageByWheel}
        >
          <figure className="post-image-viewer-frame">
            {editingViewerImages.map((image, index) => (
              <img
                className={index === editImageViewerIndex ? 'active' : ''}
                src={image.src}
                alt={`编辑图片 ${index + 1}`}
                draggable={false}
                key={`${image.id}-viewer`}
                onClick={(event) => event.stopPropagation()}
              />
            ))}
          </figure>
          {editingViewerImages.length > 1 ? (
            <div className="post-image-viewer-dots" aria-label={`第 ${editImageViewerIndex + 1} 张，共 ${editingViewerImages.length} 张`}>
              {editingViewerImages.map((image, index) => (
                <span
                  className={index === editImageViewerIndex ? 'active' : ''}
                  aria-hidden="true"
                  key={`${image.id}-viewer-dot`}
                />
              ))}
            </div>
          ) : null}
        </div>
      ), document.body) : null}
    </section>
  )
}

function SettingsPage({
  onThemeChange,
  theme,
  user,
}: {
  onThemeChange: (theme: ThemeMode) => void
  theme: ThemeMode
  user: AccountUser
}) {
  return (
    <section className="settings-route">
      <h1>偏好设置</h1>
      <section className="settings-block settings-preferences">
        <div className="settings-row settings-theme-row" aria-label="显示模式">
          <span>显示模式</span>
          <ThemeSwitch theme={theme} onChange={onThemeChange} />
        </div>
        <SettingsRow label="用户 ID" value={user.id} />
      </section>
    </section>
  )
}

function ThemeSwitch({ theme, onChange }: { theme: ThemeMode; onChange: (theme: ThemeMode) => void }) {
  const dark = theme === 'dark'
  const [visualDark, setVisualDark] = useState(dark)
  const [motion, setMotion] = useState<'to-dark' | 'to-light' | null>(null)
  const motionTimer = useRef<number | null>(null)

  useEffect(() => {
    if (!motion) setVisualDark(dark)
  }, [dark, motion])

  useEffect(() => () => {
    if (motionTimer.current !== null) window.clearTimeout(motionTimer.current)
  }, [])

  function changeTheme(nextDark: boolean) {
    if (motionTimer.current !== null) window.clearTimeout(motionTimer.current)
    setVisualDark(nextDark)
    setMotion(nextDark ? 'to-dark' : 'to-light')
    onChange(nextDark ? 'dark' : 'light')
    motionTimer.current = window.setTimeout(() => setMotion(null), 760)
  }

  return (
    <label className={`theme-switch ${motion ? `is-animating ${motion}` : ''}`} aria-label="切换显示模式">
      <input
        type="checkbox"
        className="theme-switch__checkbox"
        checked={visualDark}
        onChange={(event) => changeTheme(event.currentTarget.checked)}
      />
      <span className="theme-switch__container">
        <span className="theme-switch__clouds" />
        <span className="theme-switch__stars-container">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 55" fill="none" aria-hidden="true">
            <path fillRule="evenodd" clipRule="evenodd" d={THEME_SWITCH_STARS_PATH} fill="currentColor" />
          </svg>
        </span>
        <span className="theme-switch__circle-container">
          <span className="theme-switch__sun-moon-container">
            <span className="theme-switch__moon">
              <span className="theme-switch__spot" />
              <span className="theme-switch__spot" />
              <span className="theme-switch__spot" />
            </span>
          </span>
        </span>
      </span>
    </label>
  )
}

function SettingsRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="settings-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function Decor() {
  return (
    <>
      <LycheeBranch className="account-branch account-branch-top" />
      <LycheeBranch className="account-branch account-branch-bottom" />
    </>
  )
}

function LycheeSeed() {
  return <span className="lychee-seed" aria-hidden="true" />
}

function LycheeSketch({ className = '' }: { className?: string }) {
  return (
    <span className={`lychee-sketch ${className}`} aria-hidden="true">
      <i />
      <i />
      <b />
    </span>
  )
}

function LycheeBranch({ className = '' }: { className?: string }) {
  return (
    <span className={`lychee-branch ${className}`} aria-hidden="true">
      <i />
      <i />
      <i />
      <b />
      <b />
      <b />
    </span>
  )
}
