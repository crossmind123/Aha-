import { apiFetch, type PageResponse } from './api'

export type CreatorRepresentativeWorkSource = 'PUBLISHED_WORK' | 'EXTERNAL_LINK'
export type CreatorRepresentativeWorkType = 'AI_TOOL' | 'AI_SKILL'

export type CreatorRepresentativeWorkOption = {
  workType: CreatorRepresentativeWorkType
  workId: string
  title: string
  coverUrl: string | null
  updatedAt: string
}

export type CreatorApplicationRepresentativeWork = {
  source: CreatorRepresentativeWorkSource
  workType: CreatorRepresentativeWorkType | null
  workId: string | null
  title: string | null
  coverUrl: string | null
  externalUrl: string | null
}

export type CreatorApplication = {
  id: string | number
  userId: string | number | null
  status: string
  name: string
  occupation: string
  email: string
  representativeWork: CreatorApplicationRepresentativeWork | null
  wechatId: string | null
  reason: string | null
  reviewedBy: string | null
  reviewNote: string | null
  reviewedAt: string | null
  createdAt: string | null
  updatedAt: string | null
}

export type SubmitCreatorApplicationInput = {
  name: string
  occupation: string
  email: string
  representativeWork:
    | {
        source: 'PUBLISHED_WORK'
        workType: CreatorRepresentativeWorkType
        workId: string
      }
    | {
        source: 'EXTERNAL_LINK'
        externalUrl: string
      }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function textField(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string') return value.trim()
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  }
  return ''
}

function nullableText(record: Record<string, unknown>, ...keys: string[]) {
  return textField(record, ...keys) || null
}

function normalizeRepresentativeWorkOption(value: unknown): CreatorRepresentativeWorkOption | null {
  if (!isRecord(value)) return null
  const workType = textField(value, 'workType', 'work_type') as CreatorRepresentativeWorkType
  const workId = textField(value, 'workId', 'work_id')
  const title = textField(value, 'title')
  if ((workType !== 'AI_TOOL' && workType !== 'AI_SKILL') || !workId || !title) return null
  return {
    workType,
    workId,
    title,
    coverUrl: nullableText(value, 'coverUrl', 'cover_url'),
    updatedAt: textField(value, 'updatedAt', 'updated_at'),
  }
}

function normalizeRepresentativeWork(value: unknown): CreatorApplicationRepresentativeWork | null {
  if (!isRecord(value)) return null
  const source = textField(value, 'source') as CreatorRepresentativeWorkSource
  if (source !== 'PUBLISHED_WORK' && source !== 'EXTERNAL_LINK') return null
  const rawWorkType = textField(value, 'workType', 'work_type')
  return {
    source,
    workType: rawWorkType === 'AI_TOOL' || rawWorkType === 'AI_SKILL' ? rawWorkType : null,
    workId: nullableText(value, 'workId', 'work_id'),
    title: nullableText(value, 'title'),
    coverUrl: nullableText(value, 'coverUrl', 'cover_url'),
    externalUrl: nullableText(value, 'externalUrl', 'external_url'),
  }
}

function normalizeCreatorApplication(value: unknown): CreatorApplication {
  if (!isRecord(value)) throw new Error('CREATOR_APPLICATION_RESPONSE_INVALID')
  const rawUserId = value.userId ?? value.user_id
  return {
    id: (value.id as string | number | undefined) ?? '',
    userId: typeof rawUserId === 'string' || typeof rawUserId === 'number' ? rawUserId : null,
    status: textField(value, 'status') || 'PENDING',
    name: textField(value, 'name'),
    occupation: textField(value, 'occupation'),
    email: textField(value, 'email'),
    representativeWork: normalizeRepresentativeWork(value.representativeWork ?? value.representative_work),
    wechatId: nullableText(value, 'wechatId', 'wechat_id'),
    reason: nullableText(value, 'reason'),
    reviewedBy: nullableText(value, 'reviewedBy', 'reviewed_by'),
    reviewNote: nullableText(value, 'reviewNote', 'review_note'),
    reviewedAt: nullableText(value, 'reviewedAt', 'reviewed_at'),
    createdAt: nullableText(value, 'createdAt', 'created_at'),
    updatedAt: nullableText(value, 'updatedAt', 'updated_at'),
  }
}

