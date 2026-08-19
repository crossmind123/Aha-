import { makeClientId } from './clientId'
import { AHA_DEFAULT_CAMPUS_ID, type AhaPublishContext } from './publishContext'
import type { WorkScoreSummary } from './workScoreTypes'

export type CampusId = string

export const CAMPUS_ID = AHA_DEFAULT_CAMPUS_ID
export const AUTH_SESSION_EXPIRED_EVENT = 'aha:auth-session-expired'
export const ACCOUNT_BALANCE_CHANGED_EVENT = 'aha:account-balance-changed'
const TOKEN_KEY = 'aha_access_token'
const REFRESH_TOKEN_KEY = 'aha_refresh_token'
const DEVICE_KEY = 'aha_device_id'
const RAW_API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/$/, '') ?? ''
const HTML_DRAFT_REQUEST_TIMEOUT_MS = 600 * 1000

type ApiRequestInit = RequestInit & {
  timeoutMs?: number
  auth?: boolean | 'optional'
  suppressAuthClear?: boolean
}

function resolveApiBaseUrl() {
  if (!RAW_API_BASE_URL) return ''
  return RAW_API_BASE_URL
}

const API_BASE_URL = resolveApiBaseUrl()
const POST_TITLE_MAX_LENGTH = 120
const USER_ME_CACHE_NAME = 'me-v2'

export type UserMe = {
  id: string
  email: string
  phone?: string
  display_name: string | null
  avatar_url: string | null
  lychee_count: number
  created_at: string | null
  is_admin: boolean
  is_creator: boolean
  ai_treasure_engineer: boolean
  creator_status: string | null
  membership: PaymentMembership | null
}

export type PayChannel = 'H5' | 'NATIVE'

export type PaymentOrderStatus =
  | 'CREATED'
  | 'PREPAY'
  | 'PAID'
  | 'CLOSED'
  | 'FAILED'
  | 'ABNORMAL'
  | (string & {})

export type PaymentProductType = 'MEMBERSHIP' | 'LYCHEE_TOPUP' | (string & {})

export type PaymentOrderType =
  | 'NEW_SUBSCRIPTION'
  | 'RENEWAL'
  | 'UPGRADE'
  | 'UPGRADE_RENEWAL'
  | 'UPGRADE_PRORATED'
  | 'LYCHEE_TOPUP'
  | (string & {})

export type PaymentMembership = {
  plan_id: string
  name: string
  rank: number
  active: boolean
  started_at: string | null
  expires_at: string | null
  daily_reward_amount: number
}

export type PaymentPlanQuote = {
  order_type: PaymentOrderType
  orderType?: PaymentOrderType
  amount_cents: number
  amountCents?: number
  amount_text: string
  amountText?: string
  grant_lychee_amount: number
  grantLycheeAmount?: number
  remaining_seconds: number | null
  remainingSeconds?: number | null
  total_period_seconds: number | null
  totalPeriodSeconds?: number | null
}

export type PaymentPlan = {
  plan_id: string
  name: string
  rank: number
  price_cents: number
  price_text: string
  base_lychee: number
  daily_reward: number
  cost_usd_quota: number
  current: boolean
  purchasable: boolean
  unavailable_reason: string | null
  quote: PaymentPlanQuote | null
}

export type PaymentPlansResponse = {
  membership: PaymentMembership
  lychee_count: number
  wechat_pay_configured: boolean
  plans: PaymentPlan[]
}

export type LycheeProduct = {
  name: string
  lychee_amount: number
  amount_cents: number
  amount_text: string
  first_purchase_only: boolean
  purchasable: boolean
  unavailable_reason: string | null
}

export type LycheeProductsResponse = {
  exchange_rate_text: string
  cent_per_lychee: number
  fixed_products: LycheeProduct[]
  custom_enabled: boolean
  custom_min_lychee: number
  custom_max_lychee: number | null
}

export type PaymentOrder = {
  order_id: string
  out_trade_no: string
  product_type: PaymentProductType
  plan_id: string | null
  plan_name: string | null
  order_type: PaymentOrderType
  pay_channel: PayChannel
  status: PaymentOrderStatus
  amount_cents: number
  amount_text: string
  lychee_amount: number | null
  grant_lychee_amount: number | null
  daily_reward_amount: number
  membership_started_at: string | null
  membership_expires_at: string | null
  expires_at: string | null
  paid_at: string | null
  h5_url: string | null
  code_url: string | null
  message: string | null
}

export type UpdateMeInput = {
  nickname?: string
  avatar?: File
}

export type PageResponse<T> = {
  items: T[]
  page: number
  size: number
  total_elements: number
  total_pages: number
  has_next: boolean
}

type ApiUserProfile = {
  id: number | string
  phone?: string
  email?: string
  nickname?: string | null
  display_name?: string | null
  displayName?: string | null
  avatar_url?: string | null
  avatarUrl?: string | null
  lychee_count?: number
  lycheeCount?: number
  created_at?: string
  createdAt?: string
  is_admin?: boolean
  isAdmin?: boolean
  is_creator?: boolean
  isCreator?: boolean
  ai_treasure_engineer?: boolean
  aiTreasureEngineer?: boolean
  creator?: boolean
  creator_status?: string | null
  creatorStatus?: string | null
  roles?: string[]
  role?: string | null
  membership?: PaymentMembership | null
}

type AuthSessionResponse = {
  accessToken?: string
  access_token?: string
  refreshToken?: string
  refresh_token?: string
  accessTokenExpireAt?: string
  access_token_expire_at?: string
  user?: ApiUserProfile
}

function isAuthSessionResponse(response: AuthSessionResponse | ApiUserProfile): response is AuthSessionResponse {
  return 'accessToken' in response || 'access_token' in response || 'refreshToken' in response || 'refresh_token' in response
}

export type CaptchaConfig = {
  enabled: boolean
  provider?: string
  site_key?: string
  action?: string
  scene_id?: string
  sceneId?: string
  encrypted_scene_id?: string
  encryptedSceneId?: string
  ekey?: string
  region?: string
  prefix?: string
}

export type PostCategory = 'SECOND_HAND' | 'TUTORING' | 'QNA' | 'RENTAL' | 'OTHER'
export type AiPostCategory = 'ARTWORK' | 'PROFILE' | 'UTILITY' | 'GAME' | 'EXPERIMENT'
export type PostStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'DELETED'
export type PostSort = 'latest' | 'hot' | 'featured'
export type PostContentType = 'TEXT' | 'HTML' | 'AI_TOOL' | 'AI_SKILL'

export type PostListParams = {
  campusId?: string
  category?: PostCategory | AiPostCategory | string | null
  contentType?: PostContentType | string | null
  featured?: boolean
  gallery_tag?: string | null
  sort?: PostSort
  page?: number
  size?: number
}

export type PostSearchParams = PostListParams & {
  keyword: string
  placeId?: string
}

export type PlacePostsParams = {
  campusId?: string
  onlyUnread?: boolean
  sort?: PostSort
  page?: number
  size?: number
}

export type MyPostsParams = {
  status?: PostStatus
  page?: number
  size?: number
  fresh?: boolean
}

export type CreatorOverviewResponse = {
  aiTreasureEngineer: boolean
  ai_treasure_engineer?: boolean
  publishedWorkCount: number
  published_work_count?: number
  totalConsumedLychee: number
  total_consumed_lychee?: number
  totalGrossRevenueCents: number
  total_gross_revenue_cents?: number
  totalPlatformCostCents: number
  total_platform_cost_cents?: number
  totalProfitCents: number
  total_profit_cents?: number
  totalEarningsCents: number
  total_earnings_cents?: number
  availableEarningsCents: number
  available_earnings_cents?: number
  paidEarningsCents: number
  paid_earnings_cents?: number
  totalEarningsText?: string
  total_earnings_text?: string
  availableEarningsText?: string
  available_earnings_text?: string
  paidEarningsText?: string
  paid_earnings_text?: string
  payoutAccountConfigured: boolean
  payout_account_configured?: boolean
}

export type CreatorWorkResponse = {
  toolId: string
  tool_id?: string
  postId?: string | number | null
  post_id?: string | number | null
  postPublicId?: string | null
  post_public_id?: string | null
  title: string
  description: string | null
  coverUrl: string | null
  cover_url?: string | null
  renderUrl: string
  render_url?: string
  useUrl?: string | null
  use_url?: string | null
  workType?: 'AI_TOOL' | 'AI_SKILL' | string
  work_type?: 'AI_TOOL' | 'AI_SKILL' | string
  visibility: 'PUBLIC' | 'PRIVATE' | string
  consumedLychee: number
  consumed_lychee?: number
  grossRevenueCents: number
  gross_revenue_cents?: number
  platformCostCents: number
  platform_cost_cents?: number
  profitCents: number
  profit_cents?: number
  earningsCents: number
  earnings_cents?: number
  earningsText?: string
  earnings_text?: string
  updatedAt: string
  updated_at?: string
}

export type CreatorPayoutAccountResponse = {
  alipayAccount: string | null
  alipay_account?: string | null
  alipayRealName: string | null
  alipay_real_name?: string | null
  alipayUpdatedAt: string | null
  alipay_updated_at?: string | null
}

export type CreatorEarningResponse = {
  id: number
  toolId: string
  tool_id?: string
  toolTitle: string
  tool_title?: string
  consumerUserId: number
  consumer_user_id?: number
  grossLycheeAmount: number
  gross_lychee_amount?: number
  consumedLychee?: number
  consumed_lychee?: number
  grossRevenueCents: number
  gross_revenue_cents?: number
  platformCostCents: number
  platform_cost_cents?: number
  profitCents: number
  profit_cents?: number
  creatorShareBps: number
  creator_share_bps?: number
  creatorAmountCents: number
  creator_amount_cents?: number
  creatorAmountText?: string
  creator_amount_text?: string
  status: 'EARNED' | 'PAID' | 'VOIDED' | string
  earnedAt: string
  earned_at?: string
}

export type CreatorPayoutResponse = {
  id: number
  creatorUserId: number
  amountCents: number
  alipayAccount: string
  alipayRealName: string
  status: 'PAID' | string
  paidAt: string
  operatorUserId: number
  externalTradeNo: string | null
  note: string | null
  createdAt: string
}

export type CreatorPayoutRequestResponse = {
  id: number
  creatorUserId: number
  creator_user_id?: number
  amountCents: number
  amount_cents?: number
  alipayAccount: string
  alipay_account?: string
  alipayRealName: string
  alipay_real_name?: string
  status: 'PENDING' | 'PAID' | 'REJECTED' | string
  payoutId: number | null
  payout_id?: number | null
  requestNote: string | null
  request_note?: string | null
  reviewedBy: string | null
  reviewed_by?: string | null
  reviewNote: string | null
  review_note?: string | null
  reviewedAt: string | null
  reviewed_at?: string | null
  paidAt: string | null
  paid_at?: string | null
  createdAt: string
  created_at?: string
  updatedAt: string
  updated_at?: string
}

export type CreatorWorksParams = {
  keyword?: string
  page?: number
  size?: number
  fresh?: boolean
}

export type CreatorEarningsParams = {
  toolId?: string
  page?: number
  size?: number
  fresh?: boolean
}

export type CreatorPayoutsParams = {
  page?: number
  size?: number
  fresh?: boolean
}

export type CreatorApplicationResponse = {
  id?: string | number
  userId?: string | number | null
  user_id?: string | number | null
  status?: 'PENDING' | 'APPROVED' | 'REJECTED' | string
  wechatId?: string | null
  wechat_id?: string | null
  reason?: string | null
  createdAt?: string | null
  created_at?: string | null
  updatedAt?: string | null
  updated_at?: string | null
}

export type CommentSort = 'latest' | 'earliest' | 'hot'
export type CommentStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'DELETED'

export type PostCommentsParams = {
  sort?: CommentSort
  page?: number
  size?: number
}

const MAX_PAGE_SIZE = 50

export type CreateCommentInput = {
  content?: string
  body?: string
  parentId?: string | number | null
  parent_id?: string | number | null
  rootParentId?: string | number | null
  replyToUserId?: string | number | null
  reply_to_user_id?: string | number | null
  replyToNickname?: string | null
}

export type UpdatePostInput = {
  title?: string | null
  body?: string
  placeId?: string
  contentType?: PostContentType
  imageUrl?: string | null
  images?: File[]
  retainedImageUrls?: string[]
}

export type ApiPostAiTool = {
  tool_id?: string | null
  toolId?: string | null
  post_id?: string | number | null
  postId?: string | number | null
  post_public_id?: string | null
  postPublicId?: string | null
  render_url?: string | null
  renderUrl?: string | null
  category?: string | null
  gallery_tag?: string | null
  galleryTag?: string | null
  visibility?: string | null
  cover_url?: string | null
  coverUrl?: string | null
  score_summary?: WorkScoreSummary | null
  scoreSummary?: WorkScoreSummary | null
}

export type ApiPostAiSkill = {
  skill_id?: string | null
  skillId?: string | null
  post_id?: string | number | null
  postId?: string | number | null
  post_public_id?: string | null
  postPublicId?: string | null
  title?: string | null
  description?: string | null
  category?: string | null
  cover_url?: string | null
  coverUrl?: string | null
  active_version_id?: string | null
  activeVersionId?: string | null
  use_url?: string | null
  useUrl?: string | null
  has_readme?: boolean | null
  hasReadme?: boolean | null
  readme_path?: string | null
  readmePath?: string | null
  readme_md?: string | null
  readmeMd?: string | null
  usage_count?: number | null
  usageCount?: number | null
  updated_at?: string | null
  updatedAt?: string | null
  score_summary?: WorkScoreSummary | null
  scoreSummary?: WorkScoreSummary | null
}

export type ApiPost = {
  id: string | number
  public_id?: string | null
  publicId?: string | null
  campus_id: string
  year?: number
  month?: number
  lng?: number | null
  lat?: number | null
  nx?: number | null
  ny?: number | null
  place_id: string | null
  type?: 'quick' | 'article' | 'html'
  content_type?: PostContentType
  category?: PostCategory | AiPostCategory | string | null
  gallery_tag?: string | null
  galleryTag?: string | null
  title?: string | null
  author?: string | { id: number | string; nickname: string | null; avatar_url: string | null }
  excerpt?: string
  body?: string
  plain_body?: string
  html?: string
  project_files?: ApiHtmlDraftFile[] | null
  render_url?: string | null
  renderUrl?: string | null
  web_project_render_url?: string | null
  ai_tool?: ApiPostAiTool | null
  aiTool?: ApiPostAiTool | null
  ai_skill?: ApiPostAiSkill | null
  aiSkill?: ApiPostAiSkill | null
  score_summary?: WorkScoreSummary | null
  scoreSummary?: WorkScoreSummary | null
  external_scripts?: string[] | null
  external_stylesheets?: string[] | null
  external_assets?: string[] | null
  assets?: Array<{ id: string; url: string; mime_type?: string; width?: number; height?: number }>
  cover_image_url?: string | null
  image_url?: string | null
  image_urls?: string[]
  images?: string[]
  address?: string
  status: string
  created_at: string
  updated_at?: string
  like_count?: number
  likeCount?: number
  favorite_count?: number
  comment_count?: number
  commentCount?: number
  reject_reason?: string | null
  rejectReason?: string | null
  liked_by_me?: boolean
  favorited_by_me?: boolean
  contentType?: PostContentType
  coverImageUrl?: string | null
  imageUrl?: string | null
  imageUrls?: string[]
  webProjectRenderUrl?: string | null
  createdAt?: string
  updatedAt?: string
  draftId?: string | number | null
  draft_id?: string | number | null
  draftPublicId?: string | null
  draft_public_id?: string | null
  sourceDraftId?: string | number | null
  source_draft_id?: string | number | null
}

