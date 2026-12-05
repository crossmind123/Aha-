import { apiFetch } from './api'

export type SiteLink = { title: string; url?: string }
export type SiteBanner = SiteLink & { enabled: boolean; description?: string; imageUrl?: string; activityId?: string }
export type SitePartner = { name: string; logoUrl?: string; url?: string }
export type RechargePreset = { amountCents: number; badge?: string }
export type HomeAd = { title: string; imageUrl: string; url: string }
export type SiteConfig = {
  announcements?: SiteLink[]
  homeAds?: HomeAd[]
  homeBanners?: SiteBanner[]
  featuredActivities?: SiteBanner[]
  recommendedCourseIds?: string[]
  recommendedCourses?: Course[]
  worksActivity?: SiteBanner
  rechargePresets?: RechargePreset[]
  setupAssistantUrl?: string
  setupDownloads?: { windows?: string; macos?: string }
  partners?: SitePartner[]
}

export type Course = {
  id: string
  title: string
  description: string
  level: number
  difficulty: string
  tags: string[]
  contentType: string
  coverUrl?: string
  url?: string
  deliveryType: 'DIRECT_LINK' | 'LOGIN_REQUIRED_LINK' | 'WECHAT_QR_MODAL'
  qrCodeUrl?: string
  sortOrder?: number
  featured?: boolean
}

type Payload = Record<string, unknown>

function record(value: unknown): Payload | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Payload : null
}

function contentRecord(value: unknown) {
  const data = record(value)
  return record(data?.data) ?? data
}

