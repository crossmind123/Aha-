import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent, type ReactNode, type UIEvent } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Bookmark,
  CheckCheck,
  Code2,
  Compass,
  CreditCard,
  ExternalLink,
  Folder,
  GitFork,
  ImagePlus,
  Lightbulb,
  Loader2,
  LogIn,
  MessageCircle,
  MessageSquareText,
  Monitor,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import {
  ACCOUNT_BALANCE_CHANGED_EVENT,
  AUTH_SESSION_EXPIRED_EVENT,
  createPostComment,
  fetchMe,
  fetchMyLikedPosts,
  fetchNotifications,
  fetchPostComments,
  fetchPostDraft,
  fetchPostDetail,
  fetchPosts,
  fetchUnreadNotificationCount,
  likeComment,
  likePost,
  markAllNotificationsRead,
  markNotificationRead,
  normalizeBackendDocumentUrl,
  postRouteId,
  publishPostDraft,
  savePostDraft,
  searchPosts,
  unlikePost,
  unlikeComment,
  uploadPostImages,
  type ApiComment,
  type ApiNotification,
  type ApiPost,
  type PageResponse,
  type RemixedFrom,
  type UserMe,
} from './lib/api'
import {
  fetchAiTools,
  remixAiSkill,
  remixAiTool,
  runAiToolRuntimeChat,
  runAiToolRuntimeImage,
  sendAiWorkspaceMessage,
  uploadAiWorkspaceFiles,
  useAiSkill,
  type AiToolGalleryTag,
  type AiToolSummary,
  type AiWorkspaceReasoningEffort,
} from './lib/aiWorkspaceApi'
import {
  bindLycheeAiRuntimeBridge,
  isLycheeRuntimeAuthError,
  lycheeRuntimePayloadWithRequestId,
  type LycheeRuntimeRequestMessage,
} from './lib/aiRuntimeBridge'
import { bindLycheeDbBridge } from './lib/lycheeDbBridge'
import { prepareAuthRedirect } from './lib/authRedirect'
import { isMobileClassDevice } from './lib/device'
import { AHA_DEFAULT_CAMPUS_ID, AHA_DEFAULT_PLACE_ID, AHA_PUBLISH_CONTEXT } from './lib/publishContext'
import { getApiErrorCode, getApiErrorStatus, logDevelopmentError, toUserError, type UserError } from './lib/userError'
import { AhaToast, type AhaToastKind } from './AhaToast'
import { RemixAvailabilityBadge } from './components/RemixAvailabilityBadge'
import { CreatorCertificationBadge } from './components/CreatorCertificationBadge'
import { RemixPromptComposer } from './components/RemixPromptComposer'
import { WorkPreviewViewportControls, type WorkPreviewViewport } from './components/WorkPreviewViewportControls'
import { ResizableWorkPreviewFrame } from './components/ResizableWorkPreviewFrame'
import { UserErrorMeta } from './components/UserErrorMeta'
import { useAiToolCategories } from './hooks/useAiToolCategories'
import { HomeRecommendationLayout, type HomeGalleryCardVariant } from './features/gallery/HomeRecommendationLayout'
import { AnimatedCategoryTabs } from './features/gallery/AnimatedCategoryTabs'
import { GallerySearch } from './features/gallery/GallerySearch'
import {
  WorkCommentComposer,
  type WorkCommentSubmitInput,
} from './features/comments/WorkCommentComposer'
import { WorkCommentItem, type WorkComment as AhaComment } from './features/comments/WorkCommentItem'
import {
  bindLycheeShareRuntimeBridge,
  createAiToolAccessSession,
  createToolShareAccessSession,
  fetchToolStateShare,
  isToolAccessSessionExpired,
  type AiToolAccessSession,
} from './lib/toolStateShareApi'

const AccountRoutes = lazy(() => import('./AccountPages').then((module) => ({ default: module.AccountRoutes })))
const AuthDialog = lazy(() => import('./features/auth/AuthDialog').then((module) => ({ default: module.AuthDialog })))
const AhaPage = lazy(() => import('./AhaPage').then((module) => ({ default: module.AhaPage })))
const FeedbackPage = lazy(() => import('./FeedbackPage').then((module) => ({ default: module.FeedbackPage })))
const LegalPage = lazy(() => import('./LegalPage').then((module) => ({ default: module.LegalPage })))
const SubscriptionPage = lazy(() => import('./SubscriptionPage').then((module) => ({ default: module.SubscriptionPage })))
const AiProjectEditorPage = lazy(() => import('./features/create/AiProjectEditorPage').then((module) => ({ default: module.AiProjectEditorPage })))
const CreationCenterPage = lazy(() => import('./features/create/CreationCenterPage').then((module) => ({ default: module.CreationCenterPage })))
const ACCOUNT_BALANCE_REFRESH_INTERVAL_MS = 3 * 60 * 1000
const AUTH_DIALOG_REQUEST_EVENT = 'aha:auth-dialog-request'

type AuthDialogView = 'login' | 'register'

type AuthDialogRequestDetail = {
  initialView: AuthDialogView
}

type RouteState = {
  pathname: string
  search: string
}

type NoticeState = {
  text: string
  kind: AhaToastKind
  errorId: string | null
}

type ShowNotice = (notice: string | UserError, kind?: NoticeState['kind']) => void

type AhaUser = {
  id: string
  name: string
  avatarUrl: string | null
  lycheeCount: number
  isCreator: boolean
}

type ImagePreviewState = {
  src: string
  rect: {
    left: number
    top: number
    width: number
    height: number
  }
  targetRect: {
    left: number
    top: number
    width: number
    height: number
  }
}

type GalleryMode = 'home' | 'featured' | 'my-apps'
type GalleryChannel = string
type GalleryLoadState = {
  posts: ApiPost[]
  publicWorkIndex: PublicPublishedWorkIndex
  query: string
  loading: boolean
  loadingMore: boolean
  hasMore: boolean
  nextPage: number
  loaded: boolean
  error: string | UserError
}

const COMMENT_PAGE_SIZE = 30
const NOTIFICATION_PAGE_SIZE = 12
const NOTIFICATION_UNREAD_REFRESH_INTERVAL_MS = 60 * 1000
const HIGHLIGHT_COMMENT_PARAM = 'commentId'
const COMMENT_HIGHLIGHT_MS = 3200

function navigate(to: string, options: { replace?: boolean } = {}) {
  const destination = new URL(to, window.location.origin)
  if (
    destination.origin === window.location.origin
    && (destination.pathname === '/login' || destination.pathname === '/register')
  ) {
    window.dispatchEvent(new CustomEvent<AuthDialogRequestDetail>(AUTH_DIALOG_REQUEST_EVENT, {
      detail: { initialView: destination.pathname === '/register' ? 'register' : 'login' },
    }))
    return
  }
  if (window.location.pathname + window.location.search === to) return
  if (options.replace) window.history.replaceState({}, '', to)
  else window.history.pushState({}, '', to)
  window.dispatchEvent(new Event('aha:navigate'))
  window.scrollTo({ top: 0 })
}

function useRoute(): RouteState {
  const [route, setRoute] = useState<RouteState>(() => ({
    pathname: window.location.pathname,
    search: window.location.search,
  }))

  useEffect(() => {
    const update = () => setRoute({ pathname: window.location.pathname, search: window.location.search })
    window.addEventListener('popstate', update)
    window.addEventListener('aha:navigate', update)
    return () => {
      window.removeEventListener('popstate', update)
      window.removeEventListener('aha:navigate', update)
    }
  }, [])

  return route
}

function AhaLink({
  href,
  className,
  children,
  onClick,
  ariaLabel,
  target,
  rel,
}: {
  href: string
  className?: string
  children: ReactNode
  onClick?: () => void
  ariaLabel?: string
  target?: string
  rel?: string
}) {
  return (
    <a
      className={className}
      href={href}
      aria-label={ariaLabel}
      target={target}
      rel={rel}
      onClick={(event) => {
        if (target === '_blank') {
          onClick?.()
          return
        }
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
        event.preventDefault()
        onClick?.()
        navigate(href)
      }}
    >
      {children}
    </a>
  )
}

function userFromApi(user: UserMe | null): AhaUser | null {
  if (!user) return null
  return {
    id: String(user.id),
    name: user.display_name?.trim() || user.email || user.phone || 'Aha 用户',
    avatarUrl: normalizeBackendDocumentUrl(user.avatar_url) ?? user.avatar_url ?? null,
    lycheeCount: user.lychee_count ?? 0,
    isCreator: user.ai_treasure_engineer || user.is_creator,
  }
}

function postId(post: ApiPost) {
  return String(post.id)
}

function postDetailRouteId(post: ApiPost) {
  return postRouteId(post)
}

function postContentType(post: ApiPost) {
  return String(post.content_type ?? post.contentType ?? '').toUpperCase()
}

function PostKindBadge({ post }: { post: ApiPost }) {
  const contentType = postContentType(post)
  const label = contentType === 'AI_SKILL'
    ? 'AI Skills'
    : contentType === 'AI_TOOL' || contentType === 'HTML' || post.type === 'html'
      ? 'AI 应用'
      : '需求发布'
  return <small className="create-work-kind">{label}</small>
}

function postTitle(post: ApiPost) {
  const aiSkill = postAiSkill(post)
  const aiTool = postAiTool(post)
  const source = sourceStringField(aiSkill, 'title', 'title') || sourceStringField(aiTool, 'title', 'title') || post.title || post.excerpt || post.plain_body || stripHtml(post.html || post.body || '')
  return compact(source, 34) || '未命名作品'
}

function postFullDescription(post: ApiPost) {
  const aiTool = postAiTool(post)
  const aiSkill = postAiSkill(post)
  return (sourceStringField(aiSkill, 'description', 'description') || sourceStringField(aiTool, 'description', 'description') || post.excerpt || post.plain_body || stripHtml(post.body || post.html || ''))
    .replace(/\s+/g, ' ')
    .trim()
}

function postDescription(post: ApiPost) {
  return compact(postFullDescription(post), 120)
}

function buildPostShareText(title: string, url: string) {
  return `${title}\nAha！用AI心想事成 邀请你体验AI应用！${url}`
}

function fitImagePreviewRect(naturalWidth: number, naturalHeight: number) {
  const maxWidth = Math.min(window.innerWidth * 0.92, 1120)
  const maxHeight = Math.min(window.innerHeight * 0.86, 860)
  const ratio = naturalWidth > 0 && naturalHeight > 0 ? naturalWidth / naturalHeight : 1
  let width = maxWidth
  let height = width / ratio
  if (height > maxHeight) {
    height = maxHeight
    width = height * ratio
  }
  return {
    left: (window.innerWidth - width) / 2,
    top: (window.innerHeight - height) / 2,
    width,
    height,
  }
}

function stripHtml(value: string) {
  return value
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

function compact(value: string | null | undefined, max: number) {
  const text = (value ?? '').replace(/\s+/g, ' ').trim()
  return text.length > max ? `${text.slice(0, max)}...` : text
}

function postAuthor(post: ApiPost) {
  if (typeof post.author === 'string') return post.author || 'Aha 创作者'
  return post.author?.nickname || 'Aha 创作者'
}

function postAuthorAvatar(post: ApiPost) {
  if (typeof post.author === 'string') return null
  return normalizeBackendDocumentUrl(post.author?.avatar_url ?? null) ?? post.author?.avatar_url ?? null
}

function postAuthorIsCertifiedCreator(post: ApiPost) {
  if (!post.author || typeof post.author === 'string') return false
  return sourceBooleanField(post.author, 'ai_treasure_engineer', 'aiTreasureEngineer') === true
}

function dateLabel(value: string | null | undefined) {
  if (!value) return '刚刚'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '刚刚'
  return date.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })
}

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

function numberLabel(value: number | null | undefined) {
  const count = value ?? 0
  if (count >= 10000) return `${(count / 10000).toFixed(count >= 100000 ? 0 : 1)}万`
  return String(count)
}

function getPostImageUrls(post: ApiPost) {
  const assetImages = post.assets?.filter((asset) => {
    const mime = asset.mime_type?.toLowerCase() ?? ''
    return mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(asset.url)
  }).map((asset) => asset.url) ?? []
  return Array.from(new Set([
    post.cover_image_url,
    post.coverImageUrl,
    post.image_url,
    post.imageUrl,
    ...(post.image_urls ?? []),
    ...(post.imageUrls ?? []),
    ...(post.images ?? []),
    ...assetImages,
  ].flatMap((url) => {
    const normalized = typeof url === 'string' ? normalizeBackendDocumentUrl(url) ?? url : ''
    return normalized ? [normalized] : []
  })))
}

function getPostOriginalImageUrls(post: ApiPost) {
  const assetImages = post.assets?.filter((asset) => {
    const mime = asset.mime_type?.toLowerCase() ?? ''
    return mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(asset.url)
  }).map((asset) => asset.url) ?? []
  return Array.from(new Set([
    ...(post.image_urls ?? []),
    ...(post.imageUrls ?? []),
    ...(post.images ?? []),
    ...assetImages,
    post.image_url,
    post.imageUrl,
    post.cover_image_url,
    post.coverImageUrl,
  ].flatMap((url) => {
    const normalized = typeof url === 'string' ? normalizeBackendDocumentUrl(url) ?? url : ''
    return normalized ? [normalized] : []
  })))
}

function postCover(post: ApiPost) {
  const aiSkill = postAiSkill(post)
  const aiSkillCover = normalizeBackendDocumentUrl(sourceStringField(aiSkill, 'cover_url', 'coverUrl'))
  if (aiSkillCover) return aiSkillCover
  const aiTool = postAiTool(post)
  const aiToolCover = normalizeBackendDocumentUrl(sourceStringField(aiTool, 'cover_url', 'coverUrl'))
  return aiToolCover || getPostImageUrls(post)[0] || null
}

function isWorkPost(post: ApiPost) {
  if (post.content_type === 'TEXT' && post.type !== 'html') return false
  return post.content_type === 'HTML'
    || post.content_type === 'AI_TOOL'
    || post.content_type === 'AI_SKILL'
    || post.contentType === 'HTML'
    || post.contentType === 'AI_TOOL'
    || post.contentType === 'AI_SKILL'
    || post.type === 'html'
    || Boolean(post.render_url || post.renderUrl || post.web_project_render_url || post.webProjectRenderUrl)
}

function isBrainstormPost(post: ApiPost) {
  return !isWorkPost(post)
}

function optionalString(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : ''
}

function absoluteUrl(value: string) {
  if (!value || typeof window === 'undefined') return value
  try {
    return new URL(value, window.location.origin).toString()
  } catch {
    return value
  }
}

function workFrameSandbox() {
  return [
    'allow-scripts',
    'allow-forms',
    'allow-popups',
    'allow-popups-to-escape-sandbox',
    'allow-downloads',
    'allow-modals',
    'allow-pointer-lock',
    'allow-orientation-lock',
    'allow-presentation',
  ].filter(Boolean).join(' ')
}

function postAiTool(post: ApiPost) {
  return post.ai_tool ?? post.aiTool ?? null
}

function postAiSkill(post: ApiPost) {
  return post.ai_skill ?? post.aiSkill ?? null
}

function sourceNumberField(source: unknown, snakeCaseKey: string, camelCaseKey: string) {
  if (!source || typeof source !== 'object') return null
  const record = source as Record<string, unknown>
  const raw = record[camelCaseKey] ?? record[snakeCaseKey]
  if (raw === null || raw === undefined || raw === '') return null
  const value = Number(raw)
  return Number.isFinite(value) && value >= 0 ? value : null
}

function sourceBooleanField(source: unknown, snakeCaseKey: string, camelCaseKey: string) {
  if (!source || typeof source !== 'object') return null
  const record = source as Record<string, unknown>
  const raw = record[camelCaseKey] ?? record[snakeCaseKey]
  if (typeof raw === 'boolean') return raw
  if (raw === 'true') return true
  if (raw === 'false') return false
  return null
}

function sourceRemixedFrom(source: unknown): RemixedFrom | null {
  if (!source || typeof source !== 'object') return null
  const record = source as Record<string, unknown>
  const raw = record.remixedFrom ?? record.remixed_from
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  const workId = optionalString(value.workId) || optionalString(value.work_id)
  const workType = optionalString(value.workType) || optionalString(value.work_type)
  const versionId = optionalString(value.versionId) || optionalString(value.version_id)
  const title = optionalString(value.title)
  const authorUserId = Number(value.authorUserId ?? value.author_user_id ?? 0)
  if (!workId || !workType || !title) return null
  return { workId, workType, versionId, title, authorUserId: Number.isFinite(authorUserId) ? authorUserId : 0 }
}

function postTotalConsumedLychee(post: ApiPost) {
  for (const source of [post, postAiTool(post), postAiSkill(post)]) {
    const value = sourceNumberField(source, 'total_consumed_lychee', 'totalConsumedLychee')
    if (value !== null) return Math.floor(value)
  }
  return null
}

function postAllowRemix(post: ApiPost) {
  for (const source of [post, postAiTool(post), postAiSkill(post)]) {
    const value = sourceBooleanField(source, 'allow_remix', 'allowRemix')
    if (value !== null) return value
  }
  return false
}

function postStateSharingAvailable(post: ApiPost) {
  for (const source of [post, postAiTool(post)]) {
    const value = sourceBooleanField(source, 'state_sharing_available', 'stateSharingAvailable')
    if (value !== null) return value
  }
  return false
}

type WorkHistorySession = AiToolAccessSession & {
  postId: string
}

function readWorkHistorySession(postId: string, toolId: string): AiToolAccessSession | null {
  const value = window.history.state?.ahaWorkExperienceSession as WorkHistorySession | undefined
  if (!value || value.postId !== postId || value.toolId !== toolId || isToolAccessSessionExpired(value)) return null
  return value
}

function writeWorkHistorySession(postId: string, session: AiToolAccessSession) {
  window.history.replaceState({
    ...(window.history.state ?? {}),
    ahaWorkExperienceSession: { ...session, postId },
  }, '', window.location.href)
}

function postRemixAvailable(post: ApiPost) {
  for (const source of [post, postAiTool(post), postAiSkill(post)]) {
    const value = sourceBooleanField(source, 'remix_available', 'remixAvailable')
    if (value !== null) return value
  }
  return false
}

function postRemixedFrom(post: ApiPost) {
  for (const source of [post, postAiTool(post), postAiSkill(post)]) {
    const value = sourceRemixedFrom(source)
    if (value) return value
  }
  return null
}

function LycheeMetric({ value }: { value: number }) {
  const fullValue = value.toLocaleString('zh-CN')
  return (
    <span className="aha-lychee-metric" title={`${fullValue} 灵感`} aria-label={`累计消耗 ${fullValue} 灵感`}>
      <img src="/inspiration.svg" alt="" aria-hidden="true" />
      <span className="aha-inspiration-number">{numberLabel(value)}</span>
    </span>
  )
}