function routeIdString(value: unknown) {
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

function routeIdFromSource(source: unknown, ...keys: string[]) {
  if (!source || typeof source !== 'object') return ''
  const record = source as Record<string, unknown>
  for (const key of keys) {
    const value = routeIdString(record[key])
    if (value) return value
  }
  return ''
}

export function postRouteId(post: ApiPost) {
  return routeIdFromSource(post.aiTool, 'postPublicId')
    || routeIdFromSource(post.ai_tool, 'post_public_id', 'postPublicId')
    || routeIdFromSource(post.aiSkill, 'postPublicId')
    || routeIdFromSource(post.ai_skill, 'postPublicId', 'post_public_id')
    || routeIdString(post.publicId)
    || routeIdString(post.public_id)
    || routeIdString(post.id)
}

function normalizeReviewStatus(status: string | null | undefined) {
  return (status ?? '').trim().toUpperCase()
}

export function isApprovedApiPost(post: Pick<ApiPost, 'status'> | null | undefined) {
  return normalizeReviewStatus(post?.status) === 'APPROVED'
}

function onlyApprovedPostPage(page: PageResponse<ApiPost>): PageResponse<ApiPost> {
  return { ...page, items: page.items.filter(isApprovedApiPost) }
}

const postCategoryLabels: Record<PostCategory, string> = {
  SECOND_HAND: '二手',
  TUTORING: '家教',
  QNA: '问答',
  RENTAL: '租房',
  OTHER: '创意',
}

export type ApiComment = {
  id: string
  user_id?: string | number
  author: string
  body: string
  user_nickname?: string
  user_avatar_url?: string | null
  content?: string
  parent_id?: string | null
  reply_to_user_id?: string | number | null
  reply_to_nickname?: string | null
  status?: CommentStatus | string
  reject_reason?: string | null
  created_at: string
  like_count?: number
  liked_by_me?: boolean
  replies: ApiComment[]
}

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

export type NotificationListParams = {
  page?: number
  size?: number
  unreadOnly?: boolean
}

export function isApprovedApiComment(comment: Pick<ApiComment, 'status'> | null | undefined) {
  return normalizeReviewStatus(comment?.status) === 'APPROVED'
}

export type HtmlDraftMode = 'GENERATE' | 'IMPROVE'
export type HtmlDraftContextMode = 'AUTO' | 'FULL' | 'SMART'

export type HtmlDraftFile = {
  path: string
  language: string
  content: string
}

export type HtmlDraftInput = {
  requestId?: string
  sessionId?: string | null
  title?: string | null
  mode: HtmlDraftMode
  contextMode?: HtmlDraftContextMode
  prompt: string
  existingHtml?: string | null
  files?: HtmlDraftFile[]
  imageUrls?: string[]
  campusId?: CampusId
  placeId?: string | null
}

export type HtmlDraftResponse = {
  sessionId: string
  targetPostId: number | null
  revisionNo: number | null
  title: string
  files: HtmlDraftFile[]
  html: string
  previewDocumentUrl: string | null
  externalScripts: string[]
  externalStylesheets: string[]
  externalAssets: string[]
  plainBody: string
  warnings: string[]
  remainingLycheeCount: number | null
  responseType: string
  message: string
  changeSummary: string
  changedPaths: string[]
  toolQuestion: HtmlDraftToolQuestion | null
}

export type HtmlDraftToolQuestionOption = {
  id: string
  label: string
  description?: string
}

export type HtmlDraftToolQuestion = {
  id: string
  title: string
  current: number
  total: number
  options: HtmlDraftToolQuestionOption[]
  allowOther: boolean
  allowSkip: boolean
}

export type HtmlDraftSessionMessage = {
  id: string | number
  role: string
  action: string | null
  content: string | null
  htmlSnapshot: string | null
  plainBodySnapshot: string | null
  createdAt: string
}

export type HtmlDraftSessionSummary = {
  sessionId: string
  targetPostId: number | null
  title: string
  lastMessage: string
  campusId: string
  placeId: string | null
  currentRevisionNo: number | null
  plainBody: string
  createdAt: string
  updatedAt: string
}

export type HtmlDraftSessionDetail = HtmlDraftSessionSummary & {
  files: HtmlDraftFile[]
  currentHtml: string
  previewDocumentUrl: string | null
  externalScripts: string[]
  externalStylesheets: string[]
  externalAssets: string[]
  messages: HtmlDraftSessionMessage[]
  revisions: HtmlDraftRevisionSummary[]
}

export type HtmlDraftRevisionSummary = {
  revisionNo: number
  changeSummary: string
  changedPaths: string[]
  restoredFromRevisionNo: number | null
  plainBody: string
  previewDocumentUrl: string | null
  externalScripts: string[]
  externalStylesheets: string[]
  externalAssets: string[]
  current: boolean
  createdAt: string
  files?: HtmlDraftFile[]
}

export type HtmlDraftRevisionDetail = HtmlDraftRevisionSummary & {
  sessionId: string
  files: HtmlDraftFile[]
}

export type HtmlDraftJobStatus =
  | 'PENDING'
  | 'CLARIFYING'
  | 'WAITING_USER_INPUT'
  | 'DESIGNING'
  | 'GENERATING_HTML'
  | 'GENERATING_CSS'
  | 'GENERATING_JS'
  | 'VALIDATING'
  | 'REPAIRING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELED'
  | string

export type HtmlDraftClarifyingQuestionOption = {
  id: string
  label: string
  description: string
}

export type HtmlDraftClarifyingQuestion = {
  id: string
  question: string
  whyItMatters: string
  options: HtmlDraftClarifyingQuestionOption[]
  allowCustom: boolean
}

export type HtmlDraftJobResponse = HtmlDraftResponse & {
  jobId: string
  status: HtmlDraftJobStatus
  stage: string
  progress: number | null
  clarifyRound: number | null
  maxClarifyRounds: number | null
  clarifyingQuestions: HtmlDraftClarifyingQuestion[]
  recommendedDefaults: Record<string, string>
  finalBrief: string | null
  errorCode: string | null
  errorMessage: string | null
}

export type HtmlDraftJobAnswer = {
  questionId?: string
  selectedOptionId?: string | null
  customText?: string
}

export type HtmlDraftPublishInput = {
  revisionNo?: number | null
  title?: string | null
  campusId?: CampusId | string
  placeId?: string | null
  category?: PostCategory
  imageUrls?: string[]
  coverImageUrl?: string | null
  activitySubmission?: boolean
  activitySourceType?: ActivitySubmissionSource
}

export type HtmlDraftSessionUpdateInput = {
  title?: string | null
}

export type HtmlDraftPublishResponse = {
  postId: number | null
  postPublicId: string | null
  updateSubmissionId: number | null
  postStatus: string
  updateStatus: string | null
  createdNewPost: boolean
  appliedImmediately: boolean
  message: string
  post: ApiPost | null
  activitySubmission: ActivitySubmission | null
}

export type HtmlTemplateResponse = {
  id: string | number
  campusId: string
  placeId: string | null
  placeName: string | null
  title: string
  description: string
  coverImageUrl: string | null
  html: string
  plainBody: string
  featured: boolean
  sortOrder: number
  author: {
    id: string
    nickname: string | null
    avatarUrl: string | null
  } | null
  templatedAt: string | null
  createdAt: string
  updatedAt: string
}

export type OptimizeHtmlDraftPromptInput = {
  requestId?: string
  prompt: string
  files?: HtmlDraftFile[]
  campusId?: CampusId
  placeId?: string | null
}

export type OptimizeHtmlDraftPromptResponse = {
  optimizedPrompt: string
  remainingLycheeCount: number | null
  message: string
}

export type ImportHtmlDraftProjectInput = {
  files?: File[]
  zip?: File
  campusId?: CampusId
  placeId?: string | null
}

export type ImportHtmlDraftProjectResponse = {
  sessionId: string
  revisionNo: number | null
  files: HtmlDraftFile[]
  libraries: Array<Record<string, unknown>>
  previewDocumentUrl: string | null
  externalScripts: string[]
  externalStylesheets: string[]
  externalAssets: string[]
  warnings: string[]
}

export type AiImageQuality = '1K' | '2K' | '4K' | 'low' | 'medium' | 'high' | 'standard' | 'hd'

export type GenerateAiPostImageInput = {
  requestId?: string
  prompt: string
  size?: string
  quality?: AiImageQuality | string
  style?: string
  usage?: 'POST' | 'HTML' | 'HTML_PROJECT' | string
  draftTitle?: string | null
  draftBody?: string | null
  draftCampusId?: CampusId | string | null
  draftPlace?: AhaPublishContext
  draftPlaceId?: string | null
  draftCategory?: PostCategory | string | null
  draftImageUrls?: string[]
}

export type EditAiPostImageInput = GenerateAiPostImageInput & {
  images?: File[]
  image?: File
  referenceImageUrls?: string[]
  referenceImageUrl?: string
}

export type SavePostDraftInput = {
  title?: string | null
  body?: string | null
  campusId?: CampusId | string | null
  place?: AhaPublishContext
  placeId?: string | null
  category?: PostCategory | string | null
  imageUrls?: string[]
}

export type AiPostImageResponse = {
  imageUrl: string
  storageKey: string
  optimizedPrompt: string
  promptOptimizeCostLychee: number | null
  imageCostLychee: number | null
  totalCostLychee: number | null
  remainingLycheeCount: number | null
  message: string
}

export type AiPostImageJobStatus =
  | 'PENDING'
  | 'OPTIMIZING_PROMPT'
  | 'GENERATING_IMAGE'
  | 'UPLOADING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELED'
  | string

export type AiPostImageJobResponse = AiPostImageResponse & {
  jobId: string
  type: string
  status: AiPostImageJobStatus
  stage: string
  progress: number
  mediaAssetId: string | number | null
  errorCode: string
  errorMessage: string
}

export type PostDraft = {
  draftId: string | null
  title: string
  body: string
  campusId: string
  placeId: string
  category: PostCategory | string
  contentType: PostContentType | string
  imageUrls: string[]
  pendingImageJobIds: string[]
  updatedAt: string | null
}

export type WebProjectLibrary = {
  name: string
  version: string
  type: string
  publicPath: string
  globalName: string | null
  allowedAliases: string[]
  enabled: boolean
}

type ApiHtmlDraftResponse = {
  session_id: string
  target_post_id?: number | null
  revision_no?: number | null
  title?: string | null
  files?: ApiHtmlDraftFile[]
  html?: string | null
  preview_document_url?: string | null
  external_scripts?: string[] | null
  external_stylesheets?: string[] | null
  external_assets?: string[] | null
  plain_body?: string
  warnings?: string[]
  remaining_lychee_count?: number | null
  response_type?: string | null
  message?: string | null
  change_summary?: string | null
  changed_paths?: string[] | null
  question?: unknown
  tool_question?: unknown
  tool_call?: unknown
  tool_calls?: unknown
}

type ApiHtmlDraftFile = {
  path?: string | null
  language?: string | null
  content?: string | null
}

type ApiHtmlDraftSessionMessage = {
  id: string | number
  role: string
  action?: string | null
  content?: string | null
  html_snapshot?: string | null
  plain_body_snapshot?: string | null
  created_at: string
}

type ApiHtmlDraftSessionSummary = {
  session_id: string
  target_post_id?: number | null
  title?: string | null
  last_message?: string | null
  campus_id?: string | null
  place_id?: string | null
  current_revision_no?: number | null
  plain_body?: string | null
  created_at?: string | null
  updated_at?: string | null
}

type ApiHtmlDraftSessionDetail = ApiHtmlDraftSessionSummary & {
  files?: ApiHtmlDraftFile[]
  current_html?: string | null
  preview_document_url?: string | null
  external_scripts?: string[] | null
  external_stylesheets?: string[] | null
  external_assets?: string[] | null
  messages?: ApiHtmlDraftSessionMessage[]
  revisions?: ApiHtmlDraftRevisionSummary[]
}

type ApiHtmlDraftRevisionSummary = {
  revision_no?: number | null
  change_summary?: string | null
  changed_paths?: string[] | null
  restored_from_revision_no?: number | null
  plain_body?: string | null
  preview_document_url?: string | null
  external_scripts?: string[] | null
  external_stylesheets?: string[] | null
  external_assets?: string[] | null
  current?: boolean | null
  created_at?: string | null
  files?: ApiHtmlDraftFile[]
}

type ApiHtmlTemplateResponse = {
  id: number | string
  campus_id?: string | null
  place_id?: string | null
  place_name?: string | null
  title?: string | null
  description?: string | null
  cover_image_url?: string | null
  html?: string | null
  plain_body?: string | null
  featured?: boolean | null
  sort_order?: number | null
  author?: {
    id?: number | string | null
    nickname?: string | null
    avatar_url?: string | null
  } | null
  templated_at?: string | null
  created_at?: string | null
  updated_at?: string | null
}

type ApiOptimizeHtmlDraftPromptResponse = {
  optimized_prompt?: string | null
  remaining_lychee_count?: number | null
  message?: string | null
}

type ApiImportHtmlDraftProjectResponse = {
  session_id?: string | null
  revision_no?: number | null
  files?: ApiHtmlDraftFile[]
  libraries?: Array<Record<string, unknown>>
  preview_document_url?: string | null
  external_scripts?: string[] | null
  external_stylesheets?: string[] | null
  external_assets?: string[] | null
  warnings?: string[]
}

type ApiHtmlDraftClarifyingQuestionOption = {
  id?: string | null
  label?: string | null
  description?: string | null
}

type ApiHtmlDraftClarifyingQuestion = {
  id?: string | null
  question?: string | null
  why_it_matters?: string | null
  options?: ApiHtmlDraftClarifyingQuestionOption[] | null
  allow_custom?: boolean | null
}

type ApiHtmlDraftJobResponse = ApiHtmlDraftResponse & {
  job_id?: string | null
  status?: string | null
  stage?: string | null
  progress?: number | null
  clarify_round?: number | null
  max_clarify_rounds?: number | null
  clarifying_questions?: ApiHtmlDraftClarifyingQuestion[] | null
  recommended_defaults?: Record<string, string> | null
  final_brief?: string | null
  error_code?: string | null
  error_message?: string | null
}

type ApiHtmlDraftPublishResponse = {
  post_id?: number | null
  post_public_id?: string | null
  postPublicId?: string | null
  update_submission_id?: number | null
  post_status?: string | null
  update_status?: string | null
  created_new_post?: boolean | null
  applied_immediately?: boolean | null
  message?: string | null
  post?: ApiPost | null
  activity_submission?: ApiActivitySubmission | null
  activitySubmission?: ApiActivitySubmission | null
}

type ApiAiPostImageResponse = {
  image_url?: string | null
  storage_key?: string | null
  optimized_prompt?: string | null
  prompt_optimize_cost_lychee?: number | null
  image_cost_lychee?: number | null
  total_cost_lychee?: number | null
  remaining_lychee_count?: number | null
  message?: string | null
}

type ApiAiPostImageJobResponse = ApiAiPostImageResponse & {
  job_id?: string | null
  type?: string | null
  status?: string | null
  stage?: string | null
  progress?: number | null
  media_asset_id?: string | number | null
  error_code?: string | null
  error_message?: string | null
}

type ApiPostDraft = {
  draft_id?: string | number | null
  draftId?: string | number | null
  id?: string | number | null
  title?: string | null
  campus_id?: string | null
  campusId?: string | null
  place_id?: string | number | null
  placeId?: string | number | null
  category?: string | null
  content_type?: string | null
  contentType?: string | null
  body?: string | null
  text?: string | null
  image_urls?: string[] | null
  imageUrls?: string[] | null
  pending_image_job_ids?: Array<string | number> | null
  pendingImageJobIds?: Array<string | number> | null
  updated_at?: string | null
  updatedAt?: string | null
}

type ApiPostDraftResponse = ApiPostDraft & {
  draft?: ApiPostDraft | null
  post_draft?: ApiPostDraft | null
  postDraft?: ApiPostDraft | null
}

type ApiPostPublishResponse = ApiPost & {
  post?: ApiPost | null
  data?: ApiPost | null
  item?: ApiPost | null
}

type ApiWebProjectLibrary = {
  name?: string | null
  version?: string | null
  type?: string | null
  public_path?: string | null
  global_name?: string | null
  allowed_aliases?: string[] | null
  enabled?: boolean | null
}

export type AdminCommentResponse = ApiComment & {
  post_id?: string | number
  status?: string
  reject_reason?: string | null
  updated_at?: string | null
  deleted_at?: string | null
}

type UploadPostImageResponse = {
  url: string
  key: string
}

export type FeedbackResponse = {
  id: string | number
  user_id: string | number
  content: string
  contact?: string | null
  image_urls?: string[]
  page_label?: string | null
  page_url?: string | null
  status: string
  handler_note?: string | null
  created_at: string
  updated_at?: string
}

export type SubmitFeedbackInput = {
  content: string
  contact?: string
  pageLabel?: string
  pageUrl?: string
  images?: File[]
}

export type ActivityStage = 'registration' | 'building' | 'review_voting' | 'awarded'
export type ActivityStatus = ActivityStage

export type ActivityParticipationMode = 'solo' | 'team' | 'match'
export type ActivitySubmissionSource = 'create_center' | 'zip_upload' | 'folder_upload'
export type ActivitySubmissionStatus = 'draft' | 'pending_review' | 'approved' | 'rejected' | 'withdrawn'
export type ActivityClaimStatus = 'not_eligible' | 'available' | 'claimed'

export type ActivityPrize = {
  title: string
  value: string
  note?: string
}

export type ActivityContentSection = {
  title: string
  paragraphs: string[]
}

export type ActivityRegistration = {
  id: string
  nickname: string
  wechat: string
  participationMode: ActivityParticipationMode
  projectIdea?: string
  createdAt: string
  groupQrUrl: string | null
}

export type ActivitySubmission = {
  id: string
  activityId: string
  postId: string
  title: string
  excerpt: string
  sourceType: ActivitySubmissionSource
  status: ActivitySubmissionStatus
  statusLabel: string
  submittedAt: string
  updatedAt: string
  voteCount: number
  votedByMe: boolean
  reviewSuggestion?: string
  rejectReason?: string
  post: ApiPost
}

export type ActivityAward = {
  id: string
  title: string
  rank: number
  prizeValue: string
  winnerName: string
  winnerAvatarUrl?: string | null
  submissionId: string
  claimStatus?: ActivityClaimStatus
  post: ApiPost
}

export type ActivityAwardSummary = {
  publishedAt: string
  winnerCount: number
  featuredSyncedCount: number
  popularAwardPostId?: string
}

export type ActivityDetail = {
  id: string
  slug: string
  title: string
  shortTitle: string
  season: string
  theme: string
  slogan: string
  stage: ActivityStage
  stageLabel: string
  status: ActivityStatus
  statusLabel: string
  registrationEnabled: boolean
  submissionEnabled: boolean
  votingEnabled: boolean
  participantCount: number
  participantLimit: number
  submissionCount: number
  posterUrl: string
  groupQrUrl: string | null
  qaGroupQrUrl: string | null
  claimQrUrl: string | null
  contentHtml: string
  prizes: ActivityPrize[]
  sections: ActivityContentSection[]
  registration: ActivityRegistration | null
  mySubmission: ActivitySubmission | null
  awards: ActivityAward[]
  awardSummary: ActivityAwardSummary | null
  myAward: ActivityAward | null
}

export type SubmitActivityRegistrationInput = {
  nickname: string
  wechat: string
  participationMode: ActivityParticipationMode
  projectIdea?: string
}

export type SubmitActivitySubmissionInput = {
  postId: string | number
  title: string
  excerpt: string
  sourceType: ActivitySubmissionSource
}

type ApiActivityPrize = {
  title?: string | null
  value?: string | null
  note?: string | null
}

type ApiActivitySubmission = {
  id?: string | number | null
  activity_id?: string | number | null
  activityId?: string | number | null
  post_id?: string | number | null
  postId?: string | number | null
  title?: string | null
  excerpt?: string | null
  source_type?: ActivitySubmissionSource | string | null
  sourceType?: ActivitySubmissionSource | string | null
  status?: ActivitySubmissionStatus | string | null
  status_label?: string | null
  statusLabel?: string | null
  submitted_at?: string | null
  submittedAt?: string | null
  updated_at?: string | null
  updatedAt?: string | null
  vote_count?: number | null
  voteCount?: number | null
  voted_by_me?: boolean | null
  votedByMe?: boolean | null
  review_suggestion?: string | null
  reviewSuggestion?: string | null
  reject_reason?: string | null
  rejectReason?: string | null
  post?: ApiPost | null
}

type ApiActivityAward = {
  id?: string | number | null
  award_type?: string | null
  awardType?: string | null
  title?: string | null
  rank?: number | null
  prize_value?: string | null
  prizeValue?: string | null
  winner_name?: string | null
  winnerName?: string | null
  winner_avatar_url?: string | null
  winnerAvatarUrl?: string | null
  submission_id?: string | number | null
  submissionId?: string | number | null
  claim_status?: ActivityClaimStatus | string | null
  claimStatus?: ActivityClaimStatus | string | null
  winner?: {
    user_id?: string | number | null
    userId?: string | number | null
    nickname?: string | null
    avatar_url?: string | null
    avatarUrl?: string | null
  } | null
  post?: ApiPost | null
}

type ApiActivityAwardSummary = {
  published_at?: string | null
  publishedAt?: string | null
  winner_count?: number | null
  winnerCount?: number | null
  featured_synced_count?: number | null
  featuredSyncedCount?: number | null
  popular_award_post_id?: string | number | null
  popularAwardPostId?: string | number | null
}

type ApiActivityRegistration = {
  id?: string | number | null
  nickname?: string | null
  wechat?: string | null
  participation_mode?: ActivityParticipationMode | string | null
  participationMode?: ActivityParticipationMode | string | null
  project_idea?: string | null
  projectIdea?: string | null
  created_at?: string | null
  createdAt?: string | null
  group_qr_url?: string | null
  groupQrUrl?: string | null
}

type ApiActivityDetail = {
  id?: string | number | null
  slug?: string | null
  title?: string | null
  short_title?: string | null
  shortTitle?: string | null
  season?: string | null
  theme?: string | null
  slogan?: string | null
  stage?: ActivityStage | string | null
  stage_label?: string | null
  stageLabel?: string | null
  status?: ActivityStatus | string | null
  status_label?: string | null
  statusLabel?: string | null
  registration_enabled?: boolean | null
  registrationEnabled?: boolean | null
  submission_enabled?: boolean | null
  submissionEnabled?: boolean | null
  voting_enabled?: boolean | null
  votingEnabled?: boolean | null
  participant_count?: number | null
  participantCount?: number | null
  participant_limit?: number | null
  participantLimit?: number | null
  submission_count?: number | null
  submissionCount?: number | null
  poster_url?: string | null
  posterUrl?: string | null
  group_qr_url?: string | null
  groupQrUrl?: string | null
  qa_group_qr_url?: string | null
  qaGroupQrUrl?: string | null
  claim_qr_url?: string | null
  claimQrUrl?: string | null
  content_html?: string | null
  contentHtml?: string | null
  prizes?: ApiActivityPrize[] | null
  sections?: ActivityContentSection[] | null
  registration?: ApiActivityRegistration | null
  my_submission?: ApiActivitySubmission | null
  mySubmission?: ApiActivitySubmission | null
  awards?: ApiActivityAward[] | null
  award_summary?: ApiActivityAwardSummary | null
  awardSummary?: ApiActivityAwardSummary | null
  my_award?: ApiActivityAward | null
  myAward?: ApiActivityAward | null
}

const ACTIVITY_STAGES: ActivityStage[] = ['registration', 'building', 'review_voting', 'awarded']
const ACTIVITY_PARTICIPATION_MODES: ActivityParticipationMode[] = ['solo', 'team', 'match']
const ACTIVITY_SUBMISSION_SOURCES: ActivitySubmissionSource[] = ['create_center', 'zip_upload', 'folder_upload']
const ACTIVITY_SUBMISSION_STATUSES: ActivitySubmissionStatus[] = ['draft', 'pending_review', 'approved', 'rejected', 'withdrawn']
const ACTIVITY_CLAIM_STATUSES: ActivityClaimStatus[] = ['not_eligible', 'available', 'claimed']

function cleanText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function cleanNumber(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function enumKey(value: unknown) {
  return cleanText(value).toLowerCase()
}

function mapActivityStage(value: unknown): ActivityStage {
  const normalized = enumKey(value)
  if (ACTIVITY_STAGES.includes(normalized as ActivityStage)) return normalized as ActivityStage
  switch (normalized) {
    case 'preparing':
    case 'registration_open':
    case 'full':
      return 'registration'
    case 'preliminary':
    case 'final':
      return 'building'
    case 'reviewing':
    case 'voting':
      return 'review_voting'
    case 'ended':
      return 'awarded'
    default:
      return 'registration'
  }
}

function mapActivityParticipationMode(value: unknown): ActivityParticipationMode {
  const normalized = enumKey(value)
  return ACTIVITY_PARTICIPATION_MODES.includes(normalized as ActivityParticipationMode) ? normalized as ActivityParticipationMode : 'solo'
}

function mapActivitySubmissionSource(value: unknown): ActivitySubmissionSource {
  const normalized = enumKey(value)
  return ACTIVITY_SUBMISSION_SOURCES.includes(normalized as ActivitySubmissionSource) ? normalized as ActivitySubmissionSource : 'create_center'
}

function mapActivitySubmissionStatus(value: unknown): ActivitySubmissionStatus {
  const normalized = enumKey(value)
  return ACTIVITY_SUBMISSION_STATUSES.includes(normalized as ActivitySubmissionStatus) ? normalized as ActivitySubmissionStatus : 'pending_review'
}

function mapActivityClaimStatus(value: unknown): ActivityClaimStatus {
  const normalized = enumKey(value)
  return ACTIVITY_CLAIM_STATUSES.includes(normalized as ActivityClaimStatus) ? normalized as ActivityClaimStatus : 'not_eligible'
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
    maintainApiCache(cacheScope(), true)
    return
  }
  clearApiCache()
  localStorage.removeItem(TOKEN_KEY)
}

function setRefreshToken(token: string | null | undefined) {
  if (token) localStorage.setItem(REFRESH_TOKEN_KEY, token)
  else localStorage.removeItem(REFRESH_TOKEN_KEY)
}

function maskAuthDebugValue(value: unknown): unknown {
  if (typeof value === 'string') {
    if (value.length > 24) return `${value.slice(0, 10)}...${value.slice(-6)}`
    return value
  }
  if (Array.isArray(value)) return value.map(maskAuthDebugValue)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key,
      /password|captcha/i.test(key) ? '<redacted>' : maskAuthDebugValue(item),
    ]))
  }
  return value
}