function readString(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function readId(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : readString(value)
}

function readList(value: unknown) {
  return Array.isArray(value) ? value.map(readString).filter(Boolean) : []
}

function sortOrder(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

const deliveryTypes = ['DIRECT_LINK', 'LOGIN_REQUIRED_LINK', 'WECHAT_QR_MODAL'] as const
export const courseDifficultyLabels = { BEGINNER: '初级', INTERMEDIATE: '中级', ADVANCED: '高级' } as const
export type CourseDifficulty = keyof typeof courseDifficultyLabels
const courseFormatLabels: Record<string, string> = { FEISHU_DOC: '飞书文档', VIDEO: '视频', RESOURCE_PACK: '资源包' }

function readCourse(value: unknown, recommended = false): Course | null {
  const course = record(value)
  const url = communityHref(readString(course?.target_url ?? course?.targetUrl ?? course?.url))
  const id = readId(course?.id ?? course?.courseId) || (recommended ? url : undefined)
  const title = readString(course?.title)
  const level = Number(course?.level ?? (recommended && url ? 0 : undefined))
  if (!course || course.enabled === false || !id || !title || ![1, 2, 3, 4, ...(recommended && url ? [0] : [])].includes(level)) return null
  const rawDifficulty = readString(course.difficulty)
  const format = readString(course.format ?? course.contentType)
  const delivery = readString(course.delivery_type ?? course.deliveryType) || (recommended ? 'DIRECT_LINK' : '')
  const deliveryType = deliveryTypes.find((type) => type === delivery)
  if (!deliveryType) return null
  return {
    id,
    title,
    level,
    difficulty: courseDifficultyLabels[rawDifficulty.toUpperCase() as CourseDifficulty] ?? rawDifficulty,
    description: readString(course.summary ?? course.description),
    tags: readList(course.categories ?? course.tags),
    contentType: courseFormatLabels[format] ?? format,
    coverUrl: communityHref(readString(course.cover_url ?? course.coverUrl)),
    url,
    qrCodeUrl: communityHref(readString(course.qr_code_url ?? course.qrCodeUrl)),
    deliveryType,
    sortOrder: sortOrder(course.sort_order ?? course.sortOrder),
    featured: course.featured === true,
  }
}

function readBanner(value: unknown): SiteBanner | undefined {
  const data = record(value)
  const title = readString(data?.title)
  if (!data || !title || data.enabled === false) return undefined
  return {
    enabled: true,
    title,
    url: communityHref(readString(data.target_url ?? data.targetUrl ?? data.url)),
    imageUrl: communityHref(readString(data.image_url ?? data.imageUrl ?? data.cover_image_url)),
    description: readString(data.description) || undefined,
    activityId: readString(data.activity_id ?? data.activityId) || undefined,
  }
}

function readBanners(value: unknown) {
  return Array.isArray(value) ? value.map(readBanner).filter((banner): banner is SiteBanner => Boolean(banner)) : undefined
}

let siteConfigCache: { data: SiteConfig; expiresAt: number } | null = null

export async function fetchSiteConfig(signal?: AbortSignal): Promise<SiteConfig> {
  if (siteConfigCache && Date.now() < siteConfigCache.expiresAt) return siteConfigCache.data
  const data = contentRecord(await apiFetch('/api/site/config', { auth: false, cache: 'no-store', signal }))
  if (!data) throw new Error('网站运营配置格式异常')
  const config = data as SiteConfig
  const ads = data.homeAds ?? data.homeBanners ?? data.carouselAds
  const result: SiteConfig = {
    ...config,
    homeBanners: readBanners(data.home_banners ?? data.homeBanners),
    featuredActivities: readBanners(data.featured_activities ?? data.featuredActivities),
    worksActivity: readBanner('works_banner' in data ? data.works_banner : data.worksActivity),
    setupAssistantUrl: communityHref(readString(data.setup_assistant_url ?? data.setupAssistantUrl)),
    rechargePresets: Array.isArray(data.recharge_presets) ? data.recharge_presets.flatMap((item) => {
      const preset = record(item)
      const amount = preset?.amount_cents
      return typeof amount === 'number' && Number.isSafeInteger(amount) && amount > 0
        ? [{ amountCents: amount, badge: readString(preset?.badge) || undefined }]
        : []
    }) : undefined,
    partners: Array.isArray(data.partners) ? data.partners.flatMap((item) => {
      const partner = record(item)
      const name = readString(partner?.title ?? partner?.name)
      return name ? [{
        name,
        logoUrl: communityHref(readString(partner?.logo_url ?? partner?.logoUrl)),
        url: communityHref(readString(partner?.url)),
      }] : []
    }) : undefined,
    homeAds: Array.isArray(ads) ? ads.flatMap((item) => {
      const ad = record(item)
      const title = readString(ad?.title)
      const imageUrl = communityHref(readString(ad?.imageUrl ?? ad?.coverUrl))
      const url = communityHref(readString(ad?.targetUrl ?? ad?.url))
      return ad?.enabled !== false && title && imageUrl && url
        ? [{ title, imageUrl, url, sortOrder: sortOrder(ad?.sortOrder) }]
        : []
    }).sort((left, right) => left.sortOrder - right.sortOrder) : undefined,
    announcements: Array.isArray(data.announcements) ? data.announcements.flatMap((item) => {
      const notice = record(item)
      const title = readString(notice?.title ?? notice?.text)
      return notice?.enabled !== false && title ? [{ title, url: communityHref(readString(notice?.targetUrl ?? notice?.url)) }] : []
    }) : undefined,
    recommendedCourseIds: Array.isArray(data.recommendedCourseIds) ? data.recommendedCourseIds.map(readId).filter(Boolean) : undefined,
    recommendedCourses: Array.isArray(data.recommendedCourses)
      ? data.recommendedCourses.map((course) => readCourse(course, true)).filter((course): course is Course => course !== null)
      : undefined,
  }
  siteConfigCache = { data: result, expiresAt: Date.now() + 30_000 }
  return result
}

type CourseFilters = { signedIn?: boolean; level?: number; difficulty?: CourseDifficulty | ''; category?: string; keyword?: string }

export async function fetchCourses(signal: AbortSignal, { signedIn, level, difficulty, category, keyword }: CourseFilters = {}) {
  const query = new URLSearchParams()
  if (level) query.set('level', String(level))
  if (difficulty) query.set('difficulty', difficulty)
  if (category) query.set('category', category)
  if (keyword?.trim()) query.set('keyword', keyword.trim())
  const payload = await apiFetch(`/api/village/courses${query.size ? `?${query}` : ''}`, { auth: Boolean(signedIn), signal, cache: 'no-store' })
  const data = record(payload)?.data ?? payload
  const items = Array.isArray(data) ? data : record(data)?.items ?? record(data)?.courses
  if (!Array.isArray(items)) throw new Error('课程目录返回格式异常')
  return items.map((course) => readCourse(course)).filter((course): course is Course => course !== null)
    .map((course) => !signedIn && course.deliveryType === 'LOGIN_REQUIRED_LINK' ? { ...course, url: undefined } : course)
}

export function communityHref(value: string | null | undefined) {
  if (!value) return undefined
  if (value.startsWith('/') && !value.startsWith('//') && !/[\\\u0000-\u0020]/.test(value)) return value
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined
  } catch {
    return undefined
  }
}