function postRenderUrl(post: ApiPost) {
  return optionalString(post.renderUrl ?? post.render_url ?? null)
}

function aiToolIdFromSource(source: unknown) {
  if (!source || typeof source !== 'object') return ''
  const record = source as Record<string, unknown>
  return optionalString(record.tool_id) || optionalString(record.toolId)
}

function aiToolIdFromRenderUrl(value: string) {
  if (!value) return ''
  try {
    const parsed = new URL(value, window.location.origin)
    if (parsed.hostname.endsWith('.apps.aha-idea.com')) {
      const toolId = parsed.hostname.slice(0, -'.apps.aha-idea.com'.length)
      if (toolId) return decodeURIComponent(toolId)
    }
    const match = parsed.pathname.match(/\/api\/ai-tools\/([^/]+)\/render(?:\/|$)?/)
    return match?.[1] ? decodeURIComponent(match[1]) : ''
  } catch {
    const match = value.match(/\/api\/ai-tools\/([^/]+)\/render(?:\/|$)?/)
    return match?.[1] ? decodeURIComponent(match[1]) : ''
  }
}

function workAiToolId(post: ApiPost, renderUrl: string) {
  return aiToolIdFromSource(postAiTool(post)) || aiToolIdFromRenderUrl(renderUrl)
}

function workRemixIdentity(post: ApiPost, renderUrl: string): { workType: 'AI_TOOL' | 'AI_SKILL'; workId: string } | null {
  if (isAiSkillPost(post)) {
    const skillId = sourceStringField(postAiSkill(post), 'skill_id', 'skillId')
    return skillId ? { workType: 'AI_SKILL', workId: skillId } : null
  }
  const toolId = workAiToolId(post, renderUrl)
  return toolId ? { workType: 'AI_TOOL', workId: toolId } : null
}

function workRenderUrl(post: ApiPost) {
  return postRenderUrl(post)
}

function aiToolRuntimePayload(request: LycheeRuntimeRequestMessage) {
  const payload = lycheeRuntimePayloadWithRequestId(request)
  delete payload.toolId
  delete payload.tool_id
  return payload
}

function WorkPreviewFrame({
  src,
  title,
  contentType,
  toolId,
  canUseRuntime,
  usageSessionId,
  stateSharingEnabled = false,
  sharedShareId = '',
  readOnly = false,
  showNotice,
  refreshCurrentUser,
  className = 'aha-work-frame',
}: {
  src: string
  title: string
  contentType: string
  toolId: string
  canUseRuntime: boolean
  usageSessionId?: string
  stateSharingEnabled?: boolean
  sharedShareId?: string
  readOnly?: boolean
  showNotice: ShowNotice
  refreshCurrentUser: () => void
  className?: string
}) {
  const frameRef = useRef<HTMLIFrameElement | null>(null)
  const frameSrc = absoluteUrl(src)

  useEffect(() => {
    const iframe = frameRef.current
    if (!iframe || !frameSrc || !toolId || readOnly) return undefined
    return bindLycheeAiRuntimeBridge({
      iframe,
      previewUrl: frameSrc,
      scope: 'tool',
      runRequest: async (request) => {
        if (!canUseRuntime) throw new Error('UNAUTHORIZED')
        const payload = aiToolRuntimePayload(request)
        return request.capability === 'image'
          ? await runAiToolRuntimeImage(toolId, payload)
          : await runAiToolRuntimeChat(toolId, payload)
      },
      onBalanceUpdate: () => window.setTimeout(refreshCurrentUser, 0),
      onError: (error, message) => {
        const userError = toUserError(error, 'AI 请求失败，请稍后重试')
        if (isLycheeRuntimeAuthError(error)) {
          showNotice({ ...userError, message: '请先登录后再使用 AI。' }, 'error')
        } else if (message === '余额不足') {
          showNotice({ ...userError, message: '余额不足' }, 'error')
        }
      },
    })
  }, [canUseRuntime, frameSrc, readOnly, refreshCurrentUser, showNotice, toolId])

  useEffect(() => {
    const iframe = frameRef.current
    if (!iframe || contentType !== 'AI_TOOL' || !frameSrc || !toolId || readOnly) return undefined
    return bindLycheeDbBridge({
      iframe,
      renderUrl: frameSrc,
      mode: { kind: 'tool', toolId },
    })
  }, [contentType, frameSrc, readOnly, toolId])

  useEffect(() => {
    const iframe = frameRef.current
    if (!iframe || contentType !== 'AI_TOOL' || !frameSrc) return undefined
    if (sharedShareId) {
      return bindLycheeShareRuntimeBridge({
        iframe,
        renderUrl: frameSrc,
        mode: { kind: 'shared', shareId: sharedShareId },
      })
    }
    if (!toolId || !usageSessionId) return undefined
    return bindLycheeShareRuntimeBridge({
      iframe,
      renderUrl: frameSrc,
      mode: { kind: 'normal', toolId, usageSessionId, enabled: stateSharingEnabled },
    })
  }, [contentType, frameSrc, sharedShareId, stateSharingEnabled, toolId, usageSessionId])

  if (!src) {
    return (
      <div className="aha-frame-empty">
        <Code2 size={42} />
        <span>这个作品暂时没有可预览的网页内容。</span>
      </div>
    )
  }

  return (
    <iframe
      ref={frameRef}
      className={className}
      title={title}
      allow="fullscreen; autoplay; clipboard-read; clipboard-write; gamepad; accelerometer; gyroscope; magnetometer; xr-spatial-tracking"
      allowFullScreen
      sandbox={workFrameSandbox()}
      src={frameSrc}
    />
  )
}

function mapComment(comment: ApiComment): AhaComment {
  const attachedWork = comment.attached_work ?? comment.attachedWork ?? null
  const attachedWorkPostId = sourceStringField(attachedWork, 'post_id', 'postId')
  const attachedWorkUrl = sourceStringField(attachedWork, 'work_url', 'workUrl')
  const attachedAuthor = attachedWork?.author ?? null
  return {
    id: String(comment.id),
    authorId: comment.user_id == null ? null : String(comment.user_id),
    author: comment.user_nickname || comment.author || 'Aha 用户',
    authorAvatarUrl: normalizeBackendDocumentUrl(comment.user_avatar_url ?? null) ?? comment.user_avatar_url ?? null,
    body: comment.body || comment.content || '',
    date: dateLabel(comment.created_at),
    likes: comment.like_count ?? 0,
    likedByMe: Boolean(comment.liked_by_me),
    parentId: comment.parent_id == null ? null : String(comment.parent_id),
    replyToNickname: comment.reply_to_nickname ?? null,
    images: (comment.images ?? [])
      .map((image) => ({
        id: String(image.id),
        url: normalizeBackendDocumentUrl(image.url) ?? image.url,
        sortOrder: image.sort_order ?? image.sortOrder ?? 0,
      }))
      .filter((image) => Boolean(image.url))
      .sort((left, right) => left.sortOrder - right.sortOrder)
      .map(({ id, url }) => ({ id, url })),
    attachedWork: attachedWork ? {
      toolId: sourceStringField(attachedWork, 'tool_id', 'toolId'),
      postId: attachedWorkPostId,
      title: sourceStringField(attachedWork, 'title', 'title') || '未命名应用',
      coverUrl: normalizeBackendDocumentUrl(sourceStringField(attachedWork, 'cover_url', 'coverUrl')),
      galleryTag: sourceStringField(attachedWork, 'gallery_tag', 'galleryTag'),
      workUrl: attachedWorkUrl || (attachedWorkPostId ? `/works/${encodeURIComponent(attachedWorkPostId)}` : ''),
      consumedLychee: sourceNumberField(attachedWork, 'total_consumed_lychee', 'totalConsumedLychee')
        ?? sourceNumberField(attachedWork, 'consumed_lychee', 'consumedLychee'),
      author: attachedAuthor ? {
        nickname: sourceStringField(attachedAuthor, 'nickname', 'nickname') || 'Aha 创作者',
        avatarUrl: normalizeBackendDocumentUrl(sourceStringField(attachedAuthor, 'avatar_url', 'avatarUrl')),
        aiTreasureEngineer: sourceBooleanField(attachedAuthor, 'ai_treasure_engineer', 'aiTreasureEngineer') === true,
      } : null,
    } : null,
    attachedWorkUnavailable: Boolean(comment.attached_work_unavailable ?? comment.attachedWorkUnavailable),
    replies: (comment.replies ?? []).map(mapComment),
  }
}

function commentUserError(error: unknown) {
  const userError = toUserError(error, '评论失败，请稍后重试')
  const messages: Record<string, string> = {
    COMMENT_CONTENT_REQUIRED: '请输入文字或添加附件',
    COMMENT_TOO_LONG: '评论文字超过 8000 字',
    COMMENT_IMAGE_LIMIT_EXCEEDED: '一条评论最多添加 9 张图片',
    COMMENT_ATTACHMENT_CONFLICT: '图片和作品不能同时发送',
    COMMENT_WORK_NOT_AVAILABLE: '选择的作品已不可用，请重新选择',
  }
  return { ...userError, message: messages[userError.code] ?? userError.message }
}

function updateCommentTree(
  comments: AhaComment[],
  commentId: string,
  updater: (comment: AhaComment) => AhaComment,
): AhaComment[] {
  return comments.map((comment) => {
    if (comment.id === commentId) return updater(comment)
    if (!comment.replies.length) return comment
    const replies = updateCommentTree(comment.replies, commentId, updater)
    return replies === comment.replies ? comment : { ...comment, replies }
  })
}

function appendReplyToCommentTree(comments: AhaComment[], parentId: string, reply: AhaComment): AhaComment[] {
  return comments.map((comment) => {
    if (comment.id === parentId) return { ...comment, replies: [...comment.replies, reply] }
    if (!comment.replies.length) return comment
    return { ...comment, replies: appendReplyToCommentTree(comment.replies, parentId, reply) }
  })
}

function appendUniquePosts(current: ApiPost[], incoming: ApiPost[]) {
  const seen = new Set(current.map(postId))
  const next = [...current]
  incoming.forEach((post) => {
    const id = postId(post)
    if (seen.has(id)) return
    seen.add(id)
    next.push(post)
  })
  return next
}

type WorkGridColumnItem = {
  post: ApiPost
  index: number
}

function buildWorkGridItems(posts: ApiPost[]) {
  return posts.map((post, index) => ({ post, index }))
}

function splitWorkColumns(items: WorkGridColumnItem[], columnCount: number) {
  const count = Math.max(1, columnCount)
  const columns = Array.from({ length: count }, () => [] as WorkGridColumnItem[])
  items.forEach((item, index) => {
    columns[index % count].push(item)
  })
  return columns
}

function resolveGalleryColumnCount(width = typeof window === 'undefined' ? 1440 : window.innerWidth) {
  if (width <= 860) return 2
  if (width <= 1160) return 3
  return 4
}

function useGalleryColumnCount(containerRef: { readonly current: HTMLElement | null }) {
  const [columnCount, setColumnCount] = useState(resolveGalleryColumnCount)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return undefined
    const update = (width = container.getBoundingClientRect().width) => {
      setColumnCount(resolveGalleryColumnCount(width))
    }
    update()
    if (typeof ResizeObserver === 'undefined') {
      const handleResize = () => update()
      window.addEventListener('resize', handleResize)
      return () => window.removeEventListener('resize', handleResize)
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) update(entry.contentRect.width)
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [containerRef])

  return columnCount
}

function useMobileWorkspaceViewport() {
  const [mobile, setMobile] = useState(() => isMobileClassDevice() && window.matchMedia('(max-width: 900px)').matches)

  useEffect(() => {
    const query = window.matchMedia('(max-width: 900px)')
    const sync = () => setMobile(isMobileClassDevice() && query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])

  return mobile
}

function useMobileHomeViewport() {
  const [mobile, setMobile] = useState(() => isMobileClassDevice() && window.matchMedia('(max-width: 560px)').matches)

  useEffect(() => {
    const query = window.matchMedia('(max-width: 560px)')
    const sync = () => setMobile(isMobileClassDevice() && query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])

  return mobile
}

function appendUniqueComments(current: AhaComment[], incoming: AhaComment[]) {
  const seen = new Set(current.map((comment) => comment.id))
  const next = [...current]
  incoming.forEach((comment) => {
    if (seen.has(comment.id)) return
    seen.add(comment.id)
    next.push(comment)
  })
  return next
}

function appendUniqueNotifications(current: ApiNotification[], incoming: ApiNotification[]) {
  const seen = new Set(current.map((item) => String(item.id)))
  const next = [...current]
  incoming.forEach((item) => {
    const id = String(item.id)
    if (seen.has(id)) return
    seen.add(id)
    next.push(item)
  })
  return next
}

function notificationPostId(notification: ApiNotification) {
  const targetPostId = notification.post_id ?? notification.postId
  return targetPostId == null ? '' : String(targetPostId)
}

function notificationCommentQuery(notification: ApiNotification) {
  const targetCommentId = notification.comment_id ?? notification.commentId
  return targetCommentId == null ? '' : `?${HIGHLIGHT_COMMENT_PARAM}=${encodeURIComponent(String(targetCommentId))}`
}

function notificationFallbackTargetUrl(notification: ApiNotification) {
  const directUrl = notification.target_url ?? notification.targetUrl
  if (directUrl && directUrl.startsWith('/')) return directUrl

  const targetPostId = notificationPostId(notification)
  if (!targetPostId) return ''

  return `/works/${encodeURIComponent(targetPostId)}${notificationCommentQuery(notification)}`
}

async function resolveNotificationTargetUrl(notification: ApiNotification) {
  const targetPostId = notificationPostId(notification)
  if (!targetPostId) return notificationFallbackTargetUrl(notification)

  try {
    const post = await fetchPostDetail(targetPostId)
    const path = isBrainstormPost(post) ? '/brainstorm' : '/works'
    return `${path}/${encodeURIComponent(postDetailRouteId(post) || targetPostId)}${notificationCommentQuery(notification)}`
  } catch {
    return notificationFallbackTargetUrl(notification)
  }
}

function rememberSurfaceScrollPosition(key: string) {
  const surface = document.querySelector<HTMLElement>('.aha-main-surface')
  window.sessionStorage.setItem(key, String(surface?.scrollTop ?? 0))
}

function restoreSurfaceScrollPosition(key: string) {
  const stored = window.sessionStorage.getItem(key)
  if (!stored) return
  const top = Number(stored)
  window.sessionStorage.removeItem(key)
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('.aha-main-surface')?.scrollTo({ top })
    })
  })
}

function rememberHomeScrollPosition() {
  rememberSurfaceScrollPosition('aha:home-scroll-top')
}

function rememberBrainstormScrollPosition() {
  rememberSurfaceScrollPosition('aha:brainstorm-scroll-top')
}

function useDismissInlineReply(
  activeReplyId: string,
  closeReply: () => void,
) {
  useEffect(() => {
    if (!activeReplyId) return undefined

    function handlePointerDown(event: PointerEvent) {
      const target = event.target
      if (target instanceof Element && target.closest('.aha-inline-reply, .aha-reply-trigger')) return
      closeReply()
    }

    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [activeReplyId, closeReply])
}

function useAhaSurfaceInfiniteScroll(enabled: boolean, onLoadMore: () => void, surfaceSelector = '.aha-main-surface') {
  useEffect(() => {
    if (!enabled) return undefined
    const surface = document.querySelector<HTMLElement>(surfaceSelector)
    if (!surface) return undefined
    const surfaceElement = surface

    let ticking = false
    function checkBottom() {
      ticking = false
      if (surfaceElement.scrollHeight - surfaceElement.scrollTop - surfaceElement.clientHeight < 520) onLoadMore()
    }

    function handleScroll() {
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(checkBottom)
    }

    surfaceElement.addEventListener('scroll', handleScroll, { passive: true })
    checkBottom()
    return () => surfaceElement.removeEventListener('scroll', handleScroll)
  }, [enabled, onLoadMore, surfaceSelector])
}

type PublicPublishedWorkIndex = Map<string, AiToolSummary>

function postPublicPublishedWork(post: ApiPost, publicWorkIndex: PublicPublishedWorkIndex) {
  return publicWorkIndex.get(postDetailRouteId(post)) ?? publicWorkIndex.get(postId(post))
}

function indexPublicPublishedWorks(items: AiToolSummary[]) {
  const publicWorkIndex = new Map<string, AiToolSummary>()
  items
    .filter((tool) => String(tool.visibility).toUpperCase() === 'PUBLIC')
    .forEach((tool) => {
      publicWorkIndex.set(String(tool.post_id), tool)
      const publicId = tool.post_public_id ?? tool.postPublicId
      if (publicId) publicWorkIndex.set(String(publicId), tool)
    })
  return publicWorkIndex
}

function sourceStringField(source: unknown, snakeCaseKey: string, camelCaseKey: string) {
  if (!source || typeof source !== 'object') return ''
  const record = source as Record<string, unknown>
  return optionalString(record[snakeCaseKey]) || optionalString(record[camelCaseKey])
}

function safeMarkdownHref(value: string) {
  const href = value.trim()
  if (!href) return ''
  if (/^(https?:|mailto:)/i.test(href)) return href
  if (href.startsWith('/') && !href.startsWith('//')) return href
  if (href.startsWith('#')) return href
  return ''
}

function safeMarkdownImageSrc(value: string) {
  const src = value.trim()
  if (!src) return ''
  if (/^https?:\/\//i.test(src)) return src
  if (/^\/api\/ai-workspaces\/style-catalog\/[a-z0-9-]+\/preview(?:\?.*)?$/i.test(src)) return src
  return ''
}

function renderInlineMarkdown(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const tokenPattern = /(!\[[^\]]*\]\([^)]+\)|`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|\[[^\]]+\]\([^)]+\)|\*[^*\s][^*]*\*)/g
  let cursor = 0
  let index = 0
  for (const match of text.matchAll(tokenPattern)) {
    const token = match[0]
    const start = match.index ?? 0
    if (start > cursor) nodes.push(text.slice(cursor, start))
    const key = `${keyPrefix}-inline-${index}`
    if (token.startsWith('![')) {
      const imageMatch = token.match(/^!\[([^\]]*)\]\(([^)]+)\)$/)
      const alt = imageMatch?.[1] ?? ''
      const src = safeMarkdownImageSrc(imageMatch?.[2] ?? '')
      nodes.push(src ? <img className="aha-markdown-image" key={key} src={src} alt={alt} loading="lazy" /> : token)
    } else if (token.startsWith('`')) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>)
    } else if (token.startsWith('**') || token.startsWith('__')) {
      nodes.push(<strong key={key}>{renderInlineMarkdown(token.slice(2, -2), key)}</strong>)
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      const label = linkMatch?.[1] ?? ''
      const href = safeMarkdownHref(linkMatch?.[2] ?? '')
      nodes.push(href
        ? <a key={key} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel={href.startsWith('http') ? 'noreferrer noopener' : undefined}>{renderInlineMarkdown(label, key)}</a>
        : token)
    } else if (token.startsWith('*')) {
      nodes.push(<em key={key}>{renderInlineMarkdown(token.slice(1, -1), key)}</em>)
    } else {
      nodes.push(token)
    }
    cursor = start + token.length
    index += 1
  }
  if (cursor < text.length) nodes.push(text.slice(cursor))
  return nodes
}