function isLoginDebugEnabled() {
  if (!import.meta.env.DEV || typeof window === 'undefined') return
  return window.localStorage.getItem('aha:debug-login') === '1'
}

function writeLoginDebugSnapshot(stage: string, value: unknown) {
  if (!isLoginDebugEnabled()) return
  window.sessionStorage.setItem('aha:debug-login-response', JSON.stringify({
    stage,
    at: new Date().toISOString(),
    value: maskAuthDebugValue(value),
    tokenSaved: Boolean(window.localStorage.getItem(TOKEN_KEY)),
    refreshTokenSaved: Boolean(window.localStorage.getItem(REFRESH_TOKEN_KEY)),
  }, null, 2))
}

function appendLoginDebugEvent(stage: string, value: unknown) {
  if (!isLoginDebugEnabled()) return
  const key = 'aha:debug-login-events'
  let events: unknown[] = []
  try {
    const raw = window.sessionStorage.getItem(key)
    events = raw ? JSON.parse(raw) as unknown[] : []
  } catch {
    events = []
  }
  events.push({
    stage,
    at: new Date().toISOString(),
    value: maskAuthDebugValue(value),
    tokenSaved: Boolean(window.localStorage.getItem(TOKEN_KEY)),
    refreshTokenSaved: Boolean(window.localStorage.getItem(REFRESH_TOKEN_KEY)),
  })
  window.sessionStorage.setItem(key, JSON.stringify(events.slice(-30), null, 2))
}

function shouldTraceAuthRequest(path: string) {
  return path.startsWith('/api/auth/') || path === '/api/users/me'
}

function jwtDebugPayload(token: string | null) {
  if (!token) return null
  try {
    const payload = token.split('.')[1]
    if (!payload) return null
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '=')
    const parsed = JSON.parse(atob(normalized)) as Record<string, unknown>
    return {
      sub: parsed.sub,
      iat: parsed.iat,
      exp: parsed.exp,
      tv: parsed.tv,
      hasPhone: typeof parsed.phone === 'string' && parsed.phone.length > 0,
    }
  } catch {
    return null
  }
}

async function readAuthDebugResponseBody(res: Response) {
  if (!isLoginDebugEnabled() || res.ok) return undefined
  try {
    const contentType = res.headers.get('content-type') ?? ''
    const text = await res.clone().text()
    if (!text) return undefined
    if (contentType.includes('application/json')) {
      try {
        return JSON.parse(text) as unknown
      } catch {
        return text.slice(0, 500)
      }
    }
    return text.slice(0, 500)
  } catch {
    return undefined
  }
}

export function clearAuthSession(options: { notify?: boolean } = {}) {
  appendLoginDebugEvent('clear-auth-session', {
    notify: Boolean(options.notify),
    stack: new Error().stack,
  })
  setToken(null)
  setRefreshToken(null)
  if (options.notify && typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT))
  }
}

function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY)
}

function getDeviceId() {
  const current = localStorage.getItem(DEVICE_KEY)
  if (current) return current
  const next = makeClientId()
  localStorage.setItem(DEVICE_KEY, next)
  return next
}

const activityStageLabels: Record<ActivityStage, string> = {
  registration: '报名中',
  building: '开发提交中',
  review_voting: '评审投票中',
  awarded: '获奖通报',
}

const activitySubmissionStatusLabels: Record<ActivitySubmissionStatus, string> = {
  draft: '草稿',
  pending_review: '待审核',
  approved: '已通过',
  rejected: '需修改',
  withdrawn: '已下架',
}

function mapApiActivityRegistration(raw: ApiActivityRegistration | null | undefined): ActivityRegistration | null {
  if (!raw) return null
  const nickname = cleanText(raw.nickname)
  const wechat = cleanText(raw.wechat)
  if (!nickname || !wechat) return null
  return {
    id: String(raw.id ?? `reg-${Date.now()}`),
    nickname,
    wechat,
    participationMode: mapActivityParticipationMode(raw.participation_mode ?? raw.participationMode),
    projectIdea: cleanText(raw.project_idea ?? raw.projectIdea) || undefined,
    createdAt: cleanText(raw.created_at ?? raw.createdAt) || new Date().toISOString(),
    groupQrUrl: cleanText(raw.group_qr_url ?? raw.groupQrUrl) || null,
  }
}

function mapApiActivitySubmission(raw: ApiActivitySubmission | null | undefined): ActivitySubmission | null {
  if (!raw) return null
  const post = raw.post
  const title = cleanText(raw.title) || cleanText(post?.title)
  if (!post || !title) return null
  const status = mapActivitySubmissionStatus(raw.status)
  const postId = String(raw.post_id ?? raw.postId ?? post.id)
  return {
    id: String(raw.id ?? `sub-${postId}`),
    activityId: String(raw.activity_id ?? raw.activityId ?? 'aha-s1'),
    postId,
    title,
    excerpt: cleanText(raw.excerpt) || cleanText(post.excerpt ?? post.plain_body),
    sourceType: mapActivitySubmissionSource(raw.source_type ?? raw.sourceType),
    status,
    statusLabel: cleanText(raw.status_label ?? raw.statusLabel) || activitySubmissionStatusLabels[status],
    submittedAt: cleanText(raw.submitted_at ?? raw.submittedAt) || new Date().toISOString(),
    updatedAt: cleanText(raw.updated_at ?? raw.updatedAt) || new Date().toISOString(),
    voteCount: cleanNumber(raw.vote_count ?? raw.voteCount, 0),
    votedByMe: Boolean(raw.voted_by_me ?? raw.votedByMe),
    reviewSuggestion: cleanText(raw.review_suggestion ?? raw.reviewSuggestion ?? raw.reject_reason ?? raw.rejectReason) || undefined,
    rejectReason: cleanText(raw.reject_reason ?? raw.rejectReason) || undefined,
    post,
  }
}

function mapApiActivityAward(raw: ApiActivityAward | null | undefined): ActivityAward | null {
  if (!raw?.post) return null
  const title = cleanText(raw.title)
  if (!title) return null
  const winner = raw.winner
  return {
    id: String(raw.id ?? `award-${raw.rank ?? raw.post.id}`),
    title,
    rank: cleanNumber(raw.rank, 999),
    prizeValue: cleanText(raw.prize_value ?? raw.prizeValue),
    winnerName: cleanText(raw.winner_name ?? raw.winnerName ?? winner?.nickname) || 'Aha 创作者',
    winnerAvatarUrl: cleanText(raw.winner_avatar_url ?? raw.winnerAvatarUrl ?? winner?.avatar_url ?? winner?.avatarUrl) || null,
    submissionId: String(raw.submission_id ?? raw.submissionId ?? ''),
    claimStatus: mapActivityClaimStatus(raw.claim_status ?? raw.claimStatus),
    post: raw.post,
  }
}

function mapApiActivityAwardSummary(raw: ApiActivityAwardSummary | null | undefined): ActivityAwardSummary | null {
  if (!raw) return null
  return {
    publishedAt: cleanText(raw.published_at ?? raw.publishedAt) || new Date().toISOString(),
    winnerCount: cleanNumber(raw.winner_count ?? raw.winnerCount, 0),
    featuredSyncedCount: cleanNumber(raw.featured_synced_count ?? raw.featuredSyncedCount, 0),
    popularAwardPostId: raw.popular_award_post_id ?? raw.popularAwardPostId ? String(raw.popular_award_post_id ?? raw.popularAwardPostId) : undefined,
  }
}

function mapApiActivityDetail(payload: ApiActivityDetail): ActivityDetail {
  const registration = mapApiActivityRegistration(payload.registration)
  const stage = mapActivityStage(payload.stage ?? payload.status)
  const id = String(payload.id ?? 'aha-s1')
  const prizes = Array.isArray(payload.prizes)
    ? payload.prizes
      .map((prize) => ({
        title: cleanText(prize.title),
        value: cleanText(prize.value),
        note: cleanText(prize.note) || undefined,
      }))
      .filter((prize) => prize.title && prize.value)
    : []
  const registrationEnabled = payload.registration_enabled ?? payload.registrationEnabled
  const submissionEnabled = payload.submission_enabled ?? payload.submissionEnabled
  const votingEnabled = payload.voting_enabled ?? payload.votingEnabled
  const awards = Array.isArray(payload.awards) ? payload.awards.map(mapApiActivityAward).filter((award): award is ActivityAward => Boolean(award)) : []

  return {
    id,
    slug: cleanText(payload.slug) || id,
    title: cleanText(payload.title),
    shortTitle: cleanText(payload.short_title ?? payload.shortTitle),
    season: cleanText(payload.season),
    theme: cleanText(payload.theme),
    slogan: cleanText(payload.slogan),
    stage,
    stageLabel: cleanText(payload.stage_label ?? payload.stageLabel ?? payload.status_label ?? payload.statusLabel) || activityStageLabels[stage],
    status: stage,
    statusLabel: cleanText(payload.status_label ?? payload.statusLabel ?? payload.stage_label ?? payload.stageLabel) || activityStageLabels[stage],
    registrationEnabled: typeof registrationEnabled === 'boolean' ? registrationEnabled : false,
    submissionEnabled: typeof submissionEnabled === 'boolean' ? submissionEnabled : false,
    votingEnabled: typeof votingEnabled === 'boolean' ? votingEnabled : false,
    participantCount: cleanNumber(payload.participant_count ?? payload.participantCount, 0),
    participantLimit: cleanNumber(payload.participant_limit ?? payload.participantLimit, 0),
    submissionCount: cleanNumber(payload.submission_count ?? payload.submissionCount, 0),
    posterUrl: cleanText(payload.poster_url ?? payload.posterUrl),
    groupQrUrl: cleanText(payload.group_qr_url ?? payload.groupQrUrl) || null,
    qaGroupQrUrl: cleanText(payload.qa_group_qr_url ?? payload.qaGroupQrUrl) || null,
    claimQrUrl: cleanText(payload.claim_qr_url ?? payload.claimQrUrl) || null,
    contentHtml: cleanText(payload.content_html ?? payload.contentHtml),
    prizes,
    sections: Array.isArray(payload.sections) ? payload.sections : [],
    registration,
    mySubmission: mapApiActivitySubmission(payload.my_submission ?? payload.mySubmission),
    awards,
    awardSummary: mapApiActivityAwardSummary(payload.award_summary ?? payload.awardSummary),
    myAward: mapApiActivityAward(payload.my_award ?? payload.myAward),
  }
}

type ApiActivityAwardsResponse = {
  activity_id?: string | number | null
  stage?: ActivityStage | string | null
  title?: string | null
  claim_qr_url?: string | null
  claimQrUrl?: string | null
  award_summary?: ApiActivityAwardSummary | null
  awardSummary?: ApiActivityAwardSummary | null
  my_award?: ApiActivityAward | null
  myAward?: ApiActivityAward | null
  awards?: ApiActivityAward[] | null
}

type FetchAhaActivitySubmissionsParams = {
  sort?: 'LATEST' | 'POPULAR' | 'RANDOM'
  page?: number
  size?: number
}

function backendActivityEnum(value: string) {
  return value.toUpperCase()
}

function backendNumericId(value: string | number) {
  if (typeof value === 'number') return value
  const text = value.trim()
  return /^\d+$/.test(text) ? Number(text) : text
}

function requireActivitySubmission(payload: unknown): ActivitySubmission {
  const submission = mapApiActivitySubmission(payload as ApiActivitySubmission)
  if (!submission) throw new Error('活动投稿响应无效')
  return submission
}

function mergeActivityAwards(detail: ActivityDetail, payload: ApiActivityAwardsResponse): ActivityDetail {
  const awards = Array.isArray(payload.awards)
    ? payload.awards.map(mapApiActivityAward).filter((award): award is ActivityAward => Boolean(award))
    : []
  return {
    ...detail,
    stage: mapActivityStage(payload.stage ?? detail.stage),
    title: cleanText(payload.title) || detail.title,
    claimQrUrl: cleanText(payload.claim_qr_url ?? payload.claimQrUrl) || detail.claimQrUrl,
    awardSummary: mapApiActivityAwardSummary(payload.award_summary ?? payload.awardSummary),
    myAward: mapApiActivityAward(payload.my_award ?? payload.myAward),
    awards,
  }
}

function isActivityNotFoundError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return (
    message.includes('返回 404') ||
    message.includes('ACTIVITY_NOT_FOUND') ||
    message.includes('ACTIVITY_DISABLED') ||
    message.includes('NO_ACTIVITY')
  )
}