function normalizeApplicationPage(value: unknown, page: number, size: number): PageResponse<CreatorApplication> {
  const record = isRecord(value) ? value : {}
  const rawItems = Array.isArray(value)
    ? value
    : Array.isArray(record.items)
      ? record.items
      : Array.isArray(record.content)
        ? record.content
        : []
  const items = rawItems.map(normalizeCreatorApplication)
  const totalElements = Number(record.totalElements ?? record.total_elements ?? items.length)
  const totalPages = Number(record.totalPages ?? record.total_pages ?? (items.length ? 1 : 0))
  const hasNext = Boolean(record.hasNext ?? record.has_next ?? (page + 1 < totalPages))
  return {
    items,
    page: Number(record.page ?? record.number ?? page),
    size: Number(record.size ?? size),
    total_elements: totalElements,
    total_pages: totalPages,
    has_next: hasNext,
  }
}

export async function fetchCreatorRepresentativeWorks(): Promise<CreatorRepresentativeWorkOption[]> {
  const value = await apiFetch('/api/creator/me/applications/representative-works')
  const rawItems = Array.isArray(value)
    ? value
    : isRecord(value) && Array.isArray(value.items)
      ? value.items
      : []
  return rawItems
    .map(normalizeRepresentativeWorkOption)
    .filter((item): item is CreatorRepresentativeWorkOption => Boolean(item))
}

export async function submitCreatorApplication(input: SubmitCreatorApplicationInput): Promise<CreatorApplication> {
  return normalizeCreatorApplication(await apiFetch('/api/creator/me/applications', {
    method: 'POST',
    body: JSON.stringify({
      name: input.name.trim(),
      occupation: input.occupation.trim(),
      email: input.email.trim(),
      representativeWork: input.representativeWork.source === 'PUBLISHED_WORK'
        ? {
            source: 'PUBLISHED_WORK',
            workType: input.representativeWork.workType,
            workId: input.representativeWork.workId,
          }
        : {
            source: 'EXTERNAL_LINK',
            externalUrl: input.representativeWork.externalUrl.trim(),
          },
    }),
  }))
}

export async function fetchAdminCreatorApplications(params: {
  status?: string
  keyword?: string
  page?: number
  size?: number
} = {}): Promise<PageResponse<CreatorApplication>> {
  const page = Math.max(0, params.page ?? 0)
  const size = Math.max(1, Math.min(params.size ?? 20, 50))
  const query = new URLSearchParams({ page: String(page), size: String(size) })
  if (params.status?.trim()) query.set('status', params.status.trim())
  if (params.keyword?.trim()) query.set('keyword', params.keyword.trim())
  return normalizeApplicationPage(await apiFetch(`/api/admin/creator-applications?${query}`), page, size)
}

export async function fetchAdminCreatorApplication(applicationId: string | number): Promise<CreatorApplication> {
  return normalizeCreatorApplication(await apiFetch(`/api/admin/creator-applications/${encodeURIComponent(String(applicationId))}`))
}

export async function approveAdminCreatorApplication(applicationId: string | number): Promise<CreatorApplication> {
  return normalizeCreatorApplication(await apiFetch(`/api/admin/creator-applications/${encodeURIComponent(String(applicationId))}/approve`, {
    method: 'POST',
  }))
}

export async function rejectAdminCreatorApplication(applicationId: string | number): Promise<CreatorApplication> {
  return normalizeCreatorApplication(await apiFetch(`/api/admin/creator-applications/${encodeURIComponent(String(applicationId))}/reject`, {
    method: 'POST',
  }))
}