function MarkdownDocument({ text }: { text: string }) {
  const lines = text.split(/\r?\n/)
  const blocks: ReactNode[] = []
  let index = 0
  while (index < lines.length) {
    const line = lines[index]
    const trimmed = line.trim()
    if (!trimmed) {
      index += 1
      continue
    }
    const key = `skill-md-${index}`
    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim()
      const codeLines: string[] = []
      index += 1
      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        codeLines.push(lines[index])
        index += 1
      }
      if (index < lines.length) index += 1
      blocks.push(
        <pre key={key}>
          {language ? <span>{language}</span> : null}
          <code>{codeLines.join('\n')}</code>
        </pre>,
      )
      continue
    }
    const heading = trimmed.match(/^(#{1,4})\s+(.+)$/)
    if (heading) {
      const HeadingTag = `h${Math.min(heading[1].length + 1, 5)}` as 'h2' | 'h3' | 'h4' | 'h5'
      blocks.push(<HeadingTag key={key}>{renderInlineMarkdown(heading[2], key)}</HeadingTag>)
      index += 1
      continue
    }
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = []
      while (index < lines.length && /^[-*]\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^[-*]\s+/, ''))
        index += 1
      }
      blocks.push(<ul key={key}>{items.map((item, itemIndex) => <li key={itemIndex}>{renderInlineMarkdown(item, `${key}-${itemIndex}`)}</li>)}</ul>)
      continue
    }
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = []
      while (index < lines.length && /^\d+[.)]\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^\d+[.)]\s+/, ''))
        index += 1
      }
      blocks.push(<ol key={key}>{items.map((item, itemIndex) => <li key={itemIndex}>{renderInlineMarkdown(item, `${key}-${itemIndex}`)}</li>)}</ol>)
      continue
    }
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = []
      while (index < lines.length && lines[index].trim().startsWith('>')) {
        quoteLines.push(lines[index].trim().replace(/^>\s?/, ''))
        index += 1
      }
      blocks.push(<blockquote key={key}>{quoteLines.map((quote, quoteIndex) => <p key={quoteIndex}>{renderInlineMarkdown(quote, `${key}-${quoteIndex}`)}</p>)}</blockquote>)
      continue
    }
    const paragraphLines = [trimmed]
    index += 1
    while (
      index < lines.length
      && lines[index].trim()
      && !lines[index].trim().startsWith('```')
      && !/^(#{1,4})\s+/.test(lines[index].trim())
      && !/^[-*]\s+/.test(lines[index].trim())
      && !/^\d+[.)]\s+/.test(lines[index].trim())
      && !lines[index].trim().startsWith('>')
    ) {
      paragraphLines.push(lines[index].trim())
      index += 1
    }
    blocks.push(<p key={key}>{renderInlineMarkdown(paragraphLines.join(' '), key)}</p>)
  }
  return <div className="aha-skill-readme-body">{blocks}</div>
}

function aiToolCategory(source: unknown) {
  return sourceStringField(source, 'category', 'category')
}

function aiToolGalleryTag(source: unknown) {
  return sourceStringField(source, 'gallery_tag', 'galleryTag')
}

function aiToolVisibility(source: unknown) {
  return sourceStringField(source, 'visibility', 'visibility').toUpperCase()
}

function postGalleryCategory(post: ApiPost, publicWorkIndex: PublicPublishedWorkIndex) {
  const aiTool = postPublicPublishedWork(post, publicWorkIndex) ?? postAiTool(post)
  return aiToolCategory(aiTool) || String(post.category ?? '').trim()
}

function postGalleryTag(post: ApiPost, publicWorkIndex: PublicPublishedWorkIndex) {
  const aiTool = postPublicPublishedWork(post, publicWorkIndex) ?? postAiTool(post)
  return aiToolGalleryTag(aiTool) || (post.gallery_tag ?? post.galleryTag ?? '').trim()
}

function isVisibleWorkPost(post: ApiPost, publicWorkIndex: PublicPublishedWorkIndex) {
  if (!isWorkPost(post)) return false
  const contentType = String(post.content_type ?? post.contentType ?? '').toUpperCase()
  if (contentType === 'AI_SKILL') return false
  if (contentType !== 'AI_TOOL') return true
  return Boolean(postPublicPublishedWork(post, publicWorkIndex) || aiToolVisibility(postAiTool(post)) === 'PUBLIC')
}

function isAiToolPost(post: ApiPost) {
  const contentType = postContentType(post)
  if (contentType) return contentType === 'AI_TOOL'
  return Boolean(postAiTool(post))
}

function isAiSkillPost(post: ApiPost) {
  const contentType = postContentType(post)
  if (contentType) return contentType === 'AI_SKILL'
  return Boolean(postAiSkill(post))
}

function channelMatches(
  post: ApiPost,
  channel: GalleryChannel,
  publicWorkIndex: PublicPublishedWorkIndex,
  categories: ReadonlyArray<{ id: string; name: string }>,
) {
  if (channel === '推荐') return true
  if (channel === '需求发布') return isBrainstormPost(post)
  const selectedCategory = categories.find((item) => item.name === channel)
  if (!selectedCategory) return false
  const categoryId = selectedCategory.id.toUpperCase()
  const galleryTag = postGalleryTag(post, publicWorkIndex).toUpperCase()
  if (galleryTag) return galleryTag === categoryId
  const category = postGalleryCategory(post, publicWorkIndex)
  return Boolean(category && category.toUpperCase() === categoryId)
}

function workMatchesKeyword(post: ApiPost, publicWorkIndex: PublicPublishedWorkIndex, keyword: string) {
  const normalizedKeyword = keyword.trim().toLowerCase()
  if (!normalizedKeyword) return true
  const aiTool = postPublicPublishedWork(post, publicWorkIndex) ?? postAiTool(post)
  const text = [
    postTitle(post),
    postDescription(post),
    postAuthor(post),
    post.plain_body,
    post.excerpt,
    aiToolCategory(aiTool),
    aiToolGalleryTag(aiTool),
    sourceStringField(aiTool, 'title', 'title'),
    sourceStringField(aiTool, 'description', 'description'),
  ].filter(Boolean).join(' ').toLowerCase()
  return text.includes(normalizedKeyword)
}

function emptyGalleryLoadState(): GalleryLoadState {
  return {
    posts: [],
    publicWorkIndex: new Map(),
    query: '',
    loading: false,
    loadingMore: false,
    hasMore: false,
    nextPage: 0,
    loaded: false,
    error: '',
  }
}

function setGalleryLoadState(
  current: Partial<Record<GalleryChannel, GalleryLoadState>>,
  channel: GalleryChannel,
  update: (state: GalleryLoadState) => GalleryLoadState,
) {
  return {
    ...current,
    [channel]: update(current[channel] ?? emptyGalleryLoadState()),
  }
}

function Avatar({ src, name, className = 'aha-avatar' }: { src?: string | null; name: string; className?: string }) {
  const initial = name.trim().slice(0, 1).toUpperCase() || 'A'
  return src ? <img className={className} src={src} alt="" /> : <span className={className}>{initial}</span>
}

function CommentComposer({
  currentUser,
  placeholder,
  onEmpty,
  onSubmit,
}: {
  currentUser: AhaUser | null
  placeholder: string
  onEmpty?: () => void
  onSubmit: (body: string) => Promise<boolean>
}) {
  const [text, setText] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    const body = text.trim()
    if (!body) {
      onEmpty?.()
      return
    }
    setSubmitting(true)
    try {
      const submitted = await onSubmit(body)
      if (submitted) setText('')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="aha-comment-composer" onSubmit={handleSubmit}>
      <Avatar src={currentUser?.avatarUrl} name={currentUser?.name ?? '我'} />
      <input value={text} onChange={(event) => setText(event.currentTarget.value)} placeholder={placeholder} />
      <button type="submit" disabled={submitting}>
        {submitting ? '发送中' : '发送'}
      </button>
    </form>
  )
}

function LoadingState({ label }: { label: string }) {
  return (
    <section className="aha-state" role="status">
      <Loader2 size={24} />
      <span>{label}</span>
    </section>
  )
}

function EmptyState({
  icon,
  title,
  body,
  action,
  className = '',
}: {
  icon: ReactNode
  title: string
  body?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <section className={`aha-empty ${className}`.trim()}>
      <div>{icon}</div>
      <h2>{title}</h2>
      {body ? <p>{body}</p> : null}
      {action}
    </section>
  )
}

function ErrorState({ error, retry }: { error: string | UserError; retry?: () => void }) {
  const normalized = toUserError(error)
  return (
    <section className="aha-empty aha-error-state">
      <div><AlertCircle size={24} /></div>
      <h2>页面没有加载成功</h2>
      <p>{normalized.message}</p>
      <UserErrorMeta errorId={normalized.errorId} />
      {retry ? <button type="button" onClick={retry}>重试</button> : null}
    </section>
  )
}

function AhaAppShell({
  route,
  currentUser,
  refreshingUser,
  unreadCount,
  notice,
  children,
  openNotifications,
  refreshCurrentUser,
}: {
  route: RouteState
  currentUser: AhaUser | null
  refreshingUser: boolean
  unreadCount: number
  notice: NoticeState | null
  children: ReactNode
  openNotifications: () => void
  refreshCurrentUser: () => void
}) {
  const pathname = route.pathname
  const navItems = [
    { href: '/', label: '广场', icon: Lightbulb, active: pathname === '/', mobileOnly: false },
    { href: '/create', label: '创作', icon: Folder, active: pathname.startsWith('/create') || pathname.startsWith('/memory/edit'), mobileOnly: false },
    {
      href: currentUser ? '/my-apps' : '/login',
      label: '收藏',
      icon: Bookmark,
      active: pathname === '/my-apps',
      mobileOnly: false,
      onClick: currentUser ? undefined : () => prepareAuthRedirect('/my-apps', '请先登录'),
    },
    { href: '/subscription', label: '会员', icon: CreditCard, active: pathname === '/subscription', mobileOnly: true },
    { href: currentUser ? '/profile' : '/login', label: '个人中心', icon: UserRound, active: pathname.startsWith('/profile'), mobileOnly: true },
  ]

  return (
    <main className="aha-app-shell">
      <aside className="aha-sidebar">
        <AhaLink href="/" className="aha-brand" ariaLabel="回到 Aha！广场">
          <img className="aha-brand-logo" src="/aha-logo-horizontal.svg" alt="Aha！灵光一现" />
        </AhaLink>
        <nav className="aha-nav" aria-label="主导航">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <AhaLink href={item.href} onClick={'onClick' in item ? item.onClick : undefined} className={`aha-nav-item${item.mobileOnly ? ' aha-nav-mobile-only' : ''} ${item.active ? 'is-active' : ''}`} key={item.label}>
                <Icon size={20} />
                <span>{item.label}</span>
              </AhaLink>
            )
          })}
        </nav>
        <div className="aha-sidebar-spacer" />
        <div className="aha-sidebar-legal" aria-label="备案信息">
          <span>© 2026 Aha！灵光一现</span>
          <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer">
            粤ICP备2026048523号-1
          </a>
          <a href="https://beian.mps.gov.cn/#/query/webSearch?code=44030002013629" target="_blank" rel="noreferrer">
            粤公网安备44030002013629号
          </a>
        </div>
        <nav className="aha-nav aha-nav-secondary" aria-label="辅助导航">
          <button
            className={`aha-nav-item aha-notification-nav-item ${unreadCount ? 'has-unread' : ''}`}
            type="button"
            aria-label={unreadCount ? `通知，${numberLabel(unreadCount)} 条未读` : '通知'}
            onClick={openNotifications}
          >
            <Bell size={20} />
            {unreadCount ? <i className="aha-nav-unread-dot" aria-hidden="true" /> : null}
            <span>通知</span>
            {unreadCount ? <em>{numberLabel(unreadCount)}</em> : null}
          </button>
          <a href="/feedback" target="_blank" rel="noreferrer" className="aha-nav-item">
            <MessageSquareText size={20} />
            <span>反馈</span>
          </a>
          <AhaLink href="/subscription" className={`aha-nav-item ${pathname === '/subscription' ? 'is-active' : ''}`}>
            <CreditCard size={20} />
            <span>订阅</span>
          </AhaLink>
        </nav>
        <div className="aha-sidebar-user">
          {currentUser ? (
            <AhaLink href="/profile" className="aha-user-chip">
              <Avatar src={currentUser.avatarUrl} name={currentUser.name} />
              <span>
                <strong>{currentUser.name}</strong>
                <em className="aha-user-balance" aria-label={`灵感余额 ${currentUser.lycheeCount}`}>
                  <img src="/inspiration.svg" alt="" aria-hidden="true" />
                  <span className="aha-user-balance-number aha-inspiration-number">{currentUser.lycheeCount}</span>
                </em>
              </span>
              <button
                className="aha-user-refresh"
                type="button"
                aria-label="刷新灵感值"
                title="刷新灵感值"
                disabled={refreshingUser}
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  refreshCurrentUser()
                }}
              >
                <RefreshCw size={16} />
              </button>
            </AhaLink>
          ) : (
            <AhaLink href="/login" className="aha-login-chip">
              <LogIn size={18} />
              <span>登录 / 注册</span>
            </AhaLink>
          )}
        </div>
      </aside>
      <section className="aha-main-surface">
        {notice ? <AhaToast kind={notice.kind} errorId={notice.errorId}>{notice.text}</AhaToast> : null}
        {children}
      </section>
    </main>
  )
}