export async function fetchAhaActivity(): Promise<ActivityDetail | null> {
  let payload: unknown
  try {
    payload = await apiFetch('/api/activity', { auth: 'optional' })
  } catch (error) {
    if (isActivityNotFoundError(error)) return null
    throw error
  }
  if (!payload || !isRecord(payload)) return null
  const detail = mapApiActivityDetail(payload as ApiActivityDetail)
  if (detail.stage !== 'awarded') return detail
  const awardsPayload = (await apiFetch('/api/activity/awards', { auth: 'optional' })) as ApiActivityAwardsResponse
  return mergeActivityAwards(detail, awardsPayload)
}

export async function fetchAhaActivitySubmissionsPage(params: FetchAhaActivitySubmissionsParams = {}): Promise<PageResponse<ActivitySubmission>> {
  const page = params.page ?? 0
  const size = pageSize(params.size, 24)
  const query = buildQuery({ sort: params.sort ?? 'LATEST', page, size })
  const payload = await apiFetch(`/api/activity/submissions?${query}`, { auth: 'optional' })
  const normalized = normalizePageResponse<ApiActivitySubmission>(payload, page, size)
  return {
    ...normalized,
    items: normalized.items.map(mapApiActivitySubmission).filter((submission): submission is ActivitySubmission => Boolean(submission)),
  }
}

export async function fetchAhaActivitySubmissions(params: FetchAhaActivitySubmissionsParams = {}): Promise<ActivitySubmission[]> {
  const page = await fetchAhaActivitySubmissionsPage(params)
  return page.items
}

export async function submitAhaActivitySubmission(input: SubmitActivitySubmissionInput): Promise<ActivitySubmission> {
  const title = input.title.trim()
  const excerpt = input.excerpt.trim()
  if (!title) throw new Error('请填写作品名称')
  if (!excerpt) throw new Error('请填写作品简介')
  return requireActivitySubmission(await apiFetch('/api/activity/submissions', {
    method: 'POST',
    body: JSON.stringify({
      post_id: backendNumericId(input.postId),
      source_type: backendActivityEnum(input.sourceType),
      title,
      excerpt,
    }),
  }))
}

export async function likeAhaActivitySubmission(submissionId: string): Promise<ActivitySubmission> {
  return requireActivitySubmission(await apiFetch(`/api/activity/submissions/${encodeURIComponent(submissionId)}/vote`, {
    method: 'POST',
  }))
}

export async function unlikeAhaActivitySubmission(submissionId: string): Promise<ActivitySubmission> {
  return requireActivitySubmission(await apiFetch(`/api/activity/submissions/${encodeURIComponent(submissionId)}/vote`, {
    method: 'DELETE',
  }))
}

export async function submitAhaRegistration(input: SubmitActivityRegistrationInput): Promise<ActivityRegistration> {
  const nickname = input.nickname.trim()
  const wechat = input.wechat.trim()
  if (!nickname) throw new Error('请填写昵称')
  if (!wechat) throw new Error('请填写微信号')
  if (!['solo', 'team', 'match'].includes(input.participationMode)) throw new Error('请选择参赛方式')
  const registration = mapApiActivityRegistration(await apiFetch('/api/activity/registration', {
    method: 'POST',
    body: JSON.stringify({
      nickname,
      wechat,
      participation_mode: backendActivityEnum(input.participationMode),
      project_idea: input.projectIdea?.trim() || undefined,
    }),
  }) as ApiActivityRegistration)
  if (!registration) throw new Error('活动报名响应无效')
  return registration
}

function apiUrl(path: string, forceRelative = false) {
  return !forceRelative && API_BASE_URL && path.startsWith('/api/') ? `${API_BASE_URL}${path}` : path
}

export function normalizeBackendDocumentUrl(value: string | null | undefined) {
  const raw = value?.trim()
  if (!raw) return null
  try {
    const parsed = new URL(raw, typeof window === 'undefined' ? 'http://localhost' : window.location.origin)
    if (parsed.pathname.startsWith('/api/')) return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    // Keep non-URL strings as-is below.
  }
  return raw
}

function devProxyFallbackUrls(path: string, primaryUrl: string) {
  if (!import.meta.env.DEV || typeof window === 'undefined' || !path.startsWith('/api/')) return []
  const protocol = window.location.protocol === 'https:' ? 'http:' : window.location.protocol
  const ports = Array.from(new Set([window.location.port || '5175', '5175']))
  const candidates = ports.flatMap((port) => [
    `${protocol}//127.0.0.1:${port}${path}`,
    `${protocol}//localhost:${port}${path}`,
  ])
  const currentOrigin = window.location.origin
  return candidates.filter((url, index) => (
    candidates.indexOf(url) === index &&
    url !== primaryUrl &&
    url !== `${currentOrigin}${path}`
  ))
}

function backendCampusId(campusId: CampusId | string) {
  return campusId
}

function normalizeApiErrorDetail(path: string, detail: string) {
  const trimmed = detail.trim()
  const looksLikeHtmlError = /^<!doctype html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)
  if (looksLikeHtmlError) {
    if (/502|Bad Gateway/i.test(trimmed)) return '服务暂时不可用，网关没有连上后端服务，请稍后重试'
    return '服务返回了网页错误页，请稍后重试'
  }
  if (!path.startsWith('/api/auth/')) return detail
  if (detail === 'CAPTCHA_REQUIRED') {
    return '请先完成安全验证'
  }
  if (detail === 'CAPTCHA_FAILED') {
    return '安全校验没有通过，请重新完成验证'
  }
  if (detail === 'Invalid CORS request') {
    return '本地预览请求来源被远程后端拒绝，请重启前端服务后再试'
  }
  if (detail === 'Forbidden') {
    return '请求被远程后端拒绝，请刷新页面后重试'
  }
  return detail
  return detail.replace(/email/g, 'phone')

}

function mapUserProfile(user: ApiUserProfile): UserMe {
  const account = user.phone ?? user.email ?? ''
  const displayName = user.nickname ?? user.display_name ?? user.displayName ?? account
  const creatorStatus = user.creator_status ?? user.creatorStatus ?? null
  const roles = Array.isArray(user.roles) ? user.roles.map((role) => role.trim().toUpperCase()) : []
  const role = user.role?.trim().toUpperCase() ?? ''
  const isCreator = Boolean(
    user.is_creator
    || user.isCreator
    || user.ai_treasure_engineer
    || user.aiTreasureEngineer
    || user.creator
    || creatorStatus?.trim().toUpperCase() === 'ACTIVE'
    || roles.includes('CREATOR')
    || role === 'CREATOR',
  )
  return {
    id: String(user.id),
    email: account,
    phone: user.phone ?? user.email,
    display_name: displayName,
    avatar_url: user.avatar_url ?? user.avatarUrl ?? null,
    lychee_count: user.lychee_count ?? user.lycheeCount ?? 0,
    created_at: user.created_at ?? user.createdAt ?? null,
    is_admin: user.is_admin ?? user.isAdmin ?? false,
    is_creator: isCreator,
    ai_treasure_engineer: Boolean(user.ai_treasure_engineer || user.aiTreasureEngineer || isCreator),
    creator_status: creatorStatus,
    membership: user.membership ?? null,
  }
}

async function finishAuthResponse(response: AuthSessionResponse | ApiUserProfile): Promise<UserMe> {
  if (isAuthSessionResponse(response)) {
    const accessToken = response.accessToken ?? response.access_token ?? ''
    if (!accessToken) throw new Error('登录成功，但未返回登录凭证')
    setToken(accessToken)
    setRefreshToken(response.refreshToken ?? response.refresh_token)
    appendLoginDebugEvent('auth-tokens-saved', {
      hasAccessToken: Boolean(accessToken),
      hasRefreshToken: Boolean(response.refreshToken ?? response.refresh_token),
    })
    if (response.user) {
      const mapped = mapUserProfile(response.user)
      writeCache(cacheKey(USER_ME_CACHE_NAME), mapped)
      appendLoginDebugEvent('auth-user-from-login-response', mapped)
      return mapped
    }
    appendLoginDebugEvent('auth-fetch-me-after-login', {})
    const user = await fetchMe()
    if (user) return user
    throw new Error('登录成功，但未能读取用户信息')
  }
  const mapped = mapUserProfile(response)
  writeCache(cacheKey(USER_ME_CACHE_NAME), mapped)
  return mapped
}

let refreshAccessTokenPromise: Promise<string | null> | null = null

async function performRefreshAccessToken(refreshToken: string) {
  appendLoginDebugEvent('refresh-start', {
    url: apiUrl('/api/auth/refresh'),
    hasRefreshToken: Boolean(refreshToken),
  })
  const res = await fetch(apiUrl('/api/auth/refresh'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken, refresh_token: refreshToken }),
  })
  appendLoginDebugEvent('refresh-response', {
    url: res.url || apiUrl('/api/auth/refresh'),
    status: res.status,
  })
  if (!res.ok) {
    appendLoginDebugEvent('refresh-clear-token', { status: res.status })
    if (getRefreshToken() === refreshToken) {
      setToken(null)
      setRefreshToken(null)
    } else {
      appendLoginDebugEvent('refresh-skip-clear-newer-token', { status: res.status })
    }
    return null
  }
  const session = (await res.json()) as AuthSessionResponse
  const accessToken = session.accessToken ?? session.access_token ?? ''
  if (!accessToken) {
    appendLoginDebugEvent('refresh-missing-token', session)
    if (getRefreshToken() === refreshToken) {
      setToken(null)
      setRefreshToken(null)
    } else {
      appendLoginDebugEvent('refresh-skip-clear-newer-token', { reason: 'missing-token' })
    }
    return null
  }
  setToken(accessToken)
  setRefreshToken(session.refreshToken ?? session.refresh_token ?? refreshToken)
  appendLoginDebugEvent('refresh-token-saved', {
    hasAccessToken: Boolean(accessToken),
    hasRefreshToken: Boolean(session.refreshToken ?? session.refresh_token ?? refreshToken),
  })
  return accessToken
}

async function refreshAccessToken() {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return null
  if (refreshAccessTokenPromise) {
    appendLoginDebugEvent('refresh-join', { hasRefreshToken: true })
    return refreshAccessTokenPromise
  }
  refreshAccessTokenPromise = performRefreshAccessToken(refreshToken)
    .finally(() => {
      refreshAccessTokenPromise = null
    })
  return refreshAccessTokenPromise
}

function isAuthErrorResponse(status: number, detail: string) {
  return status === 401 || status === 403 || detail.includes('UNAUTHORIZED')
}

function isAuthExpiredResponse(status: number, detail: string) {
  return status === 401 || detail.includes('UNAUTHORIZED')
}

function isAiWorkspacePreviewRequest(path: string) {
  return /\/api\/ai-workspaces\/[^/?#]+\/preview(?:[/?#]|$)/.test(path)
}

function isAuthApiError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return message.includes('返回 401') || message.includes('返回 403') || message.includes('UNAUTHORIZED')
}

export async function apiRawFetch(path: string, init: ApiRequestInit = {}, retry = true): Promise<Response> {
  const { timeoutMs, auth = true, suppressAuthClear = false, ...requestInit } = init
  const headers = new Headers(requestInit.headers)
  const token = auth === false ? null : getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (!headers.has('Content-Type') && requestInit.body && typeof requestInit.body === 'string') {
    headers.set('Content-Type', 'application/json')
  }
  const timeoutController = typeof timeoutMs === 'number' && timeoutMs > 0 ? new AbortController() : null
  const externalSignal = requestInit.signal
  let timeoutId: ReturnType<typeof setTimeout> | null = null
  let clearExternalAbort: (() => void) | null = null
  if (timeoutController) {
    timeoutId = setTimeout(() => timeoutController.abort(), timeoutMs)
    if (externalSignal) {
      if (externalSignal.aborted) {
        timeoutController.abort()
      } else {
        const abortFromExternal = () => timeoutController.abort()
        externalSignal.addEventListener('abort', abortFromExternal, { once: true })
        clearExternalAbort = () => externalSignal.removeEventListener('abort', abortFromExternal)
      }
    }
  }
  const fetchInit: RequestInit = {
    ...requestInit,
    headers,
    signal: timeoutController?.signal ?? requestInit.signal,
  }
  let res: Response | null = null
  const primaryUrl = apiUrl(path)
  if (shouldTraceAuthRequest(path)) {
    appendLoginDebugEvent('auth-fetch-start', {
      path,
      url: primaryUrl,
      auth,
      suppressAuthClear,
      apiBaseUrl: API_BASE_URL || '<relative>',
      hasAccessToken: Boolean(token),
      hasRefreshToken: Boolean(getRefreshToken()),
      hasAuthorizationHeader: headers.has('Authorization'),
      tokenPayload: jwtDebugPayload(token),
    })
  }
  try {
    res = await fetch(primaryUrl, fetchInit)
  } catch (error) {
    const failures = [`${primaryUrl}: ${error instanceof Error ? error.message : String(error)}`]
    const fallbackUrls = API_BASE_URL && path.startsWith('/api/')
      ? []
      : devProxyFallbackUrls(path, primaryUrl)
        .filter((url, index, urls) => urls.indexOf(url) === index && url !== primaryUrl)
    for (const fallbackUrl of fallbackUrls) {
      try {
        res = await fetch(fallbackUrl, fetchInit)
        break
      } catch (fallbackError) {
        failures.push(`${fallbackUrl}: ${fallbackError instanceof Error ? fallbackError.message : String(fallbackError)}`)
      }
    }
    if (!res) throw new Error(`无法连接后端：${failures.join('；')}`)
  }
  if (!res) throw new Error(`无法连接后端：${primaryUrl}`)
  if (timeoutId) clearTimeout(timeoutId)
  clearExternalAbort?.()
  if (shouldTraceAuthRequest(path)) {
    const debugBody = await readAuthDebugResponseBody(res)
    appendLoginDebugEvent('auth-fetch-response', {
      path,
      url: res.url || primaryUrl,
      status: res.status,
      auth,
      suppressAuthClear,
      hasAccessToken: Boolean(token),
      hasRefreshToken: Boolean(getRefreshToken()),
      hasAuthorizationHeader: headers.has('Authorization'),
      tokenPayload: jwtDebugPayload(token),
      responseBody: debugBody,
    })
  }
  if (res.status === 401 && retry && token && getRefreshToken() && !path.startsWith('/api/auth/')) {
    const nextToken = await refreshAccessToken()
    if (nextToken) return apiRawFetch(path, init, false)
  }
  if (res.status === 401 && retry && auth === 'optional' && token) {
    return apiRawFetch(path, { ...init, auth: false }, false)
  }
  if (!res.ok) {
    let detail = res.statusText
    if (res.status === 413) {
      detail = '上传内容超过服务器入口限制，请确认 nginx 的 client_max_body_size 已同步调整到 20M'
    } else {
      try {
        const contentType = res.headers.get('content-type') ?? ''
        if (contentType.includes('application/json')) {
          const payload = (await res.json()) as { code?: unknown; detail?: unknown; message?: unknown }
          const code = typeof payload.code === 'string' ? payload.code : ''
          const message = typeof payload.message === 'string' ? payload.message : ''
          if (code && message) detail = `${code}: ${message}`
          else if (typeof payload.detail === 'string') detail = payload.detail
          else if (message) detail = message
          else if (code) detail = code
          else if (payload.detail) detail = JSON.stringify(payload.detail)
        } else {
          const text = (await res.text()).trim()
          if (text) detail = text
        }
      } catch {
        /* keep status text */
      }
    }
    const endpoint = typeof res.url === 'string' && res.url ? res.url : primaryUrl
    const normalizedDetail = normalizeApiErrorDetail(path, detail || `HTTP ${res.status}`)
    if (retry && auth === 'optional' && token && isAuthErrorResponse(res.status, normalizedDetail)) {
      return apiRawFetch(path, { ...init, auth: false }, false)
    }
    if (!suppressAuthClear && auth !== false && token && !isAiWorkspacePreviewRequest(path) && isAuthExpiredResponse(res.status, normalizedDetail)) {
      clearAuthSession({ notify: true })
    }
    throw new Error(`${endpoint} 返回 ${res.status}: ${normalizedDetail}`)
  }
  return res
}

export async function apiFetch(path: string, init: ApiRequestInit = {}, retry = true): Promise<unknown> {
  const res = await apiRawFetch(path, init, retry)
  if (res.status === 204) return null
  const contentType = res.headers.get('content-type') ?? ''
  return contentType.includes('application/json') ? res.json() : res.text()
}

async function fetchJson<T>(path: string, init?: ApiRequestInit): Promise<T> {
  return (await apiFetch(path, init)) as T
}

function buildQuery(params: Record<string, string | number | boolean | null | undefined>) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
  })
  return query.toString()
}

function pageSize(size: number | undefined, fallback = 20) {
  return Math.max(1, Math.min(size ?? fallback, MAX_PAGE_SIZE))
}

const API_CACHE_PREFIX = 'aha_api_cache_v1:'
const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const API_CACHE_RETENTION_MS = 7 * DAY
const API_CACHE_MAX_ENTRIES = 120
const API_CACHE_MAX_CHARS = 3_000_000
let maintainedApiCacheScope = ''

type CacheEnvelope<T> = {
  savedAt: number
  value: T
}

function canUseStorage() {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
  } catch {
    return false
  }
}

function hashCacheScope(value: string) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

function jwtSubject(token: string) {
  const subject = jwtDebugPayload(token)?.sub
  if (typeof subject === 'string' && subject.trim()) return subject.trim()
  if (typeof subject === 'number' && Number.isFinite(subject)) return String(subject)
  return ''
}

function cacheScope() {
  const token = getToken()
  if (!token) return 'guest'
  const subject = jwtSubject(token)
  return subject ? `user-${encodeURIComponent(subject)}` : `user-token-${hashCacheScope(token)}`
}

function apiCacheKeys() {
  if (!canUseStorage()) return []
  return Array.from({ length: window.localStorage.length }, (_, index) => window.localStorage.key(index))
    .filter((key): key is string => Boolean(key?.startsWith(API_CACHE_PREFIX)))
}

function clearApiCache() {
  if (!canUseStorage()) return
  try {
    apiCacheKeys().forEach((key) => window.localStorage.removeItem(key))
    maintainedApiCacheScope = ''
  } catch {
    // API response caching is best-effort.
  }
}

function maintainApiCache(scope: string, force = false) {
  if (!canUseStorage() || (!force && maintainedApiCacheScope === scope)) return
  try {
    const now = Date.now()
    const scopeMarker = `:${scope}:`
    const entries: Array<{ key: string; savedAt: number; size: number }> = []
    apiCacheKeys().forEach((key) => {
      const raw = window.localStorage.getItem(key)
      if (!raw || !key.includes(scopeMarker)) {
        window.localStorage.removeItem(key)
        return
      }
      try {
        const parsed = JSON.parse(raw) as Partial<CacheEnvelope<unknown>>
        const savedAt = typeof parsed.savedAt === 'number' ? parsed.savedAt : 0
        if (!savedAt || now - savedAt > API_CACHE_RETENTION_MS) {
          window.localStorage.removeItem(key)
          return
        }
        entries.push({ key, savedAt, size: key.length + raw.length })
      } catch {
        window.localStorage.removeItem(key)
      }
    })
    let keptEntries = 0
    let keptChars = 0
    entries
      .sort((left, right) => right.savedAt - left.savedAt)
      .forEach((entry) => {
        if (keptEntries >= API_CACHE_MAX_ENTRIES || keptChars + entry.size > API_CACHE_MAX_CHARS) {
          window.localStorage.removeItem(entry.key)
          return
        }
        keptEntries += 1
        keptChars += entry.size
      })
    maintainedApiCacheScope = scope
  } catch {
    // A failed cleanup must not affect network requests.
  }
}

maintainApiCache(cacheScope())

function cacheKey(name: string, params: Record<string, unknown> = {}) {
  const scope = cacheScope()
  maintainApiCache(scope)
  return `${API_CACHE_PREFIX}${name}:${scope}:${JSON.stringify(params)}`
}

function readCacheEnvelope<T>(key: string): CacheEnvelope<T> | null {
  if (!canUseStorage()) return null
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CacheEnvelope<T>
    if (!parsed || typeof parsed.savedAt !== 'number') return null
    return parsed
  } catch {
    return null
  }
}

function readCache<T>(key: string, maxAgeMs: number): T | null {
  const cached = readCacheEnvelope<T>(key)
  if (!cached || Date.now() - cached.savedAt > maxAgeMs) return null
  return cached.value
}

function writeCache<T>(key: string, value: T) {
  if (!canUseStorage()) return
  try {
    window.localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), value } satisfies CacheEnvelope<T>))
  } catch {
    // Storage can be full or disabled; network behavior should keep working.
  }
}

function removeCacheByMatch(matches: string[]) {
  if (!canUseStorage()) return
  try {
    apiCacheKeys().forEach((key) => {
      if (matches.some((match) => key.includes(match))) window.localStorage.removeItem(key)
    })
  } catch {
    // Cache invalidation is best-effort.
  }
}

async function cachedRequest<T>(key: string, maxAgeMs: number, loader: () => Promise<T>): Promise<T> {
  const fresh = readCache<T>(key, maxAgeMs)
  if (fresh !== null) return fresh
  const stale = readCacheEnvelope<T>(key)
  try {
    const value = await loader()
    writeCache(key, value)
    return value
  } catch (error) {
    if (stale) return stale.value
    throw error
  }
}

async function localFirstRequest<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const cached = readCacheEnvelope<T>(key)
  const refresh = loader().then((value) => {
    writeCache(key, value)
    return value
  })
  if (cached) {
    refresh.catch(() => undefined)
    return cached.value
  }
  return refresh
}

function invalidatePostCaches(postId?: string) {
  if (canUseStorage()) {
    try {
      window.localStorage.removeItem('aha:html-template-items:v1')
    } catch {
      // best-effort
    }
  }
  removeCacheByMatch([
    'posts:',
    'post-detail:',
    'post-comments:',
    'place-posts:',
    'my-posts:',
    'my-liked-posts:',
    'map-places:',
    'place-detail:',
  ])
  if (postId) {
    removeCacheByMatch([`"${postId}"`])
  }
}

function invalidateUserCaches() {
  removeCacheByMatch([`${USER_ME_CACHE_NAME}:`, 'my-posts:', 'my-liked-posts:', 'liked-post-ids:', 'html-draft-sessions:', 'html-draft-session:', 'html-draft-revisions:'])
}

function likedPostIdsCacheKey() {
  return cacheKey('liked-post-ids')
}

function readLikedPostIdsCache() {
  return new Set(readCache<string[]>(likedPostIdsCacheKey(), 30 * MINUTE) ?? [])
}

function writeLikedPostIdsCache(ids: Set<string>) {
  writeCache(likedPostIdsCacheKey(), Array.from(ids))
}

function normalizePageResponse<T>(payload: unknown, page: number, size: number): PageResponse<T> {
  if (Array.isArray(payload)) {
    return {
      items: payload as T[],
      page,
      size,
      total_elements: payload.length,
      total_pages: payload.length > 0 ? 1 : 0,
      has_next: false,
    }
  }
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>
    const items = Array.isArray(record.items) ? record.items as T[] : []
    return {
      items,
      page: typeof record.page === 'number' ? record.page : page,
      size: typeof record.size === 'number' ? record.size : size,
      total_elements: typeof record.total_elements === 'number'
        ? record.total_elements
        : typeof record.totalElements === 'number'
          ? record.totalElements
          : items.length,
      total_pages: typeof record.total_pages === 'number'
        ? record.total_pages
        : typeof record.totalPages === 'number'
          ? record.totalPages
          : (items.length > 0 ? 1 : 0),
      has_next: typeof record.has_next === 'boolean'
        ? record.has_next
        : Boolean(record.hasNext),
    }
  }
  return { items: [], page, size, total_elements: 0, total_pages: 0, has_next: false }
}

function titleFromText(text: string, defaultTitle: string) {
  const firstLine = text.trim().split(/\r?\n/).find(Boolean) ?? defaultTitle
  return firstLine.length > 26 ? `${firstLine.slice(0, 26)}...` : firstLine
}

function normalizePostTitle(title: string | null | undefined) {
  return title?.trim().slice(0, POST_TITLE_MAX_LENGTH) || ''
}