function NotificationPanel({
  open,
  close,
  refreshUnread,
}: {
  open: boolean
  close: () => void
  refreshUnread: () => Promise<void>
}) {
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [nextPage, setNextPage] = useState(1)
  const [items, setItems] = useState<ApiNotification[]>([])
  const [error, setError] = useState<string | UserError>('')
  const [markingAll, setMarkingAll] = useState(false)
  const [clearing, setClearing] = useState(false)
  const unreadCount = items.filter((item) => !item.read).length
  const hasItems = items.length > 0
  const busy = loading || markingAll || clearing

  useEffect(() => {
    if (!open) return
    let alive = true
    setLoading(true)
    setError('')
    setHasMore(false)
    setNextPage(1)
    fetchNotifications({ page: 0, size: NOTIFICATION_PAGE_SIZE })
      .then((page) => {
        if (!alive) return
        setItems(page.items)
        setHasMore(page.has_next)
        setNextPage(1)
      })
      .catch((err) => {
        if (alive) setError(toUserError(err, '通知读取失败，请稍后重试'))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [open])

  const loadMoreNotifications = useCallback(() => {
    if (loading || loadingMore || !hasMore) return
    setLoadingMore(true)
    fetchNotifications({ page: nextPage, size: NOTIFICATION_PAGE_SIZE })
      .then((page) => {
        setItems((current) => appendUniqueNotifications(current, page.items))
        setHasMore(page.has_next)
        setNextPage((current) => current + 1)
      })
      .catch((err) => setError(toUserError(err, '通知读取失败，请稍后重试')))
      .finally(() => setLoadingMore(false))
  }, [hasMore, loading, loadingMore, nextPage])

  const handleNotificationScroll = useCallback((event: UIEvent<HTMLDivElement>) => {
    const target = event.currentTarget
    if (target.scrollHeight - target.scrollTop - target.clientHeight < 120) loadMoreNotifications()
  }, [loadMoreNotifications])

  const handleMarkAllRead = useCallback(async () => {
    if (!hasItems || unreadCount === 0 || markingAll) return
    setMarkingAll(true)
    setError('')
    try {
      await markAllNotificationsRead()
      setItems((current) => current.map((item) => ({ ...item, read: true })))
      await refreshUnread()
    } catch (err) {
      setError(toUserError(err, '通知更新失败，请稍后重试'))
    } finally {
      setMarkingAll(false)
    }
  }, [hasItems, markingAll, refreshUnread, unreadCount])

  const handleClear = useCallback(async () => {
    if (!hasItems || clearing) return
    setClearing(true)
    setError('')
    try {
      if (unreadCount > 0) {
        await markAllNotificationsRead()
        await refreshUnread()
      }
      setItems([])
      setHasMore(false)
    } catch (err) {
      setError(toUserError(err, '通知更新失败，请稍后重试'))
    } finally {
      setClearing(false)
    }
  }, [clearing, hasItems, refreshUnread, unreadCount])

  const handleNotificationClick = useCallback(async (item: ApiNotification) => {
    const targetUrl = await resolveNotificationTargetUrl(item)
    if (!targetUrl) return

    if (!item.read) {
      setItems((current) => current.map((candidate) => (
        String(candidate.id) === String(item.id) ? { ...candidate, read: true } : candidate
      )))
      try {
        await markNotificationRead(item.id)
        await refreshUnread()
      } catch (err) {
        setItems((current) => current.map((candidate) => (
          String(candidate.id) === String(item.id) ? { ...candidate, read: false } : candidate
        )))
        setError(toUserError(err, '通知更新失败，请稍后重试'))
        await refreshUnread()
      }
    }

    close()
    navigate(targetUrl)
  }, [close, refreshUnread])

  if (!open) return null

  return (
    <div
      className="aha-modal-backdrop aha-notification-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="通知"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <section className="aha-notification-panel" onMouseDown={(event) => event.stopPropagation()}>
        <header>
          <div className="aha-notification-actions">
            <button type="button" onClick={handleClear} disabled={busy || !hasItems}>
              <Trash2 size={15} />
              <span>清空</span>
            </button>
            <button type="button" onClick={handleMarkAllRead} disabled={busy || unreadCount === 0}>
              <CheckCheck size={16} />
              <span>一键已读</span>
            </button>
            <button className="aha-notification-close" type="button" onClick={close} aria-label="关闭通知">
              <X size={18} />
            </button>
          </div>
        </header>
        <div className="aha-notification-body">
          {loading ? <LoadingState label="正在读取通知" /> : null}
          {error ? (() => {
            const normalized = toUserError(error)
            return (
              <div className="aha-panel-error">
                <span>{normalized.message}</span>
                <UserErrorMeta errorId={normalized.errorId} />
              </div>
            )
          })() : null}
          {!loading && !error && !hasItems ? <p className="aha-panel-empty">暂时没有通知。</p> : null}
          {!loading && hasItems ? (
            <div className="aha-notification-list" onScroll={handleNotificationScroll}>
              {items.map((item) => {
                const userInteraction = isUserInteractionNotification(item)
                const actorName = item.actor?.nickname?.trim() || '用户'
                const actorAvatar = normalizeBackendDocumentUrl(item.actor?.avatar_url ?? null) ?? item.actor?.avatar_url ?? null
                const avatarUrl = userInteraction ? actorAvatar : '/favicon.svg'
                const primaryText = userInteraction
                  ? notificationDisplayText(item, item.content, item.title || '新的互动')
                  : notificationDisplayText(item, item.title, '新的通知')
                return (
                  <article
                    className={`${item.read ? '' : 'is-unread'}${notificationFallbackTargetUrl(item) ? ' is-clickable' : ''}${userInteraction ? ' is-user-interaction' : ''}`}
                    key={String(item.id)}
                    role={notificationFallbackTargetUrl(item) ? 'button' : undefined}
                    tabIndex={notificationFallbackTargetUrl(item) ? 0 : undefined}
                    onClick={() => void handleNotificationClick(item)}
                    onKeyDown={(event) => {
                      if (!notificationFallbackTargetUrl(item) || (event.key !== 'Enter' && event.key !== ' ')) return
                      event.preventDefault()
                      void handleNotificationClick(item)
                    }}
                  >
                    <span className={`aha-notification-avatar ${userInteraction ? '' : 'is-official'}`}>
                      <Avatar src={avatarUrl} name={userInteraction ? actorName : 'Aha'} className="aha-notification-avatar-image" />
                      {!item.read ? <i className="aha-notification-dot" aria-hidden="true" /> : null}
                    </span>
                    <div>
                      <strong>{primaryText}</strong>
                      {!userInteraction ? (
                        <p>{notificationDisplayText(item, item.content, '打开 Aha！灵光一现查看最新动态。')}</p>
                      ) : null}
                      <time dateTime={item.created_at}>{dateLabel(item.created_at)}</time>
                    </div>
                  </article>
                )
              })}
              {loadingMore ? <p className="aha-notification-loading-more">正在加载更多通知...</p> : null}
            </div>
          ) : null}
        </div>
      </section>
    </div>
  )
}

function GalleryPage({
  mode,
  currentUser,
  authReady = true,
  openDetailInCurrentPage = false,
}: {
  mode: GalleryMode
  currentUser: AhaUser | null
  authReady?: boolean
  openDetailInCurrentPage?: boolean
}) {
  const [query, setQuery] = useState('')
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const mobileSearchTriggerRef = useRef<HTMLButtonElement | null>(null)
  const galleryPageRef = useRef<HTMLElement | null>(null)
  const homeExploreRef = useRef<HTMLElement | null>(null)
  const pendingHomeExploreChannelRef = useRef<GalleryChannel | null>(null)
  const [activeChannel, setActiveChannel] = useState<GalleryChannel>('推荐')
  const categoryDirectory = useAiToolCategories()
  const [channelStates, setChannelStates] = useState<Partial<Record<GalleryChannel, GalleryLoadState>>>(() => ({
    推荐: { ...emptyGalleryLoadState(), loading: true },
  }))
  const isFeatured = mode === 'featured'
  const isMyApps = mode === 'my-apps'
  const galleryChannels = useMemo<GalleryChannel[]>(() => [
    '推荐',
    ...categoryDirectory.categories.map((category) => category.name),
  ], [categoryDirectory.categories])
  const availableChannels = isFeatured ? galleryChannels.filter((channel) => channel !== '需求发布') : galleryChannels
  const activeState = channelStates[activeChannel] ?? emptyGalleryLoadState()
  const recommendationState = channelStates['推荐'] ?? emptyGalleryLoadState()
  const columnCount = useGalleryColumnCount(galleryPageRef)
  const visiblePosts = useMemo(
    () => activeState.posts.filter((post) => channelMatches(post, activeChannel, activeState.publicWorkIndex, categoryDirectory.categories)),
    [activeChannel, activeState.posts, activeState.publicWorkIndex, categoryDirectory.categories],
  )
  const recommendationVisiblePosts = useMemo(
    () => recommendationState.posts.filter((post) => channelMatches(post, '推荐', recommendationState.publicWorkIndex, categoryDirectory.categories)),
    [categoryDirectory.categories, recommendationState.posts, recommendationState.publicWorkIndex],
  )
  const useHomeEditorial = mode === 'home' && !query.trim()
  const homeCuratedPosts = useMemo(() => {
    const curated = recommendationVisiblePosts.filter(isWorkPost).slice(0, 5)
    const selectedIds = new Set(curated.map(postId))
    if (curated.length < 5) {
      recommendationVisiblePosts.forEach((post) => {
        const id = postId(post)
        if (curated.length >= 5 || selectedIds.has(id)) return
        curated.push(post)
        selectedIds.add(id)
      })
    }
    return curated
  }, [recommendationVisiblePosts])
  const homeExplorePosts = useMemo(() => {
    if (!useHomeEditorial) return []
    if (activeChannel !== '推荐') return visiblePosts
    const curatedIds = new Set(homeCuratedPosts.map(postId))
    return recommendationVisiblePosts.filter((post) => !curatedIds.has(postId(post)))
  }, [activeChannel, homeCuratedPosts, recommendationVisiblePosts, useHomeEditorial, visiblePosts])
  const workGridItems = useMemo(
    () => buildWorkGridItems(visiblePosts),
    [visiblePosts],
  )
  const workColumns = useMemo(() => splitWorkColumns(workGridItems, columnCount), [columnCount, workGridItems])

  const loadPosts = useCallback((channel: GalleryChannel = activeChannel, page = 0, append = false) => {
    if (isMyApps && (!authReady || !currentUser)) return
    const activeQuery = query.trim()

    setChannelStates((current) => setGalleryLoadState(current, channel, (state) => ({
      ...state,
      loading: !append,
      loadingMore: append,
      error: '',
    })))

    async function loadFeatured() {
      const selectedCategory = categoryDirectory.categories.find((item) => item.name === channel)
      const galleryTag = channel === '推荐'
        ? undefined
        : selectedCategory?.id as AiToolGalleryTag | undefined
      const postPage = await fetchPosts({
        campusId: AHA_DEFAULT_CAMPUS_ID,
        featured: true,
        gallery_tag: galleryTag,
        sort: 'featured',
        page,
        size: 20,
      })
      return {
        posts: postPage.items.filter((post) => isWorkPost(post) && !isAiSkillPost(post) && workMatchesKeyword(post, new Map(), activeQuery)),
        publicWorkIndex: new Map<string, AiToolSummary>(),
        hasMore: postPage.has_next,
        nextPage: page + 1,
      }
    }

    async function loadRecommendation() {
      const postPage = await (activeQuery
        ? searchPosts({ keyword: activeQuery, sort: 'latest', page, size: 50 })
        : fetchPosts({ sort: 'latest', page, size: 50 }))
      let publicWorkIndex = new Map<string, AiToolSummary>()
      try {
        const publishedWorkPage = await fetchAiTools({ page: 0, size: 50 })
        publicWorkIndex = indexPublicPublishedWorks(publishedWorkPage.items)
      } catch (error) {
        logDevelopmentError('[gallery] public AI work index failed', error)
      }
      return {
        posts: postPage.items.filter((post) => isBrainstormPost(post) || isVisibleWorkPost(post, publicWorkIndex)),
        publicWorkIndex,
        hasMore: postPage.has_next,
        nextPage: page + 1,
      }
    }

    async function loadMyApps() {
      const postPage = await fetchMyLikedPosts({ page, size: 20 })
      return {
        posts: postPage.items.filter((post) => isWorkPost(post) && !isAiSkillPost(post) && workMatchesKeyword(post, new Map(), activeQuery)),
        publicWorkIndex: new Map<string, AiToolSummary>(),
        hasMore: postPage.has_next,
        nextPage: page + 1,
      }
    }

    async function loadDemands() {
      const postPage = await (activeQuery
        ? searchPosts({ keyword: activeQuery, sort: 'latest', page, size: 50 })
        : fetchPosts({ sort: 'latest', page, size: 50 }))
      return {
        posts: postPage.items.filter(isBrainstormPost),
        publicWorkIndex: new Map<string, AiToolSummary>(),
        hasMore: postPage.has_next,
        nextPage: page + 1,
      }
    }

    async function loadCategory() {
      const selectedCategory = categoryDirectory.categories.find((item) => item.name === channel)
      if (!selectedCategory) return {
        posts: [],
        publicWorkIndex: new Map<string, AiToolSummary>(),
        hasMore: false,
        nextPage: page + 1,
      }
      const galleryTag = selectedCategory.id as AiToolGalleryTag
      const toolPage = await fetchAiTools({ gallery_tag: galleryTag, page, size: 20 })
      const publicWorkIndex = indexPublicPublishedWorks(toolPage.items)
      const publicTools = Array.from(publicWorkIndex.values())
      const details = await Promise.allSettled(publicTools.map((tool) => fetchPostDetail(String(tool.post_public_id ?? tool.postPublicId ?? tool.post_id))))
      return {
        posts: details.flatMap((detail) => {
          if (detail.status !== 'fulfilled') return []
          return isVisibleWorkPost(detail.value, publicWorkIndex) && workMatchesKeyword(detail.value, publicWorkIndex, activeQuery) ? [detail.value] : []
        }),
        publicWorkIndex,
        hasMore: toolPage.has_next,
        nextPage: page + 1,
      }
    }

    const request = isMyApps
      ? loadMyApps()
      : isFeatured
        ? loadFeatured()
      : channel === '推荐'
        ? loadRecommendation()
        : channel === '需求发布'
          ? loadDemands()
          : loadCategory()
    request
      .then((result) => {
        setChannelStates((current) => setGalleryLoadState(current, channel, (state) => ({
          ...state,
          posts: append ? appendUniquePosts(state.posts, result.posts) : result.posts,
          publicWorkIndex: result.publicWorkIndex,
          query: activeQuery,
          hasMore: result.hasMore,
          nextPage: result.nextPage,
          loaded: true,
        })))
      })
      .catch((err) => {
        setChannelStates((current) => setGalleryLoadState(current, channel, (state) => ({
          ...state,
          error: toUserError(err, '作品读取失败，请稍后重试'),
          loaded: true,
        })))
      })
      .finally(() => {
        setChannelStates((current) => setGalleryLoadState(current, channel, (state) => ({
          ...state,
          loading: false,
          loadingMore: false,
        })))
      })
  }, [activeChannel, authReady, categoryDirectory.categories, currentUser, isFeatured, isMyApps, query])

  useEffect(() => {
    if (availableChannels.includes(activeChannel)) return
    setActiveChannel('推荐')
  }, [activeChannel, availableChannels])

  useEffect(() => {
    if (!isMyApps || !authReady || currentUser) return
    prepareAuthRedirect('/my-apps', '请先登录')
    navigate('/login', { replace: true })
  }, [authReady, currentUser, isMyApps])

  useEffect(() => {
    if (activeChannel !== '推荐') return
    const timer = window.setTimeout(() => loadPosts('推荐', 0, false), query.trim() ? 280 : 0)
    return () => window.clearTimeout(timer)
  }, [activeChannel, loadPosts, query])

  useEffect(() => {
    if (activeChannel === '推荐') return
    const state = channelStates[activeChannel]
    if (state?.loading || state?.query === query.trim()) return
    const timer = window.setTimeout(() => loadPosts(activeChannel, 0, false), 280)
    return () => window.clearTimeout(timer)
  }, [activeChannel, channelStates, loadPosts, query])

  useEffect(() => {
    if (activeChannel === '推荐') return
    const state = channelStates[activeChannel]
    if (!state?.loaded && !state?.loading) loadPosts(activeChannel, 0, false)
  }, [activeChannel, channelStates, loadPosts])

  useEffect(() => {
    document.title = mode === 'featured'
      ? '精选 - Aha！灵光一现'
      : mode === 'my-apps'
        ? '收藏 - Aha！灵光一现'
        : 'Aha！灵光一现'
  }, [mode])

  const loadMorePosts = useCallback(() => {
    if (activeState.loading || activeState.loadingMore || !activeState.hasMore) return
    loadPosts(activeChannel, activeState.nextPage, true)
  }, [activeChannel, activeState.hasMore, activeState.loading, activeState.loadingMore, activeState.nextPage, loadPosts])

  useAhaSurfaceInfiniteScroll(!activeState.loading && !activeState.loadingMore && activeState.hasMore, loadMorePosts)

  useEffect(() => {
    if (mode !== 'home' || activeChannel !== '推荐' || activeState.loading) return
    restoreSurfaceScrollPosition('aha:home-scroll-top')
  }, [activeChannel, activeState.loading, mode, visiblePosts.length])

  useEffect(() => {
    if (
      mode !== 'home'
      || activeChannel === '推荐'
      || pendingHomeExploreChannelRef.current !== activeChannel
    ) return undefined

    const exploreSection = homeExploreRef.current
    if (!exploreSection) return undefined
    pendingHomeExploreChannelRef.current = null
    const frame = window.requestAnimationFrame(() => {
      const surface = exploreSection.closest<HTMLElement>('.aha-main-surface')
      if (!surface) {
        exploreSection.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
      const toolbar = surface.querySelector<HTMLElement>('.aha-gallery-toolbar')
      const sectionTop = surface.scrollTop
        + exploreSection.getBoundingClientRect().top
        - surface.getBoundingClientRect().top
      const stickyOffset = (toolbar?.getBoundingClientRect().height ?? 0) + 14
      surface.scrollTo({
        top: Math.max(0, sectionTop - stickyOffset),
        behavior: 'smooth',
      })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [activeChannel, activeState.loading, homeCuratedPosts.length, mode, visiblePosts.length])

  function retryActiveChannel() {
    loadPosts(activeChannel, 0, false)
  }

  function handleChannelClick(channel: GalleryChannel) {
    setActiveChannel(channel)
    if (mode === 'home' && channel !== '推荐' && !query.trim()) {
      pendingHomeExploreChannelRef.current = channel
    } else {
      pendingHomeExploreChannelRef.current = null
    }
    const state = channelStates[channel]
    if (state?.loaded || state?.loading) return
    loadPosts(channel, 0, false)
  }

  function closeMobileSearch() {
    searchInputRef.current?.blur()
    setMobileSearchOpen(false)
    window.requestAnimationFrame(() => mobileSearchTriggerRef.current?.focus())
  }

  const showHomeEditorial = useHomeEditorial && homeCuratedPosts.length > 0
  const activeListFeedback = activeState.error ? (
    <ErrorState error={activeState.error} retry={retryActiveChannel} />
  ) : !activeState.loading && visiblePosts.length === 0 && !activeState.hasMore && !activeState.loadingMore ? (
    <EmptyState
      className={isFeatured ? 'aha-featured-empty' : undefined}
      icon={isFeatured ? <Sparkles size={26} /> : <Compass size={26} />}
      title={isFeatured ? '暂时还没有精选作品' : isMyApps && activeChannel === '推荐' ? '还没有收藏应用' : activeChannel === '推荐' ? '还没有找到作品' : '此分类暂时还没有作品哦'}
      body={isFeatured ? '管理员精选的 AI 工具会显示在这里。' : isMyApps && activeChannel === '推荐' ? '去广场看看，收藏的应用会出现在这里。' : activeChannel === '推荐' ? '换个关键词，或者先发布一个自己的 AI 作品。' : undefined}
      action={isFeatured ? undefined : isMyApps ? <AhaLink href="/" className="aha-primary-link aha-empty-create-link">去广场</AhaLink> : <AhaLink href="/create" className="aha-primary-link aha-empty-create-link">去创作</AhaLink>}
    />
  ) : null
  const galleryToolbar = (
    <div className="aha-gallery-toolbar">
      <AnimatedCategoryTabs
        channels={availableChannels}
        activeChannel={activeChannel}
        onChange={handleChannelClick}
      />
      <GallerySearch
        value={query}
        onValueChange={setQuery}
        onSearch={() => loadPosts(activeChannel, 0, false)}
      />
    </div>
  )

  return (
    <section ref={galleryPageRef} className={`aha-page aha-gallery-page${mode === 'home' ? ' is-home' : ''}${isMyApps ? ' is-my-apps' : ''}`}>
      <div className={`aha-mobile-gallery-topbar ${mobileSearchOpen ? 'is-search-open' : ''}`}>
        <AhaLink
          href={currentUser ? '/profile' : '/login'}
          className="aha-mobile-profile-link"
          ariaLabel={currentUser ? '进入个人中心' : '登录后进入个人中心'}
        >
          <Avatar src={currentUser?.avatarUrl} name={currentUser?.name ?? '我'} className="aha-mobile-gallery-avatar" />
          <span className="aha-mobile-profile-summary">
            <span className="aha-mobile-profile-name">{currentUser?.name ?? '登录 / 注册'}</span>
            {currentUser ? (
              <span className="aha-mobile-profile-balance" aria-label={`灵感余额 ${currentUser.lycheeCount}`}>
                <img src="/inspiration.svg" alt="" aria-hidden="true" />
                <span className="aha-user-balance-number aha-inspiration-number">{currentUser.lycheeCount.toLocaleString('zh-CN')}</span>
              </span>
            ) : null}
          </span>
        </AhaLink>
        <button
          ref={mobileSearchTriggerRef}
          className="aha-mobile-search-trigger"
          type="button"
          aria-label="展开搜索"
          aria-expanded={mobileSearchOpen}
          onClick={() => {
            setMobileSearchOpen(true)
            window.requestAnimationFrame(() => searchInputRef.current?.focus())
          }}
        >
          <Search size={21} />
        </button>
        <form
          className="aha-mobile-search-form"
          aria-hidden={!mobileSearchOpen}
          onSubmit={(event) => {
            event.preventDefault()
            loadPosts(activeChannel, 0, false)
            closeMobileSearch()
          }}
        >
          <input
            ref={searchInputRef}
            tabIndex={mobileSearchOpen ? 0 : -1}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return
              event.preventDefault()
              closeMobileSearch()
            }}
            placeholder="搜索作品"
          />
          <button
            className="aha-mobile-search-submit"
            type="submit"
            tabIndex={mobileSearchOpen ? 0 : -1}
            aria-label="搜索作品"
          >
            <Search size={18} />
          </button>
        </form>
      </div>
      {galleryToolbar}

      {categoryDirectory.error ? (
        <div className="aha-gallery-category-error">
          <span>{toUserError(categoryDirectory.error).message}</span>
          <button type="button" onClick={categoryDirectory.retry}>重试</button>
        </div>
      ) : null}

      {activeState.loading && mode !== 'home' ? <LoadingState label="正在加载作品" /> : null}
      {!showHomeEditorial ? activeListFeedback : null}
      {showHomeEditorial ? (
        <HomeRecommendationLayout
          posts={homeCuratedPosts}
          explorePosts={homeExplorePosts}
          exploreFallback={activeListFeedback}
          exploreLoading={activeChannel !== '推荐' && activeState.loading}
          exploreSectionRef={homeExploreRef}
          getPostKey={postId}
          renderCard={(post, index, variant) => (
            <WorkCard
              currentUser={currentUser}
              post={post}
              index={index}
              variant={variant}
              openDetailInCurrentPage={openDetailInCurrentPage}
            />
          )}
        />
      ) : (
        <section
          className="aha-work-grid"
          style={{ '--aha-gallery-column-count': columnCount } as CSSProperties}
          aria-label={mode === 'home' ? '广场内容' : '作品列表'}
        >
          {workColumns.map((column, columnIndex) => (
            <div className="aha-work-column" aria-label={`作品列表第 ${columnIndex + 1} 列`} key={columnIndex}>
              {column.map((item) => (
                <WorkCard
                  currentUser={currentUser}
                  post={item.post}
                  index={item.index}
                  key={postId(item.post)}
                  creatorBadgeIcon={isMyApps}
                  openDetailInCurrentPage={openDetailInCurrentPage}
                />
              ))}
            </div>
          ))}
        </section>
      )}
      {activeState.loadingMore ? <p className="aha-load-more">正在加载更多...</p> : null}
    </section>
  )
}

function WorkCard({
  currentUser,
  post,
  index,
  variant,
  creatorBadgeIcon = false,
  openDetailInCurrentPage = false,
}: {
  currentUser: AhaUser | null
  post: ApiPost
  index: number
  variant?: HomeGalleryCardVariant
  creatorBadgeIcon?: boolean
  openDetailInCurrentPage?: boolean
}) {
  const cover = postCover(post)
  const isDemand = isBrainstormPost(post)
  const totalConsumedLychee = postTotalConsumedLychee(post)
  const canRemix = !isDemand && postAllowRemix(post) && postRemixAvailable(post)
  const href = isDemand
    ? `/brainstorm/${encodeURIComponent(postId(post))}`
    : `/works/${encodeURIComponent(postDetailRouteId(post))}`
  const requiresLogin = !isDemand && !currentUser
  return (
    <AhaLink
      href={requiresLogin ? '/login' : href}
      className={`aha-work-card tone-${index % 5}${variant ? ` is-home-${variant}` : ''}`}
      target={!openDetailInCurrentPage && !isDemand && currentUser ? '_blank' : undefined}
      rel={!openDetailInCurrentPage && !isDemand && currentUser ? 'noreferrer' : undefined}
      onClick={() => {
        rememberHomeScrollPosition()
        if (requiresLogin) prepareAuthRedirect(href, '请先登录')
      }}
    >
      <div className="aha-work-cover">
        {cover ? (
          <img
            src={cover}
            alt=""
            loading="lazy"
          />
        ) : (
          <div className="aha-work-cover-fallback">
            {isDemand ? <Lightbulb size={34} /> : <Code2 size={34} />}
            <span>{isDemand ? '需求发布' : 'AI 作品'}</span>
          </div>
        )}
      </div>
      <div className="aha-work-card-content">
        {variant === 'featured' ? (
          <div className="aha-home-card-title-row">
            <h2>{postTitle(post)}</h2>
            {canRemix ? <RemixAvailabilityBadge /> : null}
          </div>
        ) : <h2>{postTitle(post)}</h2>}
        {variant !== 'featured' ? (
          <footer>
            <span className="aha-work-author">
              <Avatar src={postAuthorAvatar(post)} name={postAuthor(post)} className="aha-mini-avatar" />
              <em>{postAuthor(post)}</em>
              {postAuthorIsCertifiedCreator(post) ? (
                <CreatorCertificationBadge variant={variant || creatorBadgeIcon ? 'icon' : 'label'} />
              ) : null}
              {canRemix ? <RemixAvailabilityBadge /> : null}
            </span>
            <span className="aha-work-card-metrics">
              <LycheeMetric value={totalConsumedLychee ?? 0} />
              <span title="评论数"><MessageCircle size={15} /> {numberLabel(post.comment_count)}</span>
            </span>
          </footer>
        ) : null}
      </div>
    </AhaLink>
  )
}

function WorkDetailPage({
  postIdValue,
  highlightedCommentId,
  shareId = '',
  returnHref = '/',
  currentUser,
  authReady,
  requireAuth,
  showNotice,
  refreshCurrentUser,
  scrollContainerSelector,
}: {
  postIdValue: string
  highlightedCommentId?: string | null
  shareId?: string
  returnHref?: string
  currentUser: AhaUser | null
  authReady: boolean
  requireAuth: (message?: string) => boolean
  showNotice: ShowNotice
  refreshCurrentUser: () => void
  scrollContainerSelector?: string
}) {
  const [post, setPost] = useState<ApiPost | null>(null)
  const [comments, setComments] = useState<AhaComment[]>([])
  const [loading, setLoading] = useState(true)
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [commentsLoadingMore, setCommentsLoadingMore] = useState(false)
  const [commentsHasMore, setCommentsHasMore] = useState(false)
  const [commentsNextPage, setCommentsNextPage] = useState(1)
  const [error, setError] = useState<string | UserError>('')
  const [liked, setLiked] = useState(false)
  const [likeBusy, setLikeBusy] = useState(false)
  const [commentLikeBusyIds, setCommentLikeBusyIds] = useState<Set<string>>(() => new Set())
  const [activeReplyId, setActiveReplyId] = useState('')
  const [activeHighlightCommentId, setActiveHighlightCommentId] = useState(highlightedCommentId ?? '')
  const [usageSession, setUsageSession] = useState<AiToolAccessSession | null>(null)
  const [sharedExperience, setSharedExperience] = useState<{ shareId: string; renderUrl: string } | null>(null)
  const [experienceLoading, setExperienceLoading] = useState(false)
  const [experienceOpening, setExperienceOpening] = useState(false)
  const [experienceError, setExperienceError] = useState<string | UserError>('')
  const [experienceRetry, setExperienceRetry] = useState(0)
  const [skillUsing, setSkillUsing] = useState(false)
  const [remixCreating, setRemixCreating] = useState(false)
  const [previewViewport, setPreviewViewport] = useState<WorkPreviewViewport>('desktop')
  const [descriptionExpanded, setDescriptionExpanded] = useState(false)
  const remixRequestIdRef = useRef('')
  const remixWorkspaceIdRef = useRef('')
  const experienceRequestRef = useRef<{
    key: string
    promise: Promise<{ session: AiToolAccessSession | null; shared: { shareId: string; renderUrl: string } | null }>
  } | null>(null)
  const mobileWorkspace = useMobileWorkspaceViewport()
  const pendingContentType = post ? postContentType(post) : ''
  const pendingRenderUrl = post ? workRenderUrl(post) : ''
  const pendingToolId = post && pendingContentType === 'AI_TOOL' ? workAiToolId(post, pendingRenderUrl) : ''

  const closeInlineReply = useCallback(() => {
    setActiveReplyId('')
  }, [])

  useDismissInlineReply(activeReplyId, closeInlineReply)

  const loadDetail = useCallback(() => {
    setLoading(true)
    setError('')
    setPreviewViewport('desktop')
    setDescriptionExpanded(false)
    fetchPostDetail(postIdValue)
      .then((detail) => {
        setPost(detail)
        setLiked(Boolean(detail.liked_by_me))
        document.title = `${postTitle(detail)} - Aha！灵光一现`
      })
      .catch((err) => setError(toUserError(err, '作品读取失败，请稍后重试')))
      .finally(() => setLoading(false))
  }, [postIdValue])

  const loadComments = useCallback((page = 0, append = false) => {
    if (append) {
      setCommentsLoadingMore(true)
    } else {
      setCommentsLoading(true)
    }
    fetchPostComments(postIdValue, { sort: 'hot', page, size: COMMENT_PAGE_SIZE })
      .then((items) => {
        const mapped = items.map(mapComment)
        setComments((current) => (append ? appendUniqueComments(current, mapped) : mapped))
        setCommentsHasMore(items.length >= COMMENT_PAGE_SIZE)
        setCommentsNextPage(page + 1)
      })
      .catch(() => undefined)
      .finally(() => {
        if (append) setCommentsLoadingMore(false)
        else setCommentsLoading(false)
      })
  }, [postIdValue])

  const loadMoreComments = useCallback(() => {
    if (commentsLoading || commentsLoadingMore || !commentsHasMore) return
    loadComments(commentsNextPage, true)
  }, [commentsHasMore, commentsLoading, commentsLoadingMore, commentsNextPage, loadComments])

  useAhaSurfaceInfiniteScroll(!loading && !commentsLoading && !commentsLoadingMore && commentsHasMore, loadMoreComments, scrollContainerSelector)

  useEffect(() => {
    loadDetail()
    loadComments(0, false)
  }, [loadComments, loadDetail])

  useEffect(() => {
    setUsageSession(null)
    setSharedExperience(null)
    setExperienceError('')
    if (!authReady || !pendingToolId || (!shareId && !currentUser)) {
      setExperienceLoading(false)
      return undefined
    }

    if (!shareId) {
      const retainedSession = readWorkHistorySession(postIdValue, pendingToolId)
      if (retainedSession) {
        setUsageSession(retainedSession)
        setExperienceLoading(false)
        return undefined
      }
    }

    let alive = true
    setExperienceLoading(true)
    const requestKey = shareId
      ? `share:${shareId}:${currentUser?.id ?? 'anonymous'}:${experienceRetry}`
      : `normal:${postIdValue}:${pendingToolId}:${currentUser?.id ?? ''}:${experienceRetry}`
    const existingRequest = experienceRequestRef.current?.key === requestKey
      ? experienceRequestRef.current
      : null
    const request = existingRequest ?? {
      key: requestKey,
      promise: shareId
        ? (async () => {
            const share = await fetchToolStateShare(shareId)
            let renderUrl = share.renderUrl || share.directUrl || ''
            if (currentUser) {
              try {
                const access = await createToolShareAccessSession(shareId)
                renderUrl = access.directUrl || renderUrl
              } catch (reason) {
                if (!renderUrl) throw reason
              }
            }
            if (!renderUrl) throw new Error('TOOL_SHARE_RENDER_URL_MISSING')
            return { session: null, shared: { shareId, renderUrl } }
          })()
        : createAiToolAccessSession(pendingToolId).then((session) => ({ session, shared: null })),
    }
    experienceRequestRef.current = request
    request.promise
      .then((result) => {
        if (!alive) return
        setUsageSession(result.session)
        setSharedExperience(result.shared)
        if (result.session) writeWorkHistorySession(postIdValue, result.session)
      })
      .catch((reason) => {
        if (!alive) return
        setExperienceError(toUserError(reason, shareId
          ? '分享状态读取失败，请稍后重试'
          : '体验会话创建失败，请稍后重试'))
      })
      .finally(() => {
        if (experienceRequestRef.current === request) experienceRequestRef.current = null
        if (alive) setExperienceLoading(false)
      })
    return () => {
      alive = false
    }
  }, [authReady, currentUser?.id, experienceRetry, pendingToolId, postIdValue, shareId])

  useEffect(() => {
    setActiveHighlightCommentId(highlightedCommentId ?? '')
  }, [highlightedCommentId])

  useEffect(() => {
    if (!activeHighlightCommentId || commentsLoading || comments.length === 0) return undefined
    const target = document.getElementById(`comment-${CSS.escape(activeHighlightCommentId)}`)
    if (!target) return undefined
    target.scrollIntoView({ block: 'center', behavior: 'smooth' })
    const timer = window.setTimeout(() => setActiveHighlightCommentId(''), COMMENT_HIGHLIGHT_MS)
    return () => window.clearTimeout(timer)
  }, [activeHighlightCommentId, comments, commentsLoading])

  if (loading) return <LoadingState label="正在打开作品" />
  if (error && toUserError(error).code === 'AI_SKILL_RETIRED') return <RetiredSkillPage />
  if (error) return <ErrorState error={error} retry={loadDetail} />
  if (!post) return <EmptyState icon={<Code2 size={26} />} title="作品不存在" body="这个作品可能已经被删除或还在审核中。" />

  const activePost = post
  const activeContentType = postContentType(activePost)
  const renderUrl = workRenderUrl(activePost)
  const routePostId = postDetailRouteId(activePost) || postIdValue
  const isSkillPost = isAiSkillPost(activePost)
  const aiSkill = postAiSkill(activePost)
  const skillReadmeMd = sourceStringField(aiSkill, 'readme_md', 'readmeMd')
  const runtimeToolId = workAiToolId(activePost, renderUrl)
  const experienceRenderUrl = activeContentType === 'AI_TOOL'
    ? sharedExperience?.renderUrl || usageSession?.renderUrl || ''
    : renderUrl
  const stateSharingAvailable = postStateSharingAvailable(activePost)
  const remixIdentity = workRemixIdentity(activePost, renderUrl)
  const totalConsumedLychee = postTotalConsumedLychee(activePost)
  const allowRemix = postAllowRemix(activePost)
  const remixAvailable = postRemixAvailable(activePost)
  const canRemix = Boolean(!shareId && allowRemix && remixAvailable && remixIdentity)
  const remixedFrom = postRemixedFrom(activePost)
  const author = postAuthor(activePost)
  const authorAvatar = postAuthorAvatar(activePost)
  const authorIsCertifiedCreator = postAuthorIsCertifiedCreator(activePost)
  const description = postFullDescription(activePost)
  const descriptionCharacters = Array.from(description)
  const descriptionCanExpand = descriptionCharacters.length > 100
  const visibleDescription = descriptionCanExpand && !descriptionExpanded
    ? descriptionCharacters.slice(0, 100).join('')
    : description
  const workLocked = !shareId && authReady && !currentUser
  const shareError = experienceError ? toUserError(experienceError) : null
  const shareRequiresLogin = Boolean(
    shareId
    && !currentUser
    && shareError
    && (shareError.status === 401 || ['UNAUTHORIZED', 'AUTH_REQUIRED'].includes(shareError.code)),
  )

  if (isSkillPost) {
    return <RetiredSkillPage />
  }

  function openWorkLogin() {
    const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`
    prepareAuthRedirect(returnTo, '请先登录')
    navigate('/login')
  }

  async function openFreshExperience() {
    if (!requireAuth('登录后才能体验作品') || !runtimeToolId || experienceOpening) return
    const nextWindow = window.open('', '_blank')
    setExperienceOpening(true)
    try {
      const session = await createAiToolAccessSession(runtimeToolId)
      writeWorkHistorySession(postIdValue, session)
      if (nextWindow) nextWindow.location.href = session.renderUrl
      else window.location.href = session.renderUrl
    } catch (reason) {
      nextWindow?.close()
      showNotice(toUserError(reason, '体验会话创建失败，请稍后重试'), 'error')
    } finally {
      setExperienceOpening(false)
    }
  }

  async function toggleLike() {
    if (!requireAuth('登录后才能收藏作品')) return
    setLikeBusy(true)
    try {
      if (liked) {
        await unlikePost(routePostId)
        setLiked(false)
        setPost({ ...activePost, like_count: Math.max((activePost.like_count ?? 0) - 1, 0), liked_by_me: false })
      } else {
        await likePost(routePostId)
        setLiked(true)
        setPost({ ...activePost, like_count: (activePost.like_count ?? 0) + 1, liked_by_me: true })
      }
    } catch (err) {
      showNotice(toUserError(err, '收藏失败'), 'error')
    } finally {
      setLikeBusy(false)
    }
  }

  async function submitComment(input: WorkCommentSubmitInput) {
    if (!requireAuth('登录后才能评论作品')) return false
    try {
      const created = await createPostComment(routePostId, {
        body: input.body,
        images: input.images,
        attachedToolId: input.attachedToolId,
      })
      if (created) setComments((current) => [mapComment(created), ...current])
      setPost({ ...activePost, comment_count: (activePost.comment_count ?? 0) + 1 })
      showNotice('评论已发布')
      return true
    } catch (err) {
      showNotice(commentUserError(err), 'error')
      return false
    }
  }

  async function toggleCommentLike(comment: AhaComment) {
    if (!requireAuth('登录后才能点赞评论')) return
    if (commentLikeBusyIds.has(comment.id)) return

    const nextLiked = !comment.likedByMe
    setCommentLikeBusyIds((current) => new Set(current).add(comment.id))
    setComments((current) => updateCommentTree(current, comment.id, (item) => ({
      ...item,
      likedByMe: nextLiked,
      likes: Math.max(item.likes + (nextLiked ? 1 : -1), 0),
    })))

    try {
      if (nextLiked) {
        await likeComment(routePostId, comment.id)
      } else {
        await unlikeComment(routePostId, comment.id)
      }
    } catch (err) {
      setComments((current) => updateCommentTree(current, comment.id, (item) => ({
        ...item,
        likedByMe: comment.likedByMe,
        likes: comment.likes,
      })))
      showNotice(toUserError(err, '评论点赞失败'), 'error')
    } finally {
      setCommentLikeBusyIds((current) => {
        const next = new Set(current)
        next.delete(comment.id)
        return next
      })
    }
  }

  function openReplyComposer(comment: AhaComment) {
    if (!requireAuth('登录后才能回复评论')) return
    setActiveReplyId(comment.id)
  }

  async function submitReply(comment: AhaComment, input: WorkCommentSubmitInput) {
    if (!requireAuth('登录后才能回复评论')) return false

    try {
      const created = await createPostComment(routePostId, {
        body: input.body,
        images: input.images,
        attachedToolId: input.attachedToolId,
        parentId: comment.id,
        replyToUserId: comment.authorId,
        replyToNickname: comment.author,
      })
      if (created) {
        setComments((current) => appendReplyToCommentTree(current, comment.id, mapComment(created)))
      } else {
        loadComments()
      }
      closeInlineReply()
      setPost({ ...activePost, comment_count: (activePost.comment_count ?? 0) + 1 })
      showNotice('回复已发布')
      return true
    } catch (err) {
      showNotice(commentUserError(err), 'error')
      return false
    }
  }

  async function copyShareLink() {
    const url = `${window.location.origin}/works/${encodeURIComponent(routePostId)}${shareId ? `?shareId=${encodeURIComponent(shareId)}` : ''}`
    try {
      await navigator.clipboard.writeText(buildPostShareText(postTitle(activePost), url))
      showNotice('分享内容已复制')
    } catch (err) {
      showNotice(toUserError(err, '复制失败'), 'error')
    }
  }

  async function startSkillUsage() {
    if (mobileWorkspace) {
      showNotice('请在电脑端使用')
      return
    }
    if (!requireAuth('登录后才能使用 Skill')) return
    const skillId = sourceStringField(aiSkill, 'skill_id', 'skillId')
    const versionId = sourceStringField(aiSkill, 'active_version_id', 'activeVersionId')
    const useUrl = sourceStringField(aiSkill, 'use_url', 'useUrl')
    if (!useUrl) {
      showNotice('这个 Skill 暂时无法使用', 'error')
      return
    }
    const workspaceWindow = window.open('', '_blank')
    if (!workspaceWindow) {
      showNotice('浏览器阻止了新页面，请允许弹出窗口后重试', 'error')
      return
    }
    workspaceWindow.opener = null
    setSkillUsing(true)
    try {
      const workspace = await useAiSkill(useUrl, {
        title: `${postTitle(activePost)} - 本次任务`,
        version_id: versionId || undefined,
      })
      if (workspaceWindow.closed) {
        showNotice('工作台已创建，可在创作中心继续打开')
        return
      }
      const workspaceUrl = new URL(`/create/projects/${encodeURIComponent(workspace.workspace_id)}/editor`, window.location.origin)
      workspaceWindow.location.replace(workspaceUrl.href)
    } catch (error) {
      workspaceWindow.close()
      showNotice(toUserError(error, '使用 Skill 失败'), 'error')
    } finally {
      setSkillUsing(false)
    }
  }

  function showRemixError(err: unknown) {
    const code = getApiErrorCode(err)
    const status = getApiErrorStatus(err)
    const raw = err instanceof Error ? err.message : String(err)
    const userError = toUserError(err, '创建自己的版本失败')
    const showMappedError = (message: string) => showNotice({ ...userError, message }, 'error')
    if (status === 401 || code === 'UNAUTHORIZED' || raw.includes('UNAUTHORIZED')) {
      openWorkLogin()
    } else if (code === 'REMIX_SOURCE_NOT_AVAILABLE' || raw.includes('REMIX_SOURCE_NOT_AVAILABLE')) {
      showMappedError('这个作品暂无可用源码，请作者重新发布后再试')
    } else if (code === 'REMIX_NOT_ALLOWED' || raw.includes('REMIX_NOT_ALLOWED')) {
      showMappedError('作者暂未允许基于这个作品创建自己的版本')
    } else if (code === 'REMIX_REQUEST_ID_CONFLICT' || raw.includes('REMIX_REQUEST_ID_CONFLICT')) {
      showMappedError('本次创建请求已使用，请重新发送')
    } else if (code === 'AI_TOOL_REMIX_SOURCE_UNSAFE' || raw.includes('AI_TOOL_REMIX_SOURCE_UNSAFE')) {
      showMappedError('作品源码没有通过安全检查，暂时无法创建自己的版本')
    } else if (status === 404 || ['AI_TOOL_NOT_FOUND', 'AI_SKILL_NOT_FOUND'].includes(code)) {
      showMappedError('作品不存在或已被删除')
    } else if (status === 403) {
      showMappedError('请先解锁作品，或确认当前账号具有使用权限')
    } else {
      showNotice(userError, 'error')
    }
  }

  async function createRemixWorkspace(
    prompt: string,
    options: { reasoningEffort?: AiWorkspaceReasoningEffort; images: File[]; files: File[] },
  ) {
    if (!requireAuth('登录后才能创建自己的版本')) return
    if (!remixIdentity || remixCreating || remixRequestIdRef.current) return
    const normalizedPrompt = prompt.trim()
    if (!normalizedPrompt) {
      showNotice('先说说你希望如何修改这个作品')
      return
    }
    const requestId = typeof crypto?.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`
    remixRequestIdRef.current = requestId
    setRemixCreating(true)
    try {
      let workspaceId = remixWorkspaceIdRef.current
      if (!workspaceId) {
        const result = remixIdentity.workType === 'AI_SKILL'
          ? await remixAiSkill(remixIdentity.workId, requestId)
          : await remixAiTool(remixIdentity.workId, requestId)
        workspaceId = result.workspaceId
        remixWorkspaceIdRef.current = workspaceId
      }
      let imageContextPaths: Array<{ path: string; type: 'file' }> = []
      if (options.images.length) {
        const imageUpload = await uploadAiWorkspaceFiles(workspaceId, {
          files: options.images,
          extract_zip: false,
        })
        imageContextPaths = imageUpload.files
          .filter((file) => file.type === 'file' && file.path)
          .map((file) => ({ path: file.path, type: 'file' as const }))
      }
      if (options.files.length) {
        await uploadAiWorkspaceFiles(workspaceId, {
          files: options.files,
          extract_zip: true,
        })
      }
      await sendAiWorkspaceMessage(workspaceId, {
        prompt: normalizedPrompt,
        reasoning_effort: options.reasoningEffort,
        context_paths: imageContextPaths.length ? imageContextPaths : undefined,
      })
      window.location.href = `/create/projects/${encodeURIComponent(workspaceId)}/editor`
    } catch (err) {
      showRemixError(err)
    } finally {
      if (remixRequestIdRef.current === requestId) remixRequestIdRef.current = ''
      setRemixCreating(false)
    }
  }

  return (
    <section className="aha-page aha-work-detail-page">
      <div className="aha-work-detail-layout">
        <article className={`aha-work-watch${isSkillPost ? ' is-skill-detail' : ''}`}>
          <header className="aha-work-titlebar">
            <div className="aha-work-detail-topline">
              <AhaLink href={returnHref} className="aha-detail-return">
                <ArrowLeft size={17} />
                <span>返回</span>
              </AhaLink>
              {!isSkillPost ? (
                <WorkPreviewViewportControls value={previewViewport} onChange={setPreviewViewport} />
              ) : null}
            </div>
            <div className="aha-work-heading-row">
              <div className="aha-work-title-row">
                <h1>{postTitle(post)}</h1>
                {totalConsumedLychee !== null ? <LycheeMetric value={totalConsumedLychee} /> : null}
              </div>
            </div>
          </header>
          <div className="aha-work-detail-stage">
          {isSkillPost ? (
            <section className={`aha-skill-readme${workLocked ? ' is-auth-locked' : ''}`} aria-label="Skill 使用说明">
              {workLocked ? (
                <WorkAuthLock onLogin={openWorkLogin} />
              ) : skillReadmeMd ? (
                <MarkdownDocument text={skillReadmeMd} />
              ) : (
                <div className="aha-skill-readme-empty">
                  <Sparkles size={30} />
                  <strong>{authReady ? '暂无使用说明' : '正在确认登录状态'}</strong>
                  {authReady && description ? <p>{description}</p> : null}
                </div>
              )}
            </section>
          ) : (
            <div className={`aha-work-preview-section is-${previewViewport}`}>
              {shareId ? (
                <div className="aha-shared-readonly-banner">
                  <span>正在查看固定版本，此状态只读。</span>
                  <button
                    type="button"
                    onClick={() => navigate(`/works/${encodeURIComponent(routePostId)}`)}
                  >
                    查看原应用 / 重新体验
                  </button>
                </div>
              ) : null}
              <ResizableWorkPreviewFrame
                viewport={previewViewport}
                className={`aha-work-frame-wrap${workLocked || shareRequiresLogin ? ' is-auth-locked' : ''}`}
              >
                {workLocked || shareRequiresLogin ? (
                  <WorkAuthLock onLogin={openWorkLogin} />
                ) : experienceLoading ? (
                  <div className="aha-work-auth-pending">{shareId ? '正在恢复分享状态' : '正在创建体验会话'}</div>
                ) : experienceError ? (
                  <div className="aha-frame-empty">
                    <AlertCircle size={34} />
                    <span>{toUserError(experienceError).message}</span>
                    <UserErrorMeta errorId={toUserError(experienceError).errorId} />
                    <button type="button" onClick={() => setExperienceRetry((current) => current + 1)}>重新尝试</button>
                  </div>
                ) : authReady && experienceRenderUrl ? (
                  <WorkPreviewFrame
                    src={experienceRenderUrl}
                    title={`${postTitle(post)} 作品预览`}
                    contentType={activeContentType}
                    toolId={runtimeToolId}
                    canUseRuntime={!shareId}
                    usageSessionId={usageSession?.usageSessionId}
                    stateSharingEnabled={stateSharingAvailable}
                    sharedShareId={shareId}
                    readOnly={Boolean(shareId)}
                    showNotice={showNotice}
                    refreshCurrentUser={refreshCurrentUser}
                  />
                ) : (
                  <div className="aha-work-auth-pending">{authReady ? '作品暂时无法体验' : '正在确认登录状态'}</div>
                )}
              </ResizableWorkPreviewFrame>
            </div>
          )}
          <div className="aha-work-info-scroll">
            <div className="aha-work-detail-metadata">
              {description ? (
                <div className="aha-work-header-description">
                  <p>
                    <span>{visibleDescription}{descriptionCanExpand && !descriptionExpanded ? '…' : ''}</span>
                    {descriptionCanExpand ? (
                      <button
                        type="button"
                        aria-expanded={descriptionExpanded}
                        onClick={() => setDescriptionExpanded((current) => !current)}
                      >
                        {descriptionExpanded ? '收起' : '展开'}
                      </button>
                    ) : null}
                  </p>
                </div>
              ) : null}
              {remixedFrom ? (
                <div className="aha-work-header-source">
                  <GitFork size={14} aria-hidden="true" />
                  <span>基于</span>
                  <AhaLink href={`/works/${encodeURIComponent(remixedFrom.workId)}`}>《{remixedFrom.title}》</AhaLink>
                  <span>创建</span>
                </div>
              ) : null}
              <div className="aha-work-author-line">
                <div className="aha-author-compact">
                  <Avatar src={authorAvatar} name={author} />
                  <span className="aha-author-identity">
                    <span className="aha-author-name-line">
                      <strong>{author}</strong>
                      {authorIsCertifiedCreator ? <CreatorCertificationBadge variant="icon" showTooltip /> : null}
                    </span>
                  </span>
                </div>
                <time className="aha-work-author-date" dateTime={post.created_at}>{dateLabel(post.created_at)}</time>
              </div>
            </div>
            <div className={`aha-work-sticky-controls${canRemix ? '' : ' has-no-remix-composer'}`}>
              <section className="aha-work-actions" aria-label="作品互动">
                <div className="aha-work-primary-actions">
                  <button
                    className={liked ? 'is-active' : ''}
                    type="button"
                    title={liked ? '取消收藏' : '收藏'}
                    aria-label={liked ? '取消收藏' : '收藏'}
                    disabled={likeBusy}
                    onClick={() => void toggleLike()}
                  >
                    <Bookmark size={19} fill={liked ? 'currentColor' : 'none'} />
                    <span>{liked ? '已收藏' : '收藏'}</span>
                  </button>
                  <button type="button" onClick={() => void copyShareLink()}>
                    <Share2 size={19} />
                    <span>分享</span>
                  </button>
                  {activeContentType === 'AI_TOOL' ? (
                    <button
                      className="aha-visit-button"
                      type="button"
                      disabled={!runtimeToolId || experienceOpening}
                      onClick={() => void openFreshExperience()}
                    >
                      <ExternalLink size={18} />
                      <span>{experienceOpening ? '正在创建新会话' : shareId ? '重新体验' : '访问'}</span>
                    </button>
                  ) : (
                    <a
                      className="aha-visit-button"
                      href={renderUrl || undefined}
                      target={renderUrl ? '_blank' : undefined}
                      rel={renderUrl ? 'noreferrer' : undefined}
                      aria-disabled={!renderUrl}
                      onClick={(event) => {
                        if (renderUrl) return
                        event.preventDefault()
                        showNotice('作品暂时无法访问', 'error')
                      }}
                    >
                      <ExternalLink size={18} />
                      <span>访问</span>
                    </a>
                  )}
                </div>
              </section>
              {canRemix && remixIdentity ? (
                <RemixPromptComposer
                  submitting={remixCreating}
                  onSubmit={createRemixWorkspace}
                  onNotice={showNotice}
                  onError={showRemixError}
                />
              ) : null}
              <WorkCommentComposer
                currentUser={currentUser}
                placeholder="说说你的想法"
                onEmpty={() => showNotice('请输入文字或添加附件')}
                onNotice={(message) => showNotice(message, 'error')}
                onSubmit={submitComment}
              />
            </div>
            <section className="aha-comments" id="comments">
              <header>
                <span>{numberLabel(comments.length)} 条讨论</span>
              </header>
              {commentsLoading ? <p className="aha-comments-hint">正在加载评论...</p> : null}
              {comments.map((comment) => (
                <WorkCommentItem
                  activeReplyId={activeReplyId}
                  comment={comment}
                  commentLikeBusyIds={commentLikeBusyIds}
                  currentUser={currentUser}
                  highlightedCommentId={activeHighlightCommentId}
                  key={comment.id}
                  onNotice={(message) => showNotice(message, 'error')}
                  onOpenReply={openReplyComposer}
                  onSubmitReply={submitReply}
                  onToggleLike={toggleCommentLike}
                />
              ))}
              {commentsLoadingMore ? <p className="aha-comments-hint">正在加载更多评论...</p> : null}
              {!commentsLoading && comments.length === 0 ? <p className="aha-comments-hint">还没有评论，留下一句反馈。</p> : null}
            </section>
          </div>
          </div>
        </article>
      </div>
    </section>
  )
}

function WorkAuthLock({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="aha-work-auth-lock">
      <div>
        <LogIn size={24} />
        <strong>登录后使用这个作品</strong>
        <p>登录或注册后会自动回到当前作品。</p>
        <button type="button" onClick={onLogin}>登录 / 注册</button>
      </div>
    </div>
  )
}

function RetiredSkillPage() {
  return (
    <section className="aha-page aha-retired-skill-page">
      <div>
        <Sparkles size={30} aria-hidden="true" />
        <h1>该功能已下架</h1>
        <p>Skills 已停止提供使用、购买、发布和二创，当前只支持 AI 应用。</p>
        <AhaLink href="/">返回作品广场</AhaLink>
      </div>
    </section>
  )
}

function BrainstormPage({
  detailId,
  detailReturnHref = '/',
  compose = false,
  currentUser,
  highlightedCommentId,
  refreshKey = '',
  requireAuth,
  showNotice,
}: {
  detailId?: string
  detailReturnHref?: string
  compose?: boolean
  currentUser: AhaUser | null
  highlightedCommentId?: string | null
  refreshKey?: string
  requireAuth: (message?: string) => boolean
  showNotice: ShowNotice
}) {
  const [query, setQuery] = useState('')
  const [posts, setPosts] = useState<ApiPost[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [nextPage, setNextPage] = useState(1)
  const [error, setError] = useState<string | UserError>('')

  const loadIdeas = useCallback((page = 0, append = false) => {
    if (append) {
      setLoadingMore(true)
    } else {
      setLoading(true)
    }
    setError('')
    fetchPosts({ sort: 'latest', page, size: 50 })
      .then((result) => {
        const items = result.items.filter(isBrainstormPost)
        setPosts((current) => (append ? appendUniquePosts(current, items) : items))
        setHasMore(result.has_next)
        setNextPage(page + 1)
      })
      .catch((err) => setError(toUserError(err, '内容读取失败，请稍后重试')))
      .finally(() => {
        if (append) {
          setLoadingMore(false)
        } else {
          setLoading(false)
        }
      })
  }, [])

  useEffect(() => {
    if (detailId || compose) return
    document.title = '需求发布 - Aha！灵光一现'
    loadIdeas(0, false)
  }, [compose, detailId, loadIdeas, refreshKey])

  const visiblePosts = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    if (!keyword) return posts
    return posts.filter((post) => {
      const text = `${postTitle(post)} ${postDescription(post)} ${postAuthor(post)}`.toLowerCase()
      return text.includes(keyword)
    })
  }, [posts, query])

  const loadMoreIdeas = useCallback(() => {
    if (loading || loadingMore || !hasMore) return
    loadIdeas(nextPage, true)
  }, [hasMore, loadIdeas, loading, loadingMore, nextPage])

  useAhaSurfaceInfiniteScroll(!detailId && !compose && !loading && !loadingMore && hasMore, loadMoreIdeas)

  useEffect(() => {
    if (detailId || compose || loading) return
    restoreSurfaceScrollPosition('aha:brainstorm-scroll-top')
  }, [compose, detailId, loading, visiblePosts.length])

  if (compose) return <BrainstormComposePage currentUser={currentUser} requireAuth={requireAuth} showNotice={showNotice} />
  if (detailId) {
    return (
      <BrainstormDetail
        currentUser={currentUser}
        highlightedCommentId={highlightedCommentId}
        ideaId={detailId}
        returnHref={detailReturnHref}
        requireAuth={requireAuth}
        showNotice={showNotice}
      />
    )
  }

  return (
    <section className="aha-page aha-brainstorm-page">
      <form
        className="aha-search"
        onSubmit={(event) => {
          event.preventDefault()
        }}
      >
        <Search size={20} />
        <input value={query} onChange={(event) => setQuery(event.currentTarget.value)} placeholder="搜索需求、作者、讨论方向" />
        <button type="submit">搜索</button>
      </form>
      {loading ? <LoadingState label="正在加载需求" /> : null}
      {error ? <ErrorState error={error} retry={loadIdeas} /> : null}
      {!loading && !error && !visiblePosts.length && !hasMore && !loadingMore ? (
        <EmptyState icon={<Lightbulb size={26} />} title="还没有需求" body="你可以先发布一个需求，让同频的人看见。" />
      ) : null}
      <section className="aha-idea-list">
        {visiblePosts.map((post) => <IdeaCard post={post} key={postId(post)} />)}
      </section>
      {loadingMore ? <p className="aha-load-more">正在加载更多...</p> : null}
    </section>
  )
}

function brainstormDraftTitle(body: string, hasImages: boolean) {
  return compact(body, 34) || (hasImages ? '图片需求' : '新的需求')
}

type BrainstormPendingImage = {
  id: string
  file: File
  previewUrl: string
}

type BrainstormComposeImage =
  | { kind: 'remote'; id: string; src: string; url: string }
  | { kind: 'pending'; id: string; src: string }

const brainstormGeneratedTitles = new Set(['随口一说', '图片想法', '新的想法', '图片需求', '新的需求'])

function brainstormEditableDraftBody(draft: { body: string; title: string }) {
  if (draft.body.trim()) return draft.body
  const title = draft.title.trim()
  return title && !brainstormGeneratedTitles.has(title) ? title : ''
}

function isPostImageAlreadyAttachedError(error: unknown) {
  if (getApiErrorCode(error) === 'POST_IMAGE_ALREADY_ATTACHED') return true
  const message = error instanceof Error ? error.message : String(error)
  return message.includes('POST_IMAGE_ALREADY_ATTACHED')
}

let brainstormDefaultPlaceIdPromise: Promise<string> | null = null

function resolveBrainstormDefaultPlaceId() {
  if (!brainstormDefaultPlaceIdPromise) {
    brainstormDefaultPlaceIdPromise = fetchPosts({
      campusId: AHA_DEFAULT_CAMPUS_ID,
      category: 'OTHER',
      sort: 'latest',
      page: 0,
      size: 20,
    })
      .then((page) => page.items.find((post) => post.place_id)?.place_id ?? AHA_DEFAULT_PLACE_ID)
      .catch(() => AHA_DEFAULT_PLACE_ID)
  }
  return brainstormDefaultPlaceIdPromise
}

function BrainstormComposePage({
  currentUser,
  requireAuth,
  showNotice,
}: {
  currentUser: AhaUser | null
  requireAuth: (message?: string) => boolean
  showNotice: ShowNotice
}) {
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const pendingImagesRef = useRef<BrainstormPendingImage[]>([])
  const [body, setBody] = useState('')
  const [imageUrls, setImageUrls] = useState<string[]>([])
  const [pendingImages, setPendingImages] = useState<BrainstormPendingImage[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [error, setError] = useState<string | UserError>('')
  const totalImageCount = imageUrls.length + pendingImages.length
  const composeImages = useMemo<BrainstormComposeImage[]>(() => [
    ...imageUrls.map((url) => ({ kind: 'remote' as const, id: `remote-${url}`, src: url, url })),
    ...pendingImages.map((image) => ({ kind: 'pending' as const, id: image.id, src: image.previewUrl })),
  ], [imageUrls, pendingImages])

  const persistDraft = useCallback(async (nextBody: string, nextImageUrls: string[]) => {
    const placeId = await resolveBrainstormDefaultPlaceId()
    return savePostDraft({
      title: brainstormDraftTitle(nextBody, nextImageUrls.length > 0),
      body: nextBody,
      campusId: AHA_DEFAULT_CAMPUS_ID,
      place: AHA_PUBLISH_CONTEXT,
      placeId,
      category: 'OTHER',
      imageUrls: nextImageUrls,
    })
  }, [])

  useEffect(() => {
    pendingImagesRef.current = pendingImages
  }, [pendingImages])

  useEffect(() => () => {
    pendingImagesRef.current.forEach((image) => URL.revokeObjectURL(image.previewUrl))
    pendingImagesRef.current = []
  }, [])

  useEffect(() => {
    document.title = '发布需求 - Aha！灵光一现'
    if (!currentUser) {
      setLoading(false)
      requireAuth('登录后才能发布')
      return
    }
    let alive = true
    setLoading(true)
    setError('')
    fetchPostDraft()
      .then((draft) => {
        if (!alive) return
        setBody(brainstormEditableDraftBody(draft))
        setImageUrls(draft.imageUrls)
        setPendingImages([])
      })
      .catch((err) => {
        if (alive) setError(toUserError(err, '草稿读取失败，请稍后重试'))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [currentUser, requireAuth])

  function hasFileTransfer(dataTransfer: DataTransfer | null | undefined) {
    return Array.from(dataTransfer?.types ?? []).includes('Files')
  }

  function imageFilesFromItems(items: DataTransferItemList | null | undefined) {
    if (!items) return []
    return Array.from(items)
      .filter((item) => item.kind === 'file')
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null && file.type.startsWith('image/'))
  }

  const handleImageSelect = useCallback((files: FileList | File[] | null) => {
    if (!files?.length) return
    if (uploading || publishing) {
      showNotice('正在发布，稍后再添加图片')
      if (imageInputRef.current) imageInputRef.current.value = ''
      return
    }
    if (!requireAuth('登录后才能发布')) return
    const selected = Array.from(files).filter((file) => file.type.startsWith('image/'))
    if (!selected.length) {
      showNotice('请选择图片文件', 'error')
      if (imageInputRef.current) imageInputRef.current.value = ''
      return
    }
    const slots = Math.max(0, 9 - totalImageCount)
    if (!slots) {
      showNotice('最多添加 9 张图片', 'error')
      if (imageInputRef.current) imageInputRef.current.value = ''
      return
    }
    const nextImages = selected.slice(0, slots).map((file) => ({
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }))
    if (selected.length > nextImages.length) showNotice('最多添加 9 张图片')
    else showNotice('图片已添加，发布时上传')
    setError('')
    setPendingImages((current) => [...current, ...nextImages].slice(0, 9))
    if (imageInputRef.current) imageInputRef.current.value = ''
  }, [publishing, requireAuth, showNotice, totalImageCount, uploading])

  useEffect(() => {
    function handleWindowPaste(event: globalThis.ClipboardEvent) {
      const imageFiles = imageFilesFromItems(event.clipboardData?.items)
      if (!imageFiles.length) return
      event.preventDefault()
      handleImageSelect(imageFiles)
    }

    function handleWindowDragEnter(event: globalThis.DragEvent) {
      if (!hasFileTransfer(event.dataTransfer)) return
      event.preventDefault()
      setDragActive(true)
    }

    function handleWindowDragOver(event: globalThis.DragEvent) {
      if (!hasFileTransfer(event.dataTransfer)) return
      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
      setDragActive(true)
    }

    function handleWindowDragLeave(event: globalThis.DragEvent) {
      if (
        event.clientX <= 0 ||
        event.clientY <= 0 ||
        event.clientX >= window.innerWidth ||
        event.clientY >= window.innerHeight
      ) {
        setDragActive(false)
      }
    }

    function handleWindowDrop(event: globalThis.DragEvent) {
      if (!hasFileTransfer(event.dataTransfer)) return
      event.preventDefault()
      setDragActive(false)
      handleImageSelect(event.dataTransfer?.files ?? null)
    }

    window.addEventListener('paste', handleWindowPaste)
    window.addEventListener('dragenter', handleWindowDragEnter)
    window.addEventListener('dragover', handleWindowDragOver)
    window.addEventListener('dragleave', handleWindowDragLeave)
    window.addEventListener('drop', handleWindowDrop)
    return () => {
      window.removeEventListener('paste', handleWindowPaste)
      window.removeEventListener('dragenter', handleWindowDragEnter)
      window.removeEventListener('dragover', handleWindowDragOver)
      window.removeEventListener('dragleave', handleWindowDragLeave)
      window.removeEventListener('drop', handleWindowDrop)
    }
  }, [handleImageSelect])

  async function removeRemoteImage(url: string) {
    const nextImageUrls = imageUrls.filter((item) => item !== url)
    setImageUrls(nextImageUrls)
    try {
      await persistDraft(body, nextImageUrls)
    } catch (err) {
      showNotice(toUserError(err, '草稿保存失败'), 'error')
    }
  }

  function removePendingImage(imageId: string) {
    setPendingImages((current) => {
      const target = current.find((image) => image.id === imageId)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return current.filter((image) => image.id !== imageId)
    })
  }

  async function submitPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!requireAuth('登录后才能发布')) return
    const nextBody = body.trim()
    const pendingImagesForPublish = pendingImages
    if (!nextBody && imageUrls.length === 0 && pendingImagesForPublish.length === 0) {
      showNotice('先写点内容或添加图片', 'error')
      return
    }
    setPublishing(true)
    setUploading(pendingImagesForPublish.length > 0)
    setError('')
    try {
      let nextImageUrls = imageUrls
      if (pendingImagesForPublish.length) {
        const uploaded = (await uploadPostImages(pendingImagesForPublish.map((image) => image.file), { bypassCache: true }))
          .map((url) => normalizeBackendDocumentUrl(url) ?? url)
          .filter(Boolean)
        nextImageUrls = Array.from(new Set([...imageUrls, ...uploaded])).slice(0, 9)
        const publishedLocalIds = new Set(pendingImagesForPublish.map((image) => image.id))
        pendingImagesForPublish.forEach((image) => URL.revokeObjectURL(image.previewUrl))
        setPendingImages((current) => current.filter((image) => !publishedLocalIds.has(image.id)))
        setImageUrls(nextImageUrls)
      }
      await persistDraft(nextBody, nextImageUrls)
      await publishPostDraft()
      showNotice('已提交审核')
      navigate('/')
    } catch (err) {
      const userError = toUserError(err, '发布失败')
      if (isPostImageAlreadyAttachedError(err)) {
        const hint = '这张图片链接已被旧帖子占用，请重新选择图片后发布。'
        setImageUrls([])
        setError(hint)
        try {
          await persistDraft(nextBody, [])
        } catch {
          /* keep original image ownership hint */
        }
        showNotice({ ...userError, message: hint }, 'error')
        return
      }
      setError(userError.message)
      showNotice(userError, 'error')
    } finally {
      setUploading(false)
      setPublishing(false)
    }
  }

  if (loading) return <LoadingState label="正在打开发布页" />

  return (
    <section className={`aha-page aha-brainstorm-compose-page ${dragActive ? 'is-drag-active' : ''}`}>
      <AhaLink href="/" className="aha-back-link">
        <ArrowLeft size={18} />
        <span>返回</span>
      </AhaLink>
      <form
        className={`aha-brainstorm-compose ${dragActive ? 'is-drag-active' : ''}`}
        onSubmit={submitPost}
      >
        <textarea
          value={body}
          onChange={(event) => setBody(event.currentTarget.value)}
          placeholder="说说你的需求、场景或想解决的问题..."
          rows={8}
          maxLength={2000}
        />
        {composeImages.length ? (
          <div className="aha-compose-image-grid" aria-label="已添加图片">
            {composeImages.map((image) => (
              <figure key={image.id}>
                <img src={image.src} alt="" />
                <button
                  type="button"
                  aria-label="删除图片"
                  disabled={uploading || publishing}
                  onClick={() => {
                    if (image.kind === 'remote') void removeRemoteImage(image.url)
                    else removePendingImage(image.id)
                  }}
                >
                  <X size={15} />
                </button>
              </figure>
            ))}
          </div>
        ) : null}
        {error ? (() => {
          const normalized = toUserError(error)
          return (
            <div className="aha-compose-error">
              <span>{normalized.message}</span>
              <UserErrorMeta errorId={normalized.errorId} />
            </div>
          )
        })() : null}
        <footer className="aha-compose-actions">
          <button
            className="aha-compose-image-button"
            type="button"
            disabled={uploading || publishing || totalImageCount >= 9}
            onClick={() => imageInputRef.current?.click()}
          >
            <ImagePlus size={18} />
            <span>{uploading ? '上传中' : '图片'}</span>
          </button>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(event) => void handleImageSelect(event.currentTarget.files)}
          />
          <span>{body.trim().length}/2000</span>
          <button className="aha-primary-link" type="submit" disabled={uploading || publishing}>
            {publishing ? '发布中' : '发布'}
          </button>
        </footer>
      </form>
    </section>
  )
}

function IdeaCard({ post }: { post: ApiPost }) {
  const cover = postCover(post)
  return (
    <AhaLink href={`/brainstorm/${encodeURIComponent(postId(post))}`} className="aha-idea-card" onClick={rememberBrainstormScrollPosition}>
      {cover ? <img src={cover} alt="" /> : <span><Lightbulb size={22} /></span>}
      <div>
        <h2>{postTitle(post)}</h2>
        <p>{postDescription(post) || '一个等待大家一起完善的需求。'}</p>
        <footer>
          <span>
            <Avatar src={postAuthorAvatar(post)} name={postAuthor(post)} className="aha-mini-avatar" />
            {postAuthor(post)}
            {postAuthorIsCertifiedCreator(post) ? <CreatorCertificationBadge /> : null}
          </span>
          <span title="收藏数"><Bookmark size={15} /> {numberLabel(post.like_count)}</span>
          <span><MessageCircle size={15} /> {numberLabel(post.comment_count)}</span>
        </footer>
      </div>
    </AhaLink>
  )
}

function BrainstormDetail({
  currentUser,
  ideaId,
  highlightedCommentId,
  returnHref,
  requireAuth,
  showNotice,
  scrollContainerSelector,
}: {
  currentUser: AhaUser | null
  ideaId: string
  highlightedCommentId?: string | null
  returnHref: string
  requireAuth: (message?: string) => boolean
  showNotice: ShowNotice
  scrollContainerSelector?: string
}) {
  const [post, setPost] = useState<ApiPost | null>(null)
  const [comments, setComments] = useState<AhaComment[]>([])
  const [commentLikeBusyIds, setCommentLikeBusyIds] = useState<Set<string>>(() => new Set())
  const [activeReplyId, setActiveReplyId] = useState('')
  const [commentsLoadingMore, setCommentsLoadingMore] = useState(false)
  const [commentsHasMore, setCommentsHasMore] = useState(false)
  const [commentsNextPage, setCommentsNextPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | UserError>('')
  const [liked, setLiked] = useState(false)
  const [likeBusy, setLikeBusy] = useState(false)
  const [activeHighlightCommentId, setActiveHighlightCommentId] = useState(highlightedCommentId ?? '')
  const [previewImage, setPreviewImage] = useState<ImagePreviewState | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const previewCloseTimer = useRef<number | null>(null)

  const closeInlineReply = useCallback(() => {
    setActiveReplyId('')
  }, [])

  useDismissInlineReply(activeReplyId, closeInlineReply)

  const closeImagePreview = useCallback(() => {
    setPreviewOpen(false)
    if (previewCloseTimer.current) window.clearTimeout(previewCloseTimer.current)
    previewCloseTimer.current = window.setTimeout(() => {
      setPreviewImage(null)
      previewCloseTimer.current = null
    }, 260)
  }, [])

  useEffect(() => () => {
    if (previewCloseTimer.current) window.clearTimeout(previewCloseTimer.current)
  }, [])

  useEffect(() => {
    if (!previewImage) return undefined
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeImagePreview()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [closeImagePreview, previewImage])

  useEffect(() => {
    let alive = true
    setLoading(true)
    Promise.all([
      fetchPostDetail(ideaId),
      fetchPostComments(ideaId, { sort: 'hot', page: 0, size: COMMENT_PAGE_SIZE }).catch(() => []),
    ])
      .then(([detail, commentItems]) => {
        if (!alive) return
        setPost(detail)
        setLiked(Boolean(detail.liked_by_me))
        setComments(commentItems.map(mapComment))
        setCommentsHasMore(commentItems.length >= COMMENT_PAGE_SIZE)
        setCommentsNextPage(1)
        document.title = `${postTitle(detail)} - 需求发布 - Aha！灵光一现`
      })
      .catch((err) => {
        if (alive) setError(toUserError(err, '内容读取失败，请稍后重试'))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [ideaId])

  useEffect(() => {
    setActiveHighlightCommentId(highlightedCommentId ?? '')
  }, [highlightedCommentId])

  useEffect(() => {
    if (!activeHighlightCommentId || loading || comments.length === 0) return undefined
    const target = document.getElementById(`comment-${CSS.escape(activeHighlightCommentId)}`)
    if (!target) return undefined
    target.scrollIntoView({ block: 'center', behavior: 'smooth' })
    const timer = window.setTimeout(() => setActiveHighlightCommentId(''), COMMENT_HIGHLIGHT_MS)
    return () => window.clearTimeout(timer)
  }, [activeHighlightCommentId, comments, loading])

  const loadMoreComments = useCallback(() => {
    if (commentsLoadingMore || !commentsHasMore) return
    setCommentsLoadingMore(true)
    fetchPostComments(ideaId, { sort: 'hot', page: commentsNextPage, size: COMMENT_PAGE_SIZE })
      .then((items) => {
        const mapped = items.map(mapComment)
        setComments((current) => appendUniqueComments(current, mapped))
        setCommentsHasMore(items.length >= COMMENT_PAGE_SIZE)
        setCommentsNextPage((current) => current + 1)
      })
      .catch(() => undefined)
      .finally(() => setCommentsLoadingMore(false))
  }, [commentsHasMore, commentsLoadingMore, commentsNextPage, ideaId])

  useAhaSurfaceInfiniteScroll(!loading && !commentsLoadingMore && commentsHasMore, loadMoreComments, scrollContainerSelector)

  if (loading) return <LoadingState label="正在打开需求" />
  if (error) return <ErrorState error={error} />
  if (!post) return <EmptyState icon={<Lightbulb size={26} />} title="需求不存在" body="这个需求可能已经被删除。" />

  const activePost = post

  function openImagePreview(image: string, event: MouseEvent<HTMLButtonElement>) {
    if (previewCloseTimer.current) {
      window.clearTimeout(previewCloseTimer.current)
      previewCloseTimer.current = null
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const imageElement = event.currentTarget.querySelector('img')
    const naturalWidth = imageElement?.naturalWidth || rect.width
    const naturalHeight = imageElement?.naturalHeight || rect.height
    setPreviewImage({
      src: image,
      rect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
      targetRect: fitImagePreviewRect(naturalWidth, naturalHeight),
    })
    setPreviewOpen(false)
    window.requestAnimationFrame(() => setPreviewOpen(true))
  }

  async function toggleLike() {
    if (!requireAuth('登录后才能收藏需求')) return
    setLikeBusy(true)
    try {
      if (liked) {
        await unlikePost(postId(activePost))
        setLiked(false)
        setPost({ ...activePost, like_count: Math.max((activePost.like_count ?? 0) - 1, 0), liked_by_me: false })
      } else {
        await likePost(postId(activePost))
        setLiked(true)
        setPost({ ...activePost, like_count: (activePost.like_count ?? 0) + 1, liked_by_me: true })
      }
    } catch (err) {
      showNotice(toUserError(err, '收藏失败'), 'error')
    } finally {
      setLikeBusy(false)
    }
  }

  async function submitComment(body: string) {
    if (!requireAuth('登录后才能参与讨论')) return false
    try {
      const created = await createPostComment(postId(activePost), { body })
      if (created) setComments((current) => [mapComment(created), ...current])
      setPost({ ...activePost, comment_count: (activePost.comment_count ?? 0) + 1 })
      showNotice('讨论已发布')
      return true
    } catch (err) {
      showNotice(toUserError(err, '发布失败'), 'error')
      return false
    }
  }

  async function toggleCommentLike(comment: AhaComment) {
    if (!requireAuth('登录后才能点赞评论')) return
    if (commentLikeBusyIds.has(comment.id)) return

    const nextLiked = !comment.likedByMe
    setCommentLikeBusyIds((current) => new Set(current).add(comment.id))
    setComments((current) => updateCommentTree(current, comment.id, (item) => ({
      ...item,
      likedByMe: nextLiked,
      likes: Math.max(item.likes + (nextLiked ? 1 : -1), 0),
    })))

    try {
      if (nextLiked) {
        await likeComment(postId(activePost), comment.id)
      } else {
        await unlikeComment(postId(activePost), comment.id)
      }
    } catch (err) {
      setComments((current) => updateCommentTree(current, comment.id, (item) => ({
        ...item,
        likedByMe: comment.likedByMe,
        likes: comment.likes,
      })))
      showNotice(toUserError(err, '评论点赞失败'), 'error')
    } finally {
      setCommentLikeBusyIds((current) => {
        const next = new Set(current)
        next.delete(comment.id)
        return next
      })
    }
  }

  function openReplyComposer(comment: AhaComment) {
    if (!requireAuth('登录后才能回复评论')) return
    setActiveReplyId(comment.id)
  }

  async function submitReply(comment: AhaComment, input: WorkCommentSubmitInput) {
    if (!requireAuth('登录后才能回复评论')) return false

    try {
      const created = await createPostComment(postId(activePost), {
        body: input.body,
        images: input.images,
        attachedToolId: input.attachedToolId,
        parentId: comment.id,
        replyToUserId: comment.authorId,
        replyToNickname: comment.author,
      })
      if (created) setComments((current) => appendReplyToCommentTree(current, comment.id, mapComment(created)))
      closeInlineReply()
      setPost({ ...activePost, comment_count: (activePost.comment_count ?? 0) + 1 })
      showNotice('回复已发布')
      return true
    } catch (err) {
      showNotice(commentUserError(err), 'error')
      return false
    }
  }

  async function copyShareLink() {
    const url = `${window.location.origin}/brainstorm/${encodeURIComponent(postId(activePost))}`
    try {
      await navigator.clipboard.writeText(buildPostShareText(postTitle(activePost), url))
      showNotice('分享内容已复制')
    } catch (err) {
      showNotice(toUserError(err, '复制失败'), 'error')
    }
  }

  const previewStyle = previewImage ? {
    '--aha-preview-left': `${previewImage.rect.left}px`,
    '--aha-preview-top': `${previewImage.rect.top}px`,
    '--aha-preview-width': `${previewImage.rect.width}px`,
    '--aha-preview-height': `${previewImage.rect.height}px`,
    '--aha-preview-target-left': `${previewImage.targetRect.left}px`,
    '--aha-preview-target-top': `${previewImage.targetRect.top}px`,
    '--aha-preview-target-width': `${previewImage.targetRect.width}px`,
    '--aha-preview-target-height': `${previewImage.targetRect.height}px`,
  } as CSSProperties : undefined

  return (
    <section className="aha-page aha-idea-detail-page">
      <AhaLink href={returnHref} className="aha-back-link">
        <ArrowLeft size={18} />
        <span>返回</span>
      </AhaLink>
      <article className="aha-idea-detail">
        <header>
          <h1>{postTitle(post)}</h1>
          <div>
            <Avatar src={postAuthorAvatar(post)} name={postAuthor(post)} className="aha-mini-avatar" />
            <span>{postAuthor(post)}</span>
            {postAuthorIsCertifiedCreator(post) ? <CreatorCertificationBadge /> : null}
            <span>{dateLabel(post.created_at)}</span>
          </div>
        </header>
        {getPostOriginalImageUrls(post).length ? (
          <div className="aha-idea-images">
            {getPostOriginalImageUrls(post).map((image) => (
              <button className="aha-idea-image-thumb" type="button" key={image} onClick={(event) => openImagePreview(image, event)}>
                <img src={image} alt="" />
              </button>
            ))}
          </div>
        ) : null}
        <p className="aha-idea-body">{postDescription(post) || stripHtml(post.body || post.plain_body || '') || '这个需求还在等待补充。'}</p>
        <section className="aha-work-actions aha-idea-actions" aria-label="需求互动">
          <button
            className={liked ? 'is-active' : ''}
            type="button"
            title={liked ? '取消收藏' : '收藏'}
            aria-label={liked ? '取消收藏' : '收藏'}
            disabled={likeBusy}
            onClick={() => void toggleLike()}
          >
            <Bookmark size={20} fill={liked ? 'currentColor' : 'none'} />
            <span>{numberLabel(post.like_count)}</span>
          </button>
          <a href="#brainstorm-comments">
            <MessageCircle size={20} />
            <span>{numberLabel(post.comment_count)}</span>
          </a>
          <button type="button" onClick={() => void copyShareLink()}>
            <Share2 size={20} />
            <span>分享</span>
          </button>
        </section>
      </article>
      <section className="aha-comments" id="brainstorm-comments">
        <header>
          <h2>讨论</h2>
          <span>{comments.length} 条</span>
        </header>
        <CommentComposer
          currentUser={currentUser}
          placeholder="补充一个方向..."
          onSubmit={submitComment}
        />
        {comments.map((comment) => (
          <WorkCommentItem
            activeReplyId={activeReplyId}
            comment={comment}
            commentLikeBusyIds={commentLikeBusyIds}
            currentUser={currentUser}
            highlightedCommentId={activeHighlightCommentId}
            key={comment.id}
            onNotice={(message) => showNotice(message, 'error')}
            onOpenReply={openReplyComposer}
            onSubmitReply={submitReply}
            onToggleLike={toggleCommentLike}
          />
        ))}
        {commentsLoadingMore ? <p className="aha-comments-hint">正在加载更多评论...</p> : null}
      </section>
      {previewImage ? (
        <div
          className={`aha-image-lightbox ${previewOpen ? 'is-open' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label="图片预览"
          style={previewStyle}
          onClick={closeImagePreview}
        >
          <figure className="aha-image-lightbox-figure" onClick={(event) => event.stopPropagation()}>
            <img src={previewImage.src} alt="" />
          </figure>
          <button className="aha-image-lightbox-close" type="button" aria-label="关闭图片预览" onClick={closeImagePreview}>
            <X size={20} />
          </button>
        </div>
      ) : null}
    </section>
  )
}

function CreatePage({
  currentUser,
  authReady,
  initialView = 'workspace',
}: {
  currentUser: AhaUser | null
  authReady: boolean
  initialView?: 'workspace' | 'earnings'
}) {
  useEffect(() => {
    document.title = '创作中心 - Aha！灵光一现'
  }, [])

  return (
    <CreationCenterPage
      authReady={authReady}
      currentUser={currentUser ? { name: currentUser.name, avatarUrl: currentUser.avatarUrl, isCreator: currentUser.isCreator } : null}
      initialView={initialView}
    />
  )
}

function NotFoundPage() {
  return (
    <section className="aha-page">
      <EmptyState
        icon={<Compass size={26} />}
        title="页面不存在"
        body="这个入口暂时没有开放。"
        action={<AhaLink href="/" className="aha-primary-link">回到广场</AhaLink>}
      />
    </section>
  )
}

function RouteLoadingFallback() {
  return (
    <section className="aha-page">
      <LoadingState label="正在加载页面" />
    </section>
  )
}

export function AhaApp() {
  const route = useRoute()
  const mobileHomeViewport = useMobileHomeViewport()
  const [currentUser, setCurrentUser] = useState<AhaUser | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [notice, setNotice] = useState<NoticeState | null>(null)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [authDialog, setAuthDialog] = useState<{ open: boolean; initialView: AuthDialogView }>({
    open: false,
    initialView: 'login',
  })
  const [refreshingUser, setRefreshingUser] = useState(false)
  const refreshingUserRef = useRef(false)
  const unreadRequestIdRef = useRef(0)

  const showNotice = useCallback((input: string | UserError, kind: NoticeState['kind'] = 'status') => {
    const normalized = typeof input === 'string'
      ? { message: input, errorId: null }
      : input
    setNotice({ text: normalized.message, kind, errorId: normalized.errorId })
    window.setTimeout(() => setNotice(null), normalized.errorId ? 7000 : 2600)
  }, [])

  const refreshUnread = useCallback(async () => {
    const requestId = unreadRequestIdRef.current + 1
    unreadRequestIdRef.current = requestId
    try {
      const count = await fetchUnreadNotificationCount()
      if (requestId === unreadRequestIdRef.current) setUnreadCount(count)
    } catch {
      if (requestId === unreadRequestIdRef.current) setUnreadCount(0)
    }
  }, [])

  const refreshCurrentUser = useCallback(async () => {
    if (refreshingUserRef.current) return
    refreshingUserRef.current = true
    setRefreshingUser(true)
    try {
      const user = await fetchMe({ force: true })
      setCurrentUser(userFromApi(user))
    } catch (error) {
      showNotice(toUserError(error, '刷新失败'), 'error')
    } finally {
      refreshingUserRef.current = false
      setRefreshingUser(false)
    }
  }, [showNotice])

  useEffect(() => {
    function handleAuthDialogRequest(event: Event) {
      const detail = (event as CustomEvent<AuthDialogRequestDetail>).detail
      setNotificationOpen(false)
      setAuthDialog({ open: true, initialView: detail?.initialView === 'register' ? 'register' : 'login' })
    }
    window.addEventListener(AUTH_DIALOG_REQUEST_EVENT, handleAuthDialogRequest)
    return () => window.removeEventListener(AUTH_DIALOG_REQUEST_EVENT, handleAuthDialogRequest)
  }, [])

  useEffect(() => {
    let alive = true
    async function loadSession() {
      try {
        const user = await fetchMe({ force: true }).catch(() => null)
        if (!alive) return
        setCurrentUser(userFromApi(user))
        setAuthReady(true)
        if (!user) {
          setUnreadCount(0)
          return
        }
        const unread = await fetchUnreadNotificationCount().catch(() => 0)
        if (alive) setUnreadCount(unread)
      } catch {
        if (!alive) return
        setCurrentUser(null)
        setUnreadCount(0)
        setAuthReady(true)
      }
    }
    void loadSession()
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    function handleAuthExpired() {
      setCurrentUser(null)
      setUnreadCount(0)
      setAuthReady(true)
    }
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleAuthExpired)
    return () => window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, handleAuthExpired)
  }, [])

  useEffect(() => {
    if (!currentUser) return undefined
    function refreshVisibleUnread() {
      if (document.visibilityState === 'visible') refreshUnread()
    }
    const intervalId = window.setInterval(refreshVisibleUnread, NOTIFICATION_UNREAD_REFRESH_INTERVAL_MS)
    document.addEventListener('visibilitychange', refreshVisibleUnread)
    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', refreshVisibleUnread)
    }
  }, [currentUser, refreshUnread])

  useEffect(() => {
    function handleAccountBalanceChanged() {
      void refreshCurrentUser()
    }
    window.addEventListener(ACCOUNT_BALANCE_CHANGED_EVENT, handleAccountBalanceChanged)
    return () => window.removeEventListener(ACCOUNT_BALANCE_CHANGED_EVENT, handleAccountBalanceChanged)
  }, [refreshCurrentUser])

  useEffect(() => {
    if (!currentUser) return undefined
    const intervalId = window.setInterval(() => {
      void refreshCurrentUser()
    }, ACCOUNT_BALANCE_REFRESH_INTERVAL_MS)
    return () => window.clearInterval(intervalId)
  }, [currentUser, refreshCurrentUser])

  useEffect(() => {
    if (route.pathname !== '/subscription') return
    void refreshCurrentUser()
  }, [route.pathname, refreshCurrentUser])

  useEffect(() => {
    if (route.pathname === '/memory/edit/page') navigate('/create', { replace: true })
    if (route.pathname === '/aha') navigate('/activity', { replace: true })
    if (route.pathname === '/creator') navigate('/create', { replace: true })
    if (route.pathname === '/brainstorm' && new URLSearchParams(route.search).get('compose') !== '1') navigate('/', { replace: true })
  }, [route.pathname, route.search])

  const requireAuth = useCallback((message = '登录后才能继续') => {
    if (currentUser) return true
    showNotice(message)
    prepareAuthRedirect(`${window.location.pathname}${window.location.search}`)
    navigate('/login')
    return false
  }, [currentUser, showNotice])

  const closeAuthDialog = useCallback(() => {
    setAuthDialog((current) => ({ ...current, open: false }))
    if (window.location.pathname === '/login' || window.location.pathname === '/register') {
      navigate('/', { replace: true })
    }
  }, [])

  const handleAuthSuccess = useCallback(async (returnTo: string) => {
    const user = await fetchMe({ force: true })
    setCurrentUser(userFromApi(user))
    setAuthReady(true)
    setAuthDialog((current) => ({ ...current, open: false }))
    void refreshUnread()

    const currentLocation = `${window.location.pathname}${window.location.search}`
    if (returnTo !== currentLocation) {
      const replace = window.location.pathname === '/login' || window.location.pathname === '/register'
      navigate(returnTo, { replace })
    }
  }, [refreshUnread])

  const authRouteView: AuthDialogView | null = route.pathname === '/register'
    ? 'register'
    : route.pathname === '/login'
      ? 'login'
      : null
  const authDialogOpen = Boolean(authRouteView) || authDialog.open
  const authSuccessFallback = authRouteView ? '/' : `${route.pathname}${route.search}`

  const workMatch = route.pathname.match(/^\/works\/([^/]+)$/)
  const legacyWorkMatch = route.pathname.match(/^\/memory\/page\/([^/]+)$/)
  const aiProjectEditorMatch = route.pathname.match(/^\/create\/projects\/([^/]+)\/editor$/)
  const isBrainstormCompose = route.pathname === '/brainstorm/new' || (route.pathname === '/brainstorm' && new URLSearchParams(route.search).get('compose') === '1')
  const brainstormMatch = isBrainstormCompose ? null : route.pathname.match(/^\/brainstorm\/([^/]+)$/)

  let content: ReactNode
  if (authRouteView) {
    content = (
      <GalleryPage
        key="auth-background"
        mode="home"
        currentUser={currentUser}
        openDetailInCurrentPage={mobileHomeViewport}
      />
    )
  }
  else if (route.pathname === '/') {
    content = (
      <GalleryPage
        key="home"
        mode="home"
        currentUser={currentUser}
        openDetailInCurrentPage={mobileHomeViewport}
      />
    )
  }
  else if (route.pathname === '/featured') content = <GalleryPage key="featured" mode="featured" currentUser={currentUser} />
  else if (route.pathname === '/my-apps') {
    content = (
      <GalleryPage
        key="my-apps"
        mode="my-apps"
        currentUser={currentUser}
        authReady={authReady}
        openDetailInCurrentPage={mobileHomeViewport}
      />
    )
  }
  else if (workMatch || legacyWorkMatch) {
    const workSearchParams = new URLSearchParams(route.search)
    const highlightedCommentId = workSearchParams.get(HIGHLIGHT_COMMENT_PARAM)
    const shareId = workSearchParams.get('shareId')?.trim() || ''
    const returnHref = workSearchParams.get('from') === 'create-earnings' ? '/create?view=earnings' : '/'
    content = (
      <WorkDetailPage
        postIdValue={decodeURIComponent((workMatch ?? legacyWorkMatch)?.[1] ?? '')}
        highlightedCommentId={highlightedCommentId}
        shareId={shareId}
        returnHref={returnHref}
        currentUser={currentUser}
        authReady={authReady}
        requireAuth={requireAuth}
        showNotice={showNotice}
        refreshCurrentUser={refreshCurrentUser}
      />
    )
  } else if (aiProjectEditorMatch) {
    content = (
      <AiProjectEditorPage
        projectId={decodeURIComponent(aiProjectEditorMatch[1])}
        authReady={authReady}
        canUseWorkspace={Boolean(currentUser)}
        requireAuth={requireAuth}
        showNotice={showNotice}
      />
    )
  } else if (route.pathname === '/create' || route.pathname === '/memory/edit/page') {
    const createSearchParams = new URLSearchParams(route.search)
    const initialView = createSearchParams.get('view') === 'earnings' ? 'earnings' : 'workspace'
    content = <CreatePage currentUser={currentUser} authReady={authReady} initialView={initialView} />
  } else if (route.pathname === '/brainstorm' && !isBrainstormCompose) content = <GalleryPage mode="home" currentUser={currentUser} />
  else if (isBrainstormCompose || brainstormMatch) {
    const brainstormSearchParams = new URLSearchParams(route.search)
    const highlightedCommentId = brainstormSearchParams.get(HIGHLIGHT_COMMENT_PARAM)
    content = (
      <BrainstormPage
        currentUser={currentUser}
        detailId={brainstormMatch ? decodeURIComponent(brainstormMatch[1]) : undefined}
        detailReturnHref="/"
        compose={isBrainstormCompose}
        highlightedCommentId={highlightedCommentId}
        refreshKey={route.search}
        requireAuth={requireAuth}
        showNotice={showNotice}
      />
    )
  } else if (route.pathname === '/activity' || route.pathname === '/aha') content = <AhaPage showNotice={showNotice} />
  else if (route.pathname === '/feedback') content = <FeedbackPage />
  else if (route.pathname === '/subscription') content = <SubscriptionPage />
  else if (route.pathname.startsWith('/profile')) {
    content = <AccountRoutes key={route.pathname} />
  } else if (route.pathname.startsWith('/legal/') || route.pathname === '/terms' || route.pathname === '/privacy') {
    content = <LegalPage />
  } else content = <NotFoundPage />

  const fullBleed = Boolean(aiProjectEditorMatch)
    || Boolean(workMatch || legacyWorkMatch)
    || route.pathname === '/feedback'
    || route.pathname.startsWith('/legal/')
    || route.pathname === '/terms'
    || route.pathname === '/privacy'
  const authDialogLayer = (
    <Suspense fallback={null}>
      <AuthDialog
        open={authDialogOpen}
        initialView={authRouteView ?? authDialog.initialView}
        successFallback={authSuccessFallback}
        onClose={closeAuthDialog}
        onSuccess={handleAuthSuccess}
      />
    </Suspense>
  )

  if (fullBleed) {
    return (
      <>
        {notice ? <AhaToast kind={notice.kind} errorId={notice.errorId}>{notice.text}</AhaToast> : null}
        <Suspense fallback={<RouteLoadingFallback />}>
          {content}
        </Suspense>
        {authDialogLayer}
      </>
    )
  }

  return (
    <AhaAppShell
      route={route}
      currentUser={currentUser}
      refreshingUser={refreshingUser}
      unreadCount={unreadCount}
      notice={notice}
      refreshCurrentUser={() => void refreshCurrentUser()}
      openNotifications={() => {
        if (!requireAuth('登录后才能查看通知')) return
        void refreshUnread()
        setNotificationOpen(true)
      }}
    >
      <Suspense fallback={<RouteLoadingFallback />}>
        {content}
      </Suspense>
      {authDialogLayer}
      <NotificationPanel open={notificationOpen} close={() => setNotificationOpen(false)} refreshUnread={refreshUnread} />
    </AhaAppShell>
  )
}

export default AhaApp