function relativeDate(input: string) {
  const date = new Date(input)
  if (Number.isNaN(date.getTime())) return '刚刚'
  const diff = Date.now() - date.getTime()
  const day = 24 * 60 * 60 * 1000
  if (diff < day) return '今天'
  if (diff < day * 2) return '昨天'
  if (diff < day * 14) return `${Math.floor(diff / day)}天前`
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`
}

function getPostAuthor(post: ApiPost) {
  if (typeof post.author === 'string') return post.author
  return post.author?.nickname || '同学'
}

function getPostAuthorAvatar(post: ApiPost) {
  return typeof post.author === 'string' ? null : post.author?.avatar_url ?? null
}

function getPostImages(post: ApiPost) {
  const assetImages = post.assets?.filter((asset) => {
    const mime = asset.mime_type?.toLowerCase() ?? ''
    return mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(asset.url)
  }).map((asset) => asset.url) ?? []
  const fullImages = Array.from(new Set([
    post.cover_image_url,
    post.image_url,
    ...(post.image_urls ?? []),
    ...(post.images ?? []),
    ...assetImages,
  ].filter((url): url is string => Boolean(url))))
  return fullImages
}

function mapComment(comment: ApiComment): ApiComment {
  return {
    ...comment,
    id: String(comment.id),
    author: comment.author || comment.user_nickname || '同学',
    body: comment.body || comment.content || '',
    replies: (comment.replies ?? []).map(mapComment),
  }
}

function inferHtmlDraftLanguage(path: string, fallback = 'html') {
  const cleanPath = path.toLowerCase().split('?')[0]
  if (cleanPath.endsWith('.css')) return 'css'
  if (cleanPath.endsWith('.js') || cleanPath.endsWith('.mjs')) return 'javascript'
  if (cleanPath.endsWith('.json')) return 'json'
  if (cleanPath.endsWith('.svg')) return 'svg'
  if (cleanPath.endsWith('.html') || cleanPath.endsWith('.htm')) return 'html'
  return fallback
}

function mapHtmlDraftFile(raw: ApiHtmlDraftFile): HtmlDraftFile | null {
  const path = raw.path?.trim()
  if (!path) return null
  const language = raw.language?.trim() || inferHtmlDraftLanguage(path)
  return {
    path,
    language,
    content: raw.content ?? '',
  }
}

function normalizeHtmlDraftFiles(rawFiles: ApiHtmlDraftFile[] | undefined, fallbackHtml = ''): HtmlDraftFile[] {
  const files = (rawFiles ?? [])
    .map(mapHtmlDraftFile)
    .filter((file): file is HtmlDraftFile => Boolean(file))
  if (!files.length && fallbackHtml.trim()) {
    files.push({ path: 'index.html', language: 'html', content: fallbackHtml })
  }
  return files.sort((left, right) => {
    if (left.path === 'index.html') return -1
    if (right.path === 'index.html') return 1
    return left.path.localeCompare(right.path)
  })
}

function firstHtmlDraftHtml(files: HtmlDraftFile[]) {
  return files.find((file) => file.path.toLowerCase() === 'index.html')?.content ??
    files.find((file) => file.language === 'html' || /\.html?$/i.test(file.path))?.content ??
    ''
}

function normalizeStringList(values: string[] | null | undefined) {
  return (values ?? []).filter((value): value is string => typeof value === 'string' && Boolean(value.trim()))
}

function mapHtmlDraftResponse(payload: ApiHtmlDraftResponse): HtmlDraftResponse {
  const files = normalizeHtmlDraftFiles(payload.files, payload.html ?? '')
  return {
    sessionId: payload.session_id,
    targetPostId: payload.target_post_id ?? null,
    revisionNo: payload.revision_no ?? null,
    title: payload.title?.trim() || '',
    files,
    html: payload.html ?? firstHtmlDraftHtml(files),
    previewDocumentUrl: normalizeBackendDocumentUrl(payload.preview_document_url),
    externalScripts: normalizeStringList(payload.external_scripts),
    externalStylesheets: normalizeStringList(payload.external_stylesheets),
    externalAssets: normalizeStringList(payload.external_assets),
    plainBody: payload.plain_body ?? '',
    warnings: payload.warnings ?? [],
    remainingLycheeCount: payload.remaining_lychee_count ?? null,
    responseType: payload.response_type ?? '',
    message: payload.message ?? '',
    changeSummary: payload.change_summary ?? '',
    changedPaths: payload.changed_paths ?? [],
    toolQuestion: normalizeHtmlToolQuestion(payload),
  }
}

function mapHtmlDraftClarifyingQuestionOption(
  raw: ApiHtmlDraftClarifyingQuestionOption,
  index: number,
): HtmlDraftClarifyingQuestionOption | null {
  const label = raw.label?.trim()
  if (!label) return null
  return {
    id: raw.id?.trim() || String(index + 1),
    label,
    description: raw.description?.trim() || '',
  }
}

function mapHtmlDraftClarifyingQuestion(
  raw: ApiHtmlDraftClarifyingQuestion,
  index: number,
): HtmlDraftClarifyingQuestion | null {
  const question = raw.question?.trim()
  if (!question) return null
  return {
    id: raw.id?.trim() || `question-${index + 1}`,
    question,
    whyItMatters: raw.why_it_matters?.trim() || '',
    options: (raw.options ?? [])
      .map(mapHtmlDraftClarifyingQuestionOption)
      .filter((option): option is HtmlDraftClarifyingQuestionOption => Boolean(option)),
    allowCustom: raw.allow_custom !== false,
  }
}

function mapHtmlDraftJobResponse(payload: ApiHtmlDraftJobResponse): HtmlDraftJobResponse {
  return {
    ...mapHtmlDraftResponse(payload),
    jobId: payload.job_id ?? '',
    status: payload.status ?? '',
    stage: payload.stage ?? '',
    progress: typeof payload.progress === 'number' ? payload.progress : null,
    clarifyRound: payload.clarify_round ?? null,
    maxClarifyRounds: payload.max_clarify_rounds ?? null,
    clarifyingQuestions: (payload.clarifying_questions ?? [])
      .map(mapHtmlDraftClarifyingQuestion)
      .filter((question): question is HtmlDraftClarifyingQuestion => Boolean(question)),
    recommendedDefaults: payload.recommended_defaults ?? {},
    finalBrief: payload.final_brief ?? null,
    errorCode: payload.error_code ?? null,
    errorMessage: payload.error_message ?? null,
  }
}

function mapHtmlDraftPublishResponse(payload: ApiHtmlDraftPublishResponse): HtmlDraftPublishResponse {
  return {
    postId: payload.post_id ?? null,
    postPublicId: payload.post_public_id ?? payload.postPublicId ?? payload.post?.public_id ?? payload.post?.publicId ?? null,
    updateSubmissionId: payload.update_submission_id ?? null,
    postStatus: payload.post_status ?? '',
    updateStatus: payload.update_status ?? null,
    createdNewPost: Boolean(payload.created_new_post),
    appliedImmediately: Boolean(payload.applied_immediately),
    message: payload.message?.trim() || '',
    post: payload.post ?? null,
    activitySubmission: mapApiActivitySubmission(payload.activity_submission ?? payload.activitySubmission),
  }
}

function mapHtmlDraftRevisionSummary(raw: ApiHtmlDraftRevisionSummary): HtmlDraftRevisionSummary {
  return {
    revisionNo: raw.revision_no ?? 0,
    changeSummary: raw.change_summary?.trim() || '',
    changedPaths: raw.changed_paths ?? [],
    restoredFromRevisionNo: raw.restored_from_revision_no ?? null,
    plainBody: raw.plain_body?.trim() || '',
    previewDocumentUrl: normalizeBackendDocumentUrl(raw.preview_document_url),
    externalScripts: normalizeStringList(raw.external_scripts),
    externalStylesheets: normalizeStringList(raw.external_stylesheets),
    externalAssets: normalizeStringList(raw.external_assets),
    current: Boolean(raw.current),
    createdAt: raw.created_at ?? '',
    files: raw.files ? normalizeHtmlDraftFiles(raw.files) : undefined,
  }
}

function mapHtmlDraftRevisionDetail(raw: ApiHtmlDraftRevisionSummary & { session_id?: string | null }): HtmlDraftRevisionDetail {
  return {
    ...mapHtmlDraftRevisionSummary(raw),
    sessionId: raw.session_id ?? '',
    files: normalizeHtmlDraftFiles(raw.files),
  }
}

function mapHtmlDraftSessionMessage(raw: ApiHtmlDraftSessionMessage): HtmlDraftSessionMessage {
  return {
    id: raw.id,
    role: raw.role,
    action: raw.action ?? null,
    content: raw.content ?? null,
    htmlSnapshot: raw.html_snapshot ?? null,
    plainBodySnapshot: raw.plain_body_snapshot ?? null,
    createdAt: raw.created_at,
  }
}

function mapHtmlDraftSessionSummary(raw: ApiHtmlDraftSessionSummary): HtmlDraftSessionSummary {
  const updatedAt = raw.updated_at ?? raw.created_at ?? ''
  return {
    sessionId: raw.session_id,
    targetPostId: raw.target_post_id ?? null,
    title: raw.title?.trim() || '未命名草稿',
    lastMessage: raw.last_message?.trim() || '',
    campusId: raw.campus_id ?? '',
    placeId: raw.place_id ?? null,
    currentRevisionNo: raw.current_revision_no ?? null,
    plainBody: raw.plain_body?.trim() || '',
    createdAt: raw.created_at ?? updatedAt,
    updatedAt,
  }
}

function mapHtmlDraftSessionDetail(raw: ApiHtmlDraftSessionDetail): HtmlDraftSessionDetail {
  const files = normalizeHtmlDraftFiles(raw.files, raw.current_html ?? '')
  return {
    ...mapHtmlDraftSessionSummary(raw),
    files,
    currentHtml: raw.current_html ?? firstHtmlDraftHtml(files),
    previewDocumentUrl: normalizeBackendDocumentUrl(raw.preview_document_url),
    externalScripts: normalizeStringList(raw.external_scripts),
    externalStylesheets: normalizeStringList(raw.external_stylesheets),
    externalAssets: normalizeStringList(raw.external_assets),
    messages: (raw.messages ?? []).map(mapHtmlDraftSessionMessage),
    revisions: (raw.revisions ?? []).map(mapHtmlDraftRevisionSummary),
  }
}

function mapHtmlTemplateResponse(raw: ApiHtmlTemplateResponse): HtmlTemplateResponse {
  return {
    id: String(raw.id),
    campusId: raw.campus_id ?? '',
    placeId: raw.place_id ?? null,
    placeName: raw.place_name ?? null,
    title: raw.title?.trim() || `模板 ${raw.id}`,
    description: raw.description?.trim() || '',
    coverImageUrl: raw.cover_image_url ? normalizeBackendDocumentUrl(raw.cover_image_url) : null,
    html: raw.html ?? '',
    plainBody: raw.plain_body?.trim() || '',
    featured: Boolean(raw.featured),
    sortOrder: raw.sort_order ?? 0,
    author: raw.author ? {
      id: String(raw.author.id ?? ''),
      nickname: raw.author.nickname ?? null,
      avatarUrl: raw.author.avatar_url ?? null,
    } : null,
    templatedAt: raw.templated_at ?? null,
    createdAt: raw.created_at ?? '',
    updatedAt: raw.updated_at ?? raw.created_at ?? '',
  }
}

async function fetchMeFromApi() {
  const options: ApiRequestInit = { suppressAuthClear: true }
  try {
    return mapUserProfile((await apiFetch('/api/users/me', options)) as ApiUserProfile)
  } catch (primaryError) {
    try {
      return mapUserProfile((await apiFetch('/api/auth/me', options)) as ApiUserProfile)
    } catch (fallbackError) {
      const primaryMessage = primaryError instanceof Error ? primaryError.message : String(primaryError)
      const fallbackMessage = fallbackError instanceof Error ? fallbackError.message : String(fallbackError)
      if (getToken() && (isAuthApiError(primaryError) || isAuthApiError(fallbackError))) {
        clearAuthSession({ notify: true })
      }
      throw new Error(`${primaryMessage}; ${fallbackMessage}`)
    }
  }
}

export async function fetchMe(options: { force?: boolean } = {}): Promise<UserMe | null> {
  if (!getToken()) return null
  const key = cacheKey(USER_ME_CACHE_NAME)
  if (options.force) {
    const user = await fetchMeFromApi()
    writeCache(key, user)
    return user
  }
  return cachedRequest(key, 30 * MINUTE, fetchMeFromApi)
}

export async function fetchPaymentPlans(): Promise<PaymentPlansResponse> {
  return fetchJson<PaymentPlansResponse>('/api/pay/plans', { cache: 'no-store' })
}

export async function fetchLycheeProducts(): Promise<LycheeProductsResponse> {
  return fetchJson<LycheeProductsResponse>('/api/pay/lychee-products', { cache: 'no-store' })
}

export async function createMembershipPaymentOrder(planId: string, payChannel: PayChannel): Promise<PaymentOrder> {
  return fetchJson<PaymentOrder>('/api/pay/orders', {
    method: 'POST',
    cache: 'no-store',
    body: JSON.stringify({
      plan_id: planId,
      pay_channel: payChannel,
    }),
  })
}

export async function createLycheePaymentOrder(lycheeAmount: number, payChannel: PayChannel): Promise<PaymentOrder> {
  return fetchJson<PaymentOrder>('/api/pay/lychee-orders', {
    method: 'POST',
    cache: 'no-store',
    body: JSON.stringify({
      lychee_amount: lycheeAmount,
      pay_channel: payChannel,
    }),
  })
}

export async function fetchPaymentOrder(orderId: string): Promise<PaymentOrder> {
  return fetchJson<PaymentOrder>(`/api/pay/orders/${encodeURIComponent(orderId)}`, { cache: 'no-store' })
}

export async function closePaymentOrder(orderId: string): Promise<PaymentOrder> {
  return fetchJson<PaymentOrder>(`/api/pay/orders/${encodeURIComponent(orderId)}/close`, {
    method: 'POST',
    cache: 'no-store',
  })
}

export async function fetchUnreadNotificationCount(): Promise<number> {
  if (!getToken()) return 0
  const payload = await fetchJson<{ count?: number; unread_count?: number }>('/api/notifications/unread-count', { auth: 'optional' })
  return Math.max(0, Number(payload.count ?? payload.unread_count ?? 0))
}

export async function fetchNotifications(params: NotificationListParams = {}): Promise<PageResponse<ApiNotification>> {
  const query = buildQuery({
    page: params.page ?? 0,
    size: pageSize(params.size, 20),
    unread_only: params.unreadOnly ?? false,
  })
  return fetchJson<PageResponse<ApiNotification>>(`/api/notifications?${query}`)
}

export async function markNotificationRead(notificationId: string | number) {
  await apiFetch(`/api/notifications/${notificationId}/read`, { method: 'POST' })
}

export async function markAllNotificationsRead() {
  await apiFetch('/api/notifications/read-all', { method: 'POST' })
}

export async function fetchCaptchaConfig(): Promise<CaptchaConfig> {
  return fetchJson<CaptchaConfig>('/api/auth/captcha/config', { auth: false, cache: 'no-store' })
}

function buildUpdateMeData(input: UpdateMeInput) {
  const data = new FormData()
  if (input.nickname !== undefined) data.append('nickname', input.nickname)
  if (input.avatar) data.append('avatar', input.avatar)
  return data
}

async function submitUpdateMe(input: UpdateMeInput) {
  return (await apiFetch('/api/users/me', {
    method: 'PATCH',
    body: buildUpdateMeData(input),
  })) as ApiUserProfile
}

function isUserDataConflict(error: unknown) {
  if (!(error instanceof Error)) return false
  return error.message.includes('返回 409') && (
    error.message.includes('DATA_CONFLICT') ||
    error.message.includes('数据状态已变化')
  )
}

export async function updateMe(input: UpdateMeInput): Promise<UserMe> {
  let user: ApiUserProfile
  try {
    user = await submitUpdateMe(input)
  } catch (error) {
    if (!isUserDataConflict(error) || !getRefreshToken()) throw error
    invalidateUserCaches()
    const nextToken = await refreshAccessToken()
    if (!nextToken) throw error
    user = await submitUpdateMe(input)
  }
  const mapped = mapUserProfile(user)
  writeCache(cacheKey(USER_ME_CACHE_NAME), mapped)
  return mapped
}

export async function deleteMe() {
  try {
    await apiFetch('/api/users/me', { method: 'DELETE' })
  } finally {
    invalidateUserCaches()
    setToken(null)
    setRefreshToken(null)
  }
}

export async function loginRequest(phone: string, password: string, captchaToken: string): Promise<UserMe> {
  const token = captchaToken.trim()
  const payload: Record<string, string> = {
    phone,
    password,
    deviceId: getDeviceId(),
    device_id: getDeviceId(),
  }
  if (token) {
    payload.captchaToken = token
    payload.captcha_token = token
    payload.captchaVerifyParam = token
    payload.captcha_verify_param = token
  }
  const session = (await apiFetch('/api/auth/login', {
    method: 'POST',
    auth: false,
    body: JSON.stringify(payload),
  })) as AuthSessionResponse
  writeLoginDebugSnapshot('login-response', session)
  return finishAuthResponse(session)
}

export async function logoutRequest() {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' })
  } finally {
    invalidateUserCaches()
    setToken(null)
    setRefreshToken(null)
  }
}

export async function sendSmsCode(phone: string, captchaToken: string, purpose: 'register' | 'reset_password' = 'register') {
  const token = captchaToken.trim()
  if (!token) throw new Error('请先完成安全验证')
  const payload: Record<string, string> = {
    phone,
    purpose,
    captchaToken: token,
    deviceId: getDeviceId(),
  }
  return apiFetch('/api/auth/sms-code', {
    method: 'POST',
    auth: false,
    body: JSON.stringify(payload),
  })
}

export async function resetPasswordRequest(phone: string, smsCode: string, newPassword: string, captchaToken: string) {
  const token = captchaToken.trim()
  const payload: Record<string, string> = {
    phone,
    sms_code: smsCode,
    new_password: newPassword,
    deviceId: getDeviceId(),
    device_id: getDeviceId(),
  }
  if (token) {
    payload.captchaToken = token
    payload.captcha_token = token
    payload.captchaVerifyParam = token
    payload.captcha_verify_param = token
  }
  return apiFetch('/api/auth/password/reset', {
    method: 'POST',
    auth: false,
    body: JSON.stringify(payload),
  })
}

export async function registerRequest(phone: string, password: string, captchaToken: string, displayName?: string, smsCode?: string, inviteCode?: string): Promise<UserMe> {
  const data = new FormData()
  data.append('phone', phone)
  data.append('password', password)
  data.append('smsCode', smsCode || '')
  data.append('deviceId', getDeviceId())
  data.append('device_id', getDeviceId())
  const token = captchaToken.trim()
  if (token) {
    data.append('captchaToken', token)
    data.append('captcha_token', token)
    data.append('captchaVerifyParam', token)
    data.append('captcha_verify_param', token)
  }
  if (displayName) data.append('nickname', displayName)
  const normalizedInviteCode = inviteCode?.trim() ?? ''
  if (normalizedInviteCode) data.append('inviteCode', normalizedInviteCode)
  const session = (await apiFetch('/api/auth/register', {
    method: 'POST',
    auth: false,
    body: data,
  })) as AuthSessionResponse
  return finishAuthResponse(session)
}

export async function updatePost(postId: string, body: UpdatePostInput): Promise<ApiPost> {
  const data = new FormData()
  if (body.placeId !== undefined) data.append('placeId', body.placeId)
  if (body.title !== undefined) data.append('title', normalizePostTitle(body.title))
  if (body.body !== undefined) data.append('body', body.body)
  if (body.contentType !== undefined) data.append('contentType', body.contentType)
  if (body.imageUrl !== undefined) data.append('imageUrl', body.imageUrl ?? '')
  if (body.retainedImageUrls !== undefined) {
    if (body.retainedImageUrls.length) {
      body.retainedImageUrls.forEach((url) => data.append('retained_image_urls', url))
    } else {
      data.append('retained_image_urls', '')
    }
  }
  if (body.contentType !== 'HTML') body.images?.forEach((image) => data.append('images', image))
  const post = (await apiFetch(`/api/posts/${encodeURIComponent(postId)}`, {
    method: 'PATCH',
    body: data,
  })) as ApiPost
  invalidatePostCaches(postId)
  writeCache(cacheKey('post-detail', { postId }), post)
  return post
}

export async function deletePost(postId: string) {
  try {
    return await apiFetch(`/api/posts/${encodeURIComponent(postId)}`, { method: 'DELETE' })
  } finally {
    invalidatePostCaches(postId)
  }
}

const pendingUploadImages = new Map<string, File>()

type UploadPostImageOptions = {
  bypassCache?: boolean
  usage?: 'HTML_PROJECT' | 'HTML_COVER'
}

export async function uploadPostImage(file: File, options: UploadPostImageOptions = {}): Promise<string> {
  const imageCacheKey = cacheKey('post-image-upload', {
    name: file.name,
    type: file.type,
    size: file.size,
    lastModified: file.lastModified,
  })
  const cachedUrl = options.bypassCache ? null : readCache<string>(imageCacheKey, DAY)
  if (cachedUrl) return cachedUrl
  const data = new FormData()
  data.append('image', file)
  if (options.usage) data.append('usage', options.usage)
  const payload = (await apiFetch('/api/posts/images', {
    method: 'POST',
    body: data,
  })) as UploadPostImageResponse
  if (!options.bypassCache) writeCache(imageCacheKey, payload.url)
  return payload.url
}

export async function uploadPostImages(files: File[], options: UploadPostImageOptions = {}): Promise<string[]> {
  return Promise.all(files.map((file) => uploadPostImage(file, options)))
}

function mapAiPostImageResponse(payload: ApiAiPostImageResponse): AiPostImageResponse {
  return {
    imageUrl: payload.image_url ?? '',
    storageKey: payload.storage_key ?? '',
    optimizedPrompt: payload.optimized_prompt ?? '',
    promptOptimizeCostLychee: payload.prompt_optimize_cost_lychee ?? null,
    imageCostLychee: payload.image_cost_lychee ?? null,
    totalCostLychee: payload.total_cost_lychee ?? null,
    remainingLycheeCount: payload.remaining_lychee_count ?? null,
    message: payload.message ?? '',
  }
}

function mapAiPostImageJobResponse(payload: ApiAiPostImageJobResponse): AiPostImageJobResponse {
  return {
    ...mapAiPostImageResponse(payload),
    jobId: payload.job_id ?? '',
    type: payload.type ?? '',
    status: payload.status ?? '',
    stage: payload.stage ?? '',
    progress: Math.max(0, Math.min(100, Number(payload.progress ?? 0))),
    mediaAssetId: payload.media_asset_id ?? null,
    errorCode: payload.error_code ?? '',
    errorMessage: payload.error_message ?? '',
  }
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => String(item ?? '').trim()).filter(Boolean)
}

function mapPostDraft(payload: ApiPostDraft): PostDraft {
  const imageUrls = normalizeStringArray(payload.image_urls ?? payload.imageUrls)
    .map((url) => normalizeBackendDocumentUrl(url) ?? url)
    .filter(Boolean)
  const pendingImageJobIds = normalizeStringArray(payload.pending_image_job_ids ?? payload.pendingImageJobIds)
  return {
    draftId: payload.draft_id != null || payload.draftId != null || payload.id != null
      ? String(payload.draft_id ?? payload.draftId ?? payload.id)
      : null,
    title: payload.title ?? '',
    body: payload.body ?? payload.text ?? '',
    campusId: payload.campus_id ?? payload.campusId ?? '',
    placeId: String(payload.place_id ?? payload.placeId ?? ''),
    category: payload.category ?? 'OTHER',
    contentType: payload.content_type ?? payload.contentType ?? 'TEXT',
    imageUrls,
    pendingImageJobIds,
    updatedAt: payload.updated_at ?? payload.updatedAt ?? null,
  }
}

function unwrapPostDraft(payload: ApiPostDraftResponse): ApiPostDraft {
  return payload.draft ?? payload.post_draft ?? payload.postDraft ?? payload
}

async function buildPostDraftPayload(input: SavePostDraftInput) {
  const payload: Record<string, unknown> = {}
  if (input.title !== undefined) payload.title = input.title ?? ''
  if (input.body !== undefined) payload.body = input.body ?? ''
  if (input.campusId !== undefined && input.campusId !== null) {
    const campusId = backendCampusId(input.campusId)
    payload.campus_id = campusId
    payload.campusId = campusId
  }
  if (input.place || input.placeId !== undefined) {
    const placeId = input.placeId ?? input.place?.placeId ?? null
    payload.place_id = placeId
    payload.placeId = placeId
  }
  if (input.category !== undefined && input.category !== null) payload.category = input.category
  if (input.imageUrls !== undefined) {
    const imageUrls = Array.from(new Set(input.imageUrls.filter(Boolean))).slice(0, 9)
    payload.image_urls = imageUrls
    payload.imageUrls = imageUrls
  }
  return payload
}

async function buildAiDraftSnapshotPayload(input: GenerateAiPostImageInput) {
  const payload: Record<string, unknown> = {}
  const hasDraftSnapshot = input.draftTitle !== undefined
    || input.draftBody !== undefined
    || input.draftCampusId !== undefined
    || input.draftPlace !== undefined
    || input.draftPlaceId !== undefined
    || input.draftCategory !== undefined
    || input.draftImageUrls !== undefined
  if (!hasDraftSnapshot) return payload
  if (input.draftTitle !== undefined) payload.draft_title = input.draftTitle ?? ''
  if (input.draftBody !== undefined) payload.draft_body = input.draftBody ?? ''
  if (input.draftCampusId !== undefined && input.draftCampusId !== null) payload.draft_campus_id = backendCampusId(input.draftCampusId)
  if (input.draftPlace || input.draftPlaceId !== undefined) {
    payload.draft_place_id = input.draftPlaceId ?? input.draftPlace?.placeId ?? null
  }
  if (input.draftCategory !== undefined && input.draftCategory !== null) payload.draft_category = input.draftCategory
  if (input.draftImageUrls !== undefined) payload.draft_image_urls = Array.from(new Set(input.draftImageUrls.filter(Boolean))).slice(0, 9)
  return payload
}

function appendAiDraftSnapshotFormData(data: FormData, payload: Record<string, unknown>) {
  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    if (Array.isArray(value)) {
      value.forEach((item) => data.append(key, String(item)))
      return
    }
    data.append(key, String(value))
  })
}

function extractPublishedPost(payload: ApiPostPublishResponse): ApiPost {
  const post = payload.post ?? payload.data ?? payload.item ?? payload
  if (post?.id == null) throw new Error('后端没有返回发布后的帖子')
  return post
}

export async function createGenerateAiPostImageJob(input: GenerateAiPostImageInput): Promise<AiPostImageJobResponse> {
  const draftPayload = await buildAiDraftSnapshotPayload(input)
  const payload = (await apiFetch('/api/posts/images/ai-generate/jobs', {
    method: 'POST',
    body: JSON.stringify({
      request_id: input.requestId ?? makeClientId(),
      prompt: input.prompt,
      size: input.size,
      quality: input.quality,
      style: input.style,
      usage: input.usage ?? 'POST',
      ...draftPayload,
    }),
  })) as ApiAiPostImageJobResponse
  return mapAiPostImageJobResponse(payload)
}

export async function createEditAiPostImageJob(input: EditAiPostImageInput): Promise<AiPostImageJobResponse> {
  const data = new FormData()
  data.append('request_id', input.requestId ?? makeClientId())
  data.append('prompt', input.prompt)
  if (input.size) data.append('size', input.size)
  if (input.quality) data.append('quality', input.quality)
  if (input.style) data.append('style', input.style)
  data.append('usage', input.usage ?? 'POST')
  input.images?.slice(0, 3).forEach((image) => data.append('images', image))
  if (input.image) data.append('image', input.image)
  input.referenceImageUrls?.slice(0, 3).forEach((url) => data.append('reference_image_urls', url))
  if (input.referenceImageUrl) data.append('reference_image_url', input.referenceImageUrl)
  appendAiDraftSnapshotFormData(data, await buildAiDraftSnapshotPayload(input))
  const payload = (await apiFetch('/api/posts/images/ai-edit/jobs', {
    method: 'POST',
    body: data,
  })) as ApiAiPostImageJobResponse
  return mapAiPostImageJobResponse(payload)
}

export async function fetchAiPostImageJob(jobId: string): Promise<AiPostImageJobResponse> {
  const payload = (await apiFetch(`/api/posts/images/jobs/${encodeURIComponent(jobId)}`)) as ApiAiPostImageJobResponse
  return mapAiPostImageJobResponse(payload)
}

export async function fetchPostDraft(): Promise<PostDraft> {
  const payload = (await apiFetch('/api/posts/draft')) as ApiPostDraftResponse
  return mapPostDraft(unwrapPostDraft(payload))
}

export async function savePostDraft(input: SavePostDraftInput): Promise<PostDraft> {
  const payload = (await apiFetch('/api/posts/draft', {
    method: 'PUT',
    body: JSON.stringify(await buildPostDraftPayload(input)),
  })) as ApiPostDraftResponse
  return mapPostDraft(unwrapPostDraft(payload))
}

export async function clearPostDraft() {
  return apiFetch('/api/posts/draft', { method: 'DELETE' })
}

export async function publishPostDraft(): Promise<ApiPost> {
  const payload = (await apiFetch('/api/posts/draft/publish', {
    method: 'POST',
  })) as ApiPostPublishResponse
  const post = extractPublishedPost(payload)
  invalidatePostCaches(String(post.id))
  return post
}

export async function cancelAiPostImageJob(jobId: string): Promise<AiPostImageJobResponse> {
  const payload = (await apiFetch(`/api/posts/images/jobs/${encodeURIComponent(jobId)}/cancel`, {
    method: 'POST',
  })) as ApiAiPostImageJobResponse
  return mapAiPostImageJobResponse(payload)
}

export async function streamAiPostImageJob(
  jobId: string,
  onSnapshot: (job: AiPostImageJobResponse) => void,
  signal?: AbortSignal,
): Promise<void> {
  const response = await apiRawFetch(`/api/posts/images/jobs/${encodeURIComponent(jobId)}/stream`, { signal }, false)
  if (!response.body) throw new Error('浏览器无法读取 AI 图片任务进度流')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  const parseEvent = (eventText: string) => {
    const data = eventText
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart())
      .join('\n')
      .trim()
    if (!data || data === '[DONE]') return
    const payload = JSON.parse(data) as ApiAiPostImageJobResponse
    onSnapshot(mapAiPostImageJobResponse(payload))
  }

  while (true) {
    if (signal?.aborted) return
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const parts = buffer.split(/\r?\n\r?\n/)
    buffer = parts.pop() ?? ''
    parts.forEach(parseEvent)
  }

  buffer += decoder.decode()
  if (buffer.trim()) parseEvent(buffer)
}

function mapWebProjectLibrary(raw: ApiWebProjectLibrary): WebProjectLibrary {
  return {
    name: raw.name?.trim() || '',
    version: raw.version?.trim() || '',
    type: raw.type?.trim() || '',
    publicPath: raw.public_path?.trim() || '',
    globalName: raw.global_name?.trim() || null,
    allowedAliases: normalizeStringList(raw.allowed_aliases),
    enabled: raw.enabled ?? false,
  }
}

export async function fetchWebProjectLibraries(): Promise<WebProjectLibrary[]> {
  const payload = (await apiFetch('/api/web-project-libraries', { auth: false })) as ApiWebProjectLibrary[]
  return (Array.isArray(payload) ? payload : []).map(mapWebProjectLibrary)
}

export async function submitFeedback(input: SubmitFeedbackInput): Promise<FeedbackResponse> {
  const data = new FormData()
  data.append('content', input.content)
  if (input.contact) data.append('contact', input.contact)
  if (input.pageLabel) data.append('pageLabel', input.pageLabel)
  if (input.pageUrl) data.append('pageUrl', input.pageUrl)
  input.images?.forEach((image) => data.append('images', image))
  return (await apiFetch('/api/feedback', {
    method: 'POST',
    body: data,
  })) as FeedbackResponse
}

export async function fetchPostDetail(postId: string): Promise<ApiPost> {
  return cachedRequest(cacheKey('post-detail', { postId }), 10 * MINUTE, () => fetchJson<ApiPost>(`/api/posts/${encodeURIComponent(postId)}`, { auth: 'optional' }))
}

export async function searchPosts(params: PostSearchParams): Promise<PageResponse<ApiPost>> {
  const page = params.page ?? 0
  const size = pageSize(params.size)
  const query = buildQuery({
    campusId: params.campusId ? backendCampusId(params.campusId) : undefined,
    keyword: params.keyword,
    placeId: params.placeId,
    category: params.category,
    contentType: params.contentType,
    featured: params.featured,
    gallery_tag: params.gallery_tag,
    sort: params.sort ?? 'latest',
    page,
    size,
  })
  const payload = await apiFetch(`/api/posts/search?${query}`, { auth: 'optional' })
  return onlyApprovedPostPage(normalizePageResponse<ApiPost>(payload, page, size))
}

export async function fetchPosts(params: PostListParams = {}): Promise<PageResponse<ApiPost>> {
  const page = params.page ?? 0
  const size = pageSize(params.size)
  const query = buildQuery({
    campusId: params.campusId ? backendCampusId(params.campusId) : undefined,
    category: params.category,
    contentType: params.contentType,
    featured: params.featured,
    gallery_tag: params.gallery_tag,
    sort: params.sort ?? 'latest',
    page,
    size,
  })
  const payload = await apiFetch(`/api/posts?${query}`, { auth: 'optional' })
  return onlyApprovedPostPage(normalizePageResponse<ApiPost>(payload, page, size))
}

export async function fetchMyPosts(params: MyPostsParams = {}): Promise<PageResponse<ApiPost>> {
  const query = buildQuery({
    status: params.status,
    page: params.page ?? 0,
    size: pageSize(params.size),
  })
  const key = cacheKey('my-posts', { query })
  const loader = () => fetchJson<PageResponse<ApiPost>>(`/api/posts/me?${query}`)
  if (!params.fresh) return cachedRequest(key, 5 * MINUTE, loader)
  const value = await loader()
  writeCache(key, value)
  return value
}

function normalizeCreatorOverview(raw: CreatorOverviewResponse): CreatorOverviewResponse {
  return {
    aiTreasureEngineer: Boolean(raw.aiTreasureEngineer ?? raw.ai_treasure_engineer),
    publishedWorkCount: cleanNumber(raw.publishedWorkCount ?? raw.published_work_count, 0),
    totalConsumedLychee: cleanNumber(raw.totalConsumedLychee ?? raw.total_consumed_lychee, 0),
    totalGrossRevenueCents: cleanNumber(raw.totalGrossRevenueCents ?? raw.total_gross_revenue_cents, 0),
    totalPlatformCostCents: cleanNumber(raw.totalPlatformCostCents ?? raw.total_platform_cost_cents, 0),
    totalProfitCents: cleanNumber(raw.totalProfitCents ?? raw.total_profit_cents, 0),
    totalEarningsCents: cleanNumber(raw.totalEarningsCents ?? raw.total_earnings_cents, 0),
    availableEarningsCents: cleanNumber(raw.availableEarningsCents ?? raw.available_earnings_cents, 0),
    paidEarningsCents: cleanNumber(raw.paidEarningsCents ?? raw.paid_earnings_cents, 0),
    totalEarningsText: cleanText(raw.totalEarningsText ?? raw.total_earnings_text) || undefined,
    availableEarningsText: cleanText(raw.availableEarningsText ?? raw.available_earnings_text) || undefined,
    paidEarningsText: cleanText(raw.paidEarningsText ?? raw.paid_earnings_text) || undefined,
    payoutAccountConfigured: Boolean(raw.payoutAccountConfigured ?? raw.payout_account_configured),
  }
}

function normalizeCreatorWork(raw: CreatorWorkResponse): CreatorWorkResponse {
  return {
    toolId: cleanText(raw.toolId ?? raw.tool_id),
    postId: raw.postId ?? raw.post_id ?? null,
    postPublicId: cleanText(raw.postPublicId ?? raw.post_public_id) || null,
    title: cleanText(raw.title) || '未命名作品',
    description: cleanText(raw.description) || null,
    coverUrl: cleanText(raw.coverUrl ?? raw.cover_url) || null,
    renderUrl: cleanText(raw.renderUrl ?? raw.render_url),
    useUrl: cleanText(raw.useUrl ?? raw.use_url) || null,
    workType: cleanText(raw.workType ?? raw.work_type) || 'AI_TOOL',
    visibility: raw.visibility || 'PRIVATE',
    consumedLychee: cleanNumber(raw.consumedLychee ?? raw.consumed_lychee, 0),
    grossRevenueCents: cleanNumber(raw.grossRevenueCents ?? raw.gross_revenue_cents, 0),
    platformCostCents: cleanNumber(raw.platformCostCents ?? raw.platform_cost_cents, 0),
    profitCents: cleanNumber(raw.profitCents ?? raw.profit_cents, 0),
    earningsCents: cleanNumber(raw.earningsCents ?? raw.earnings_cents, 0),
    earningsText: cleanText(raw.earningsText ?? raw.earnings_text) || undefined,
    updatedAt: cleanText(raw.updatedAt ?? raw.updated_at),
  }
}

function normalizeCreatorEarning(raw: CreatorEarningResponse): CreatorEarningResponse {
  const grossLycheeAmount = cleanNumber(raw.grossLycheeAmount ?? raw.gross_lychee_amount, 0)
  return {
    id: cleanNumber(raw.id, 0),
    toolId: cleanText(raw.toolId ?? raw.tool_id),
    toolTitle: cleanText(raw.toolTitle ?? raw.tool_title),
    consumerUserId: cleanNumber(raw.consumerUserId ?? raw.consumer_user_id, 0),
    grossLycheeAmount,
    consumedLychee: cleanNumber(raw.consumedLychee ?? raw.consumed_lychee, grossLycheeAmount),
    grossRevenueCents: cleanNumber(raw.grossRevenueCents ?? raw.gross_revenue_cents, 0),
    platformCostCents: cleanNumber(raw.platformCostCents ?? raw.platform_cost_cents, 0),
    profitCents: cleanNumber(raw.profitCents ?? raw.profit_cents, 0),
    creatorShareBps: cleanNumber(raw.creatorShareBps ?? raw.creator_share_bps, 0),
    creatorAmountCents: cleanNumber(raw.creatorAmountCents ?? raw.creator_amount_cents, 0),
    creatorAmountText: cleanText(raw.creatorAmountText ?? raw.creator_amount_text) || undefined,
    status: raw.status || 'EARNED',
    earnedAt: cleanText(raw.earnedAt ?? raw.earned_at),
  }
}

function normalizeCreatorPayoutAccount(raw: CreatorPayoutAccountResponse): CreatorPayoutAccountResponse {
  return {
    alipayAccount: cleanText(raw.alipayAccount ?? raw.alipay_account) || null,
    alipayRealName: cleanText(raw.alipayRealName ?? raw.alipay_real_name) || null,
    alipayUpdatedAt: cleanText(raw.alipayUpdatedAt ?? raw.alipay_updated_at) || null,
  }
}

function normalizeCreatorPayoutRequest(raw: CreatorPayoutRequestResponse): CreatorPayoutRequestResponse {
  const payoutId = raw.payoutId ?? raw.payout_id
  return {
    id: cleanNumber(raw.id, 0),
    creatorUserId: cleanNumber(raw.creatorUserId ?? raw.creator_user_id, 0),
    amountCents: cleanNumber(raw.amountCents ?? raw.amount_cents, 0),
    alipayAccount: cleanText(raw.alipayAccount ?? raw.alipay_account),
    alipayRealName: cleanText(raw.alipayRealName ?? raw.alipay_real_name),
    status: raw.status || 'PENDING',
    payoutId: payoutId === null || payoutId === undefined ? null : cleanNumber(payoutId, 0),
    requestNote: cleanText(raw.requestNote ?? raw.request_note) || null,
    reviewedBy: cleanText(raw.reviewedBy ?? raw.reviewed_by) || null,
    reviewNote: cleanText(raw.reviewNote ?? raw.review_note) || null,
    reviewedAt: cleanText(raw.reviewedAt ?? raw.reviewed_at) || null,
    paidAt: cleanText(raw.paidAt ?? raw.paid_at) || null,
    createdAt: cleanText(raw.createdAt ?? raw.created_at),
    updatedAt: cleanText(raw.updatedAt ?? raw.updated_at),
  }
}

function normalizeCreatorApplication(raw: CreatorApplicationResponse): CreatorApplicationResponse {
  return {
    id: raw.id,
    userId: raw.userId ?? raw.user_id ?? null,
    status: raw.status || 'PENDING',
    wechatId: cleanText(raw.wechatId ?? raw.wechat_id) || null,
    reason: cleanText(raw.reason) || null,
    createdAt: cleanText(raw.createdAt ?? raw.created_at) || null,
    updatedAt: cleanText(raw.updatedAt ?? raw.updated_at) || null,
  }
}

export async function fetchCreatorOverview(params: { fresh?: boolean } = {}): Promise<CreatorOverviewResponse> {
  const key = cacheKey('creator-overview')
  const loader = async () => normalizeCreatorOverview(await fetchJson<CreatorOverviewResponse>('/api/creator/me/overview'))
  if (!params.fresh) return cachedRequest(key, 5 * MINUTE, loader)
  const value = await loader()
  writeCache(key, value)
  return value
}

export async function fetchCreatorWorks(params: CreatorWorksParams = {}): Promise<PageResponse<CreatorWorkResponse>> {
  const page = params.page ?? 0
  const size = pageSize(params.size)
  const query = buildQuery({
    keyword: params.keyword?.trim() || undefined,
    page,
    size,
  })
  const key = cacheKey('creator-works-v2', { query })
  const loader = async () => {
    const value = normalizePageResponse<CreatorWorkResponse>(await apiFetch(`/api/creator/me/works?${query}`), page, size)
    return { ...value, items: value.items.map(normalizeCreatorWork).filter((item) => item.toolId) }
  }
  if (!params.fresh) return cachedRequest(key, 5 * MINUTE, loader)
  const value = await loader()
  writeCache(key, value)
  return value
}

export async function fetchCreatorPayoutAccount(params: { fresh?: boolean } = {}): Promise<CreatorPayoutAccountResponse> {
  const key = cacheKey('creator-payout-account')
  const loader = async () => normalizeCreatorPayoutAccount(await fetchJson<CreatorPayoutAccountResponse>('/api/creator/me/payout-account'))
  if (!params.fresh) return cachedRequest(key, MINUTE, loader)
  const value = await loader()
  writeCache(key, value)
  return value
}

export async function fetchCreatorEarnings(params: CreatorEarningsParams = {}): Promise<PageResponse<CreatorEarningResponse>> {
  const page = params.page ?? 0
  const size = pageSize(params.size)
  const query = buildQuery({
    toolId: params.toolId,
    page,
    size,
  })
  const key = cacheKey('creator-earnings', { query })
  const loader = async () => normalizePageResponse<CreatorEarningResponse>(
    await apiFetch(`/api/creator/me/earnings?${query}`),
    page,
    size,
  )
  const normalizePage = async () => {
    const value = await loader()
    return { ...value, items: value.items.map(normalizeCreatorEarning) }
  }
  if (!params.fresh) return cachedRequest(key, MINUTE, normalizePage)
  const value = await normalizePage()
  writeCache(key, value)
  return value
}

export async function fetchCreatorPayouts(params: CreatorPayoutsParams = {}): Promise<PageResponse<CreatorPayoutResponse>> {
  const page = params.page ?? 0
  const size = pageSize(params.size)
  const query = buildQuery({ page, size })
  const key = cacheKey('creator-payouts', { query })
  const loader = async () => normalizePageResponse<CreatorPayoutResponse>(
    await apiFetch(`/api/creator/me/payouts?${query}`),
    page,
    size,
  )
  if (!params.fresh) return cachedRequest(key, MINUTE, loader)
  const value = await loader()
  writeCache(key, value)
  return value
}

export async function updateCreatorPayoutAccount(input: {
  alipayAccount: string
  alipayRealName: string
}): Promise<CreatorPayoutAccountResponse> {
  const alipayAccount = input.alipayAccount.trim()
  const alipayRealName = input.alipayRealName.trim()
  const value = normalizeCreatorPayoutAccount(await fetchJson<CreatorPayoutAccountResponse>('/api/creator/me/payout-account', {
    method: 'PUT',
    body: JSON.stringify({
      alipayAccount,
      alipayRealName,
      alipay_account: alipayAccount,
      alipay_real_name: alipayRealName,
    }),
  }))
  writeCache(cacheKey('creator-payout-account'), value)
  removeCacheByMatch(['creator-overview'])
  return value
}

export async function submitCreatorPayoutRequest(input: {
  amountCents?: number
  note?: string
} = {}): Promise<CreatorPayoutRequestResponse> {
  const body: Record<string, unknown> = {}
  if (typeof input.amountCents === 'number') {
    body.amountCents = input.amountCents
  }
  if (input.note?.trim()) body.note = input.note.trim()
  const value = normalizeCreatorPayoutRequest(await fetchJson<CreatorPayoutRequestResponse>('/api/creator/me/payout-requests', {
    method: 'POST',
    body: JSON.stringify(body),
  }))
  removeCacheByMatch(['creator-overview', 'creator-payouts'])
  return value
}

export async function applyCreatorCertification(input: {
  wechatId: string
  reason: string
}): Promise<CreatorApplicationResponse> {
  const wechatId = input.wechatId.trim()
  const reason = input.reason.trim()
  if (!wechatId) throw new Error('请填写微信号')
  if (!reason) throw new Error('请填写申请原因')
  return normalizeCreatorApplication(await fetchJson<CreatorApplicationResponse>('/api/creator/me/applications', {
    method: 'POST',
    body: JSON.stringify({
      wechat_id: wechatId,
      reason,
    }),
  }))
}

export async function fetchMyLikedPosts(params: Omit<MyPostsParams, 'status'> = {}): Promise<PageResponse<ApiPost>> {
  const page = params.page ?? 0
  const size = pageSize(params.size)
  const query = buildQuery({ page, size })
  const pageResponse = await cachedRequest(cacheKey('my-liked-posts', { query }), 5 * MINUTE, async () => {
    const payload = await apiFetch(`/api/posts/me/likes?${query}`)
    return onlyApprovedPostPage(normalizePageResponse<ApiPost>(payload, page, size))
  })
  const approvedPageResponse = onlyApprovedPostPage(pageResponse)
  const likedIds = readLikedPostIdsCache()
  approvedPageResponse.items.forEach((post) => likedIds.add(String(post.id)))
  writeLikedPostIdsCache(likedIds)
  return approvedPageResponse
}

export async function likePost(postId: string) {
  await apiFetch(`/api/posts/${encodeURIComponent(postId)}/like`, { method: 'POST' })
  const likedIds = readLikedPostIdsCache()
  likedIds.add(postId)
  writeLikedPostIdsCache(likedIds)
  invalidatePostCaches(postId)
}

export async function unlikePost(postId: string) {
  await apiFetch(`/api/posts/${encodeURIComponent(postId)}/like`, { method: 'DELETE' })
  const likedIds = readLikedPostIdsCache()
  likedIds.delete(postId)
  writeLikedPostIdsCache(likedIds)
  invalidatePostCaches(postId)
}

export async function likeComment(postId: string, commentId: string) {
  await apiFetch(`/api/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}/like`, { method: 'POST' })
  removeCacheByMatch(['post-comments:'])
}

export async function unlikeComment(postId: string, commentId: string) {
  await apiFetch(`/api/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}/like`, { method: 'DELETE' })
  removeCacheByMatch(['post-comments:'])
}

export async function fetchPostComments(postId: string, params: PostCommentsParams = {}): Promise<ApiComment[]> {
  const page = params.page ?? 0
  const size = pageSize(params.size)
  const sort = params.sort ?? 'hot'
  const query = buildQuery({
    sort: params.sort ?? 'hot',
    page,
    size,
  })
  const loader = async () => {
    const payload = (await apiFetch(`/api/posts/${encodeURIComponent(postId)}/comments?${query}`, { auth: 'optional' })) as ApiComment[] | { items: ApiComment[] }
    const items = Array.isArray(payload) ? payload : payload.items ?? []
    return items.map(mapComment)
  }
  if (page !== 0) return loader()
  return cachedRequest(cacheKey('post-comments', { postId, sort, page, size }), MINUTE, loader)
}

export async function createPostComment(postId: string, body: string | CreateCommentInput): Promise<ApiComment | null> {
  const input = typeof body === 'string' ? { content: body } : body
  const payload = (await apiFetch(`/api/posts/${encodeURIComponent(postId)}/comments`, {
    method: 'POST',
    body: JSON.stringify({
      content: input.content ?? input.body ?? '',
      body: input.body ?? input.content ?? '',
      parent_id: input.parent_id ?? input.parentId ?? null,
      reply_to_user_id: input.reply_to_user_id ?? input.replyToUserId ?? null,
    }),
  })) as ApiComment | null
  removeCacheByMatch(['post-comments:', 'post-detail:', 'posts:', 'place-posts:', 'my-posts:'])
  return payload ? mapComment(payload) : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function stringFromUnknown(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function numberFromUnknown(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function getFirstString(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = stringFromUnknown(record[key])
    if (value) return value
  }
  return ''
}

function normalizeHtmlToolQuestionOption(value: unknown, index: number): HtmlDraftToolQuestionOption | null {
  if (typeof value === 'string') {
    const label = value.trim()
    return label ? { id: String(index + 1), label } : null
  }
  if (!isRecord(value)) return null
  const label = getFirstString(value, ['label', 'text', 'title', 'name', 'value', 'content'])
  if (!label) return null
  const id = getFirstString(value, ['id', 'key', 'value']) || String(index + 1)
  const description = getFirstString(value, ['description', 'desc', 'detail'])
  return { id, label, description }
}

function normalizeHtmlToolQuestionCandidate(value: unknown): HtmlDraftToolQuestion | null {
  if (typeof value === 'string') {
    const text = value.trim()
    if (text.startsWith('{') && text.endsWith('}')) {
      try {
        return normalizeHtmlToolQuestionCandidate(JSON.parse(text))
      } catch {
        // Fall through and use the text as a plain question.
      }
    }
    const title = text
    return title ? {
      id: `question-${Date.now()}`,
      title,
      current: 1,
      total: 1,
      options: [],
      allowOther: true,
      allowSkip: true,
    } : null
  }
  if (!isRecord(value)) return null
  const functionCall = isRecord(value.function) ? value.function.arguments ?? value.function : null
  const nested = value.payload ?? value.input ?? value.arguments ?? value.args ?? functionCall
  if (nested && nested !== value) {
    const question = normalizeHtmlToolQuestionCandidate(nested)
    if (question) return question
  }
  const title = getFirstString(value, ['title', 'question', 'prompt', 'content', 'message'])
  if (!title) return null
  const rawOptions = Array.isArray(value.options)
    ? value.options
    : Array.isArray(value.choices)
      ? value.choices
      : Array.isArray(value.answers)
        ? value.answers
        : []
  const options = rawOptions
    .map((option, index) => normalizeHtmlToolQuestionOption(option, index))
    .filter((option): option is HtmlDraftToolQuestionOption => Boolean(option))
  return {
    id: getFirstString(value, ['id', 'tool_call_id', 'call_id']) || `question-${Date.now()}`,
    title,
    current: Math.max(1, numberFromUnknown(value.current ?? value.step ?? value.index, 1)),
    total: Math.max(1, numberFromUnknown(value.total ?? value.count, 1)),
    options,
    allowOther: value.allow_other === false ? false : true,
    allowSkip: value.allow_skip === false ? false : true,
  }
}

function normalizeHtmlToolQuestion(payload: ApiHtmlDraftResponse): HtmlDraftToolQuestion | null {
  const direct = normalizeHtmlToolQuestionCandidate(payload.tool_question ?? payload.question ?? payload.tool_call)
  if (direct) return direct
  if (!Array.isArray(payload.tool_calls)) return null
  for (const toolCall of payload.tool_calls) {
    const question = normalizeHtmlToolQuestionCandidate(toolCall)
    if (question) return question
  }
  return null
}

function htmlDraftRequestPayload(input: HtmlDraftInput) {
  const cleanFiles = (input.files ?? []).filter((file) => file.content.trim())
  const fallbackFiles = cleanFiles.length
    ? cleanFiles
    : input.existingHtml?.trim()
      ? [{ path: 'index.html', language: 'html', content: input.existingHtml }]
      : []
  const title = normalizePostTitle(input.title)
  return {
    request_id: input.requestId ?? makeClientId(),
    session_id: input.sessionId ?? null,
    title: title || undefined,
    mode: input.mode,
    context_mode: input.contextMode ?? 'AUTO',
    prompt: input.prompt,
    files: fallbackFiles,
    image_urls: input.imageUrls ?? [],
    campus_id: backendCampusId(input.campusId ?? CAMPUS_ID),
    place_id: input.placeId ?? null,
  }
}

export async function createHtmlDraftJob(input: HtmlDraftInput): Promise<HtmlDraftJobResponse> {
  const payload = (await apiFetch('/api/agent/html-draft/jobs', {
    method: 'POST',
    timeoutMs: HTML_DRAFT_REQUEST_TIMEOUT_MS,
    body: JSON.stringify(htmlDraftRequestPayload(input)),
  })) as ApiHtmlDraftJobResponse
  removeCacheByMatch(['html-draft-sessions:', 'html-draft-session:', 'html-draft-revisions:'])
  return mapHtmlDraftJobResponse(payload)
}

export async function fetchHtmlDraftJob(jobId: string): Promise<HtmlDraftJobResponse> {
  const payload = (await apiFetch(`/api/agent/html-draft/jobs/${encodeURIComponent(jobId)}`, {
    timeoutMs: HTML_DRAFT_REQUEST_TIMEOUT_MS,
  })) as ApiHtmlDraftJobResponse
  return mapHtmlDraftJobResponse(payload)
}

function parseHtmlDraftSsePayload(data: string): HtmlDraftJobResponse | null {
  const text = data.trim()
  if (!text || text === '[DONE]') return null
  try {
    return mapHtmlDraftJobResponse(JSON.parse(text) as ApiHtmlDraftJobResponse)
  } catch {
    return null
  }
}

function readSseEventData(block: string) {
  return block
    .split(/\r?\n/)
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trimStart())
    .join('\n')
}

export async function streamHtmlDraftJob(
  jobId: string,
  onUpdate: (snapshot: HtmlDraftJobResponse) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await apiRawFetch(`/api/agent/html-draft/jobs/${encodeURIComponent(jobId)}/stream`, {
    headers: { Accept: 'text/event-stream' },
    signal,
  })
  if (!res.body) throw new Error('浏览器不支持读取生成进度流')
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const blocks = buffer.split(/\r?\n\r?\n/)
      buffer = blocks.pop() ?? ''
      blocks.forEach((block) => {
        const snapshot = parseHtmlDraftSsePayload(readSseEventData(block))
        if (snapshot) onUpdate(snapshot)
      })
    }
    buffer += decoder.decode()
    if (buffer.trim()) {
      const snapshot = parseHtmlDraftSsePayload(readSseEventData(buffer))
      if (snapshot) onUpdate(snapshot)
    }
  } finally {
    reader.releaseLock()
  }
}

export async function answerHtmlDraftJob(
  jobId: string,
  answers: HtmlDraftJobAnswer[],
  skipRemaining = false,
): Promise<HtmlDraftJobResponse> {
  const payload = (await apiFetch(`/api/agent/html-draft/jobs/${encodeURIComponent(jobId)}/answer`, {
    method: 'POST',
    body: JSON.stringify({
      answers: answers.map((answer) => ({
        question_id: answer.questionId ?? null,
        selected_option_id: answer.selectedOptionId ?? null,
        custom_text: answer.customText ?? '',
      })),
      skip_remaining: skipRemaining,
    }),
  })) as ApiHtmlDraftJobResponse
  return mapHtmlDraftJobResponse(payload)
}

export async function cancelHtmlDraftJob(jobId: string): Promise<HtmlDraftJobResponse> {
  const payload = (await apiFetch(`/api/agent/html-draft/jobs/${encodeURIComponent(jobId)}/cancel`, {
    method: 'POST',
  })) as ApiHtmlDraftJobResponse
  return mapHtmlDraftJobResponse(payload)
}

export async function optimizeHtmlDraftPrompt(input: OptimizeHtmlDraftPromptInput): Promise<OptimizeHtmlDraftPromptResponse> {
  const payload = (await apiFetch('/api/agent/html-draft/prompt/optimize', {
    method: 'POST',
    body: JSON.stringify({
      request_id: input.requestId ?? makeClientId(),
      prompt: input.prompt,
      files: input.files ?? [],
      campus_id: backendCampusId(input.campusId ?? CAMPUS_ID),
      place_id: input.placeId ?? null,
    }),
  })) as ApiOptimizeHtmlDraftPromptResponse
  return {
    optimizedPrompt: payload.optimized_prompt?.trim() || '',
    remainingLycheeCount: payload.remaining_lychee_count ?? null,
    message: payload.message?.trim() || '',
  }
}

export async function fetchHtmlTemplates(params: { campusId?: CampusId | string; keyword?: string; page?: number; size?: number } = {}): Promise<PageResponse<HtmlTemplateResponse>> {
  const page = params.page ?? 0
  const size = pageSize(params.size)
  const query = buildQuery({
    campus_id: params.campusId ? backendCampusId(params.campusId) : undefined,
    keyword: params.keyword,
    page,
    size,
  })
  const payload = await apiFetch(`/api/html-templates?${query}`, { auth: false })
  const normalized = normalizePageResponse<ApiHtmlTemplateResponse>(payload, page, size)
  return {
    ...normalized,
    items: normalized.items.map(mapHtmlTemplateResponse),
  }
}

export async function fetchHtmlTemplateDetail(postId: string): Promise<HtmlTemplateResponse> {
  const payload = (await apiFetch(`/api/html-templates/${encodeURIComponent(postId)}`, { auth: false })) as ApiHtmlTemplateResponse
  return mapHtmlTemplateResponse(payload)
}

export async function useHtmlTemplate(postId: string): Promise<HtmlDraftResponse> {
  const payload = (await apiFetch(`/api/html-templates/${encodeURIComponent(postId)}/use`, {
    method: 'POST',
  })) as ApiHtmlDraftResponse
  removeCacheByMatch(['html-draft-sessions:', 'html-draft-session:', 'html-draft-revisions:'])
  const mapped = mapHtmlDraftResponse(payload)
  return { ...mapped, responseType: mapped.responseType || 'PROJECT' }
}

export async function importHtmlDraftProject(input: ImportHtmlDraftProjectInput): Promise<ImportHtmlDraftProjectResponse> {
  const data = new FormData()
  if (input.zip) data.append('zip', input.zip)
  input.files?.forEach((file) => {
    const relativePath = typeof file.webkitRelativePath === 'string' && file.webkitRelativePath
      ? file.webkitRelativePath
      : file.name
    data.append('files', file, relativePath)
    data.append('file_paths', relativePath)
  })
  data.append('campus_id', backendCampusId(input.campusId ?? CAMPUS_ID))
  if (input.placeId) data.append('place_id', input.placeId)

  const payload = (await apiFetch('/api/agent/html-draft/projects/import', {
    method: 'POST',
    body: data,
  })) as ApiImportHtmlDraftProjectResponse
  removeCacheByMatch(['html-draft-sessions:', 'html-draft-session:', 'html-draft-revisions:'])
  return {
    sessionId: payload.session_id ?? '',
    revisionNo: payload.revision_no ?? null,
    files: normalizeHtmlDraftFiles(payload.files),
    libraries: payload.libraries ?? [],
    previewDocumentUrl: normalizeBackendDocumentUrl(payload.preview_document_url),
    externalScripts: normalizeStringList(payload.external_scripts),
    externalStylesheets: normalizeStringList(payload.external_stylesheets),
    externalAssets: normalizeStringList(payload.external_assets),
    warnings: payload.warnings ?? [],
  }
}

export async function fetchHtmlDraftSessions(params: { page?: number; size?: number; fresh?: boolean } = {}): Promise<PageResponse<HtmlDraftSessionSummary>> {
  const page = params.page ?? 0
  const size = pageSize(params.size)
  const query = buildQuery({ page, size })
  const key = cacheKey('html-draft-sessions', { query })
  const loader = async () => {
    const payload = await apiFetch(`/api/agent/html-draft/sessions?${query}`)
    const normalized = normalizePageResponse<ApiHtmlDraftSessionSummary>(payload, page, size)
    return {
      ...normalized,
      items: normalized.items.map(mapHtmlDraftSessionSummary),
    }
  }
  if (!params.fresh) return localFirstRequest(key, loader)
  const value = await loader()
  writeCache(key, value)
  return value
}

export async function fetchHtmlDraftSession(sessionId: string, options: { fresh?: boolean } = {}): Promise<HtmlDraftSessionDetail> {
  const key = cacheKey('html-draft-session', { sessionId })
  const loader = async () => {
    const payload = (await apiFetch(`/api/agent/html-draft/sessions/${encodeURIComponent(sessionId)}`)) as ApiHtmlDraftSessionDetail
    return mapHtmlDraftSessionDetail(payload)
  }
  if (!options.fresh) return localFirstRequest(key, loader)
  const value = await loader()
  writeCache(key, value)
  return value
}

export async function updateHtmlDraftSession(
  sessionId: string,
  input: HtmlDraftSessionUpdateInput,
): Promise<HtmlDraftSessionSummary | null> {
  const title = normalizePostTitle(input.title)
  const path = `/api/agent/html-draft/sessions/${encodeURIComponent(sessionId)}`
  const body = JSON.stringify({ title: title || undefined })
  let payload: unknown
  try {
    payload = await apiFetch(path, { method: 'PATCH', body })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (!message.includes('返回 404') && !message.includes('返回 405')) throw error
    payload = await apiFetch(path, { method: 'PUT', body })
  }
  removeCacheByMatch(['html-draft-sessions:', 'html-draft-session:'])
  if (!isRecord(payload) || typeof payload.session_id !== 'string') return null
  return mapHtmlDraftSessionSummary(payload as ApiHtmlDraftSessionSummary)
}

export async function fetchHtmlDraftRevisions(sessionId: string, options: { fresh?: boolean } = {}): Promise<HtmlDraftRevisionSummary[]> {
  const key = cacheKey('html-draft-revisions', { sessionId })
  const loader = async () => {
    const payload = (await apiFetch(`/api/agent/html-draft/sessions/${encodeURIComponent(sessionId)}/revisions`)) as ApiHtmlDraftRevisionSummary[]
    return (Array.isArray(payload) ? payload : []).map(mapHtmlDraftRevisionSummary)
  }
  if (!options.fresh) return localFirstRequest(key, loader)
  const value = await loader()
  writeCache(key, value)
  return value
}

export async function fetchHtmlDraftRevision(sessionId: string, revisionNo: number): Promise<HtmlDraftRevisionDetail> {
  const payload = (await apiFetch(`/api/agent/html-draft/sessions/${encodeURIComponent(sessionId)}/revisions/${encodeURIComponent(String(revisionNo))}`)) as ApiHtmlDraftRevisionSummary & { session_id?: string | null }
  return mapHtmlDraftRevisionDetail(payload)
}

export async function createHtmlDraftFromPost(postId: string): Promise<HtmlDraftResponse> {
  const payload = (await apiFetch(`/api/posts/${encodeURIComponent(postId)}/html-draft`, {
    method: 'POST',
  })) as ApiHtmlDraftResponse
  removeCacheByMatch(['html-draft-sessions:', 'html-draft-session:', 'html-draft-revisions:'])
  return mapHtmlDraftResponse(payload)
}

export async function restoreHtmlDraftRevision(sessionId: string, revisionNo: number): Promise<HtmlDraftResponse> {
  const payload = (await apiFetch(`/api/agent/html-draft/sessions/${encodeURIComponent(sessionId)}/revisions/${encodeURIComponent(String(revisionNo))}/restore`, {
    method: 'POST',
  })) as ApiHtmlDraftResponse
  removeCacheByMatch(['html-draft-sessions:', 'html-draft-session:', 'html-draft-revisions:'])
  return mapHtmlDraftResponse(payload)
}

export async function publishHtmlDraftSession(
  sessionId: string,
  input: HtmlDraftPublishInput = {},
): Promise<HtmlDraftPublishResponse> {
  const title = normalizePostTitle(input.title)
  const payload = (await apiFetch(`/api/agent/html-draft/sessions/${encodeURIComponent(sessionId)}/publish`, {
    method: 'POST',
    body: JSON.stringify({
      revision_no: input.revisionNo ?? undefined,
      title: title || undefined,
      campus_id: input.campusId ? backendCampusId(input.campusId) : undefined,
      place_id: input.placeId ?? undefined,
      category: input.category ?? undefined,
      image_urls: input.imageUrls ?? undefined,
      cover_image_url: input.coverImageUrl ?? undefined,
      activity_submission: input.activitySubmission || undefined,
      activity_source_type: input.activitySourceType ? backendActivityEnum(input.activitySourceType) : undefined,
    }),
  })) as ApiHtmlDraftPublishResponse
  removeCacheByMatch(['html-draft-sessions:', 'html-draft-session:', 'html-draft-revisions:'])
  if (payload.post_id != null) invalidatePostCaches(String(payload.post_id))
  return mapHtmlDraftPublishResponse(payload)
}

export async function deleteHtmlDraftSession(sessionId: string) {
  try {
    return await apiFetch(`/api/agent/html-draft/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' })
  } finally {
    removeCacheByMatch(['html-draft-sessions:', 'html-draft-session:', 'html-draft-revisions:'])
  }
}

export async function approveAdminComment(commentId: string): Promise<AdminCommentResponse> {
  const payload = (await apiFetch(`/api/admin/comments/${encodeURIComponent(commentId)}/approve`, {
    method: 'POST',
  })) as ApiComment
  return mapComment(payload) as AdminCommentResponse
}

export async function rejectAdminComment(commentId: string, reason: string): Promise<AdminCommentResponse> {
  const payload = (await apiFetch(`/api/admin/comments/${encodeURIComponent(commentId)}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })) as ApiComment
  return mapComment(payload) as AdminCommentResponse
}
