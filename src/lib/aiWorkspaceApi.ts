import { apiFetch, apiRawFetch, invalidateCreatorWorksCache, type PageResponse, type RemixedFrom } from './api'
import {
  DEFAULT_USER_ERROR_MESSAGE,
  normalizeErrorCode,
  normalizeErrorId,
  safeUserErrorMessage,
} from './userError'
import {
  normalizeAiWorkspaceActivity,
  normalizeAiWorkspaceImageJob,
  normalizeAiWorkspacePreviewCheckpoint,
  type AiWorkspaceActivitySnapshot,
  type AiWorkspaceImageJob,
  type AiWorkspacePreviewCheckpoint,
} from './workspaceGenerationContracts'
export type {
  AiWorkspaceActivityOperation,
  AiWorkspaceActivitySnapshot,
  AiWorkspaceActivityStage,
  AiWorkspaceActivityStatus,
  AiWorkspaceImageJob,
  AiWorkspacePreviewCheckpoint,
} from './workspaceGenerationContracts'

export type AiWorkspaceStatus =
  | 'IDLE'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'STOPPED'
  | 'DELETED'
  | (string & {})

export type AiToolVisibility = 'PRIVATE' | 'UNLISTED' | 'PUBLIC' | (string & {})
export type AiToolCategory = 'ARTWORK' | 'PROFILE' | 'UTILITY' | 'GAME' | 'EXPERIMENT' | (string & {})
export type AiToolGalleryTag = 'APP_AESTHETICS' | 'WEB_GAME' | 'AI_TOOL' | 'PROFILE' | 'ARTWORK' | 'EXPERIMENT' | (string & {})
export type AiWorkspaceModelTier = 'FAST' | 'MEDIUM' | 'HIGH' | 'ULTRA' | (string & {})
export type AiWorkspaceReasoningEffort = 'LOW' | 'MEDIUM' | 'HIGH' | (string & {})
export type AiWorkspaceSort = 'updated_desc' | 'updated_asc' | 'created_desc' | 'created_asc' | 'title_asc' | 'title_desc'
export type AiWorkspaceKind = 'CREATION' | 'SKILL_AUTHORING' | 'SKILL_USAGE' | (string & {})
export type AiSkillCategory = 'ECOMMERCE_IMAGE' | 'WECHAT_LAYOUT' | 'DESIGN_RETOUCH' | 'DOCUMENT_WORKFLOW' | 'DATA_ANALYSIS' | 'OTHER' | (string & {})

export type AiWorkspaceSourceSkill = {
  skill_id?: string | null
  skillId?: string | null
  version_id?: string | null
  versionId?: string | null
  title?: string | null
  description?: string | null
  readme_md?: string | null
  readmeMd?: string | null
  readme_path?: string | null
  readmePath?: string | null
}

export type AiWorkspacePublication = {
  tool_id: string
  post_public_id: string
  status: 'PUBLISHED' | 'UNPUBLISHED' | 'RETIRED' | 'DELETED' | (string & {})
  can_unpublish: boolean
}

export type AiWorkspaceProject = {
  workspace_id: string
  title: string
  description?: string | null
  ai_enabled?: boolean
  workspace_kind?: AiWorkspaceKind
  source_skill?: AiWorkspaceSourceSkill | null
  publication?: AiWorkspacePublication | null
  cover_url: string | null
  status: AiWorkspaceStatus
  codex_thread_id: string | null
  codex_resume_mode: string | null
  last_message: string | null
  created_at: string
  updated_at: string
}

export type AiWorkspaceEvent = {
  id: string | null
  workspace_id: string
  at: string
  startedAt?: string | null
  started_at?: string | null
  type: string
  label: string | null
  text: string | null
  raw_type: string | null
  payload: unknown
  code?: string | null
  errorId?: string | null
}

export type AiWorkspaceStreamStatus = 'connected' | 'disconnected'
export type AiWorkspaceStreamSpecialEvent = 'heartbeat' | 'stream_reset'

export type AiWorkspaceStreamOptions = {
  lastEventId?: string
  onEventId?: (eventId: string) => void
  onStatus?: (status: AiWorkspaceStreamStatus) => void
  onSpecialEvent?: (event: AiWorkspaceStreamSpecialEvent) => void
}

export type AiWorkspaceFile = {
  path: string
  type: 'file' | 'dir' | (string & {})
  size: number
  updated_at: string
  upload_status?: 'created' | 'overwritten' | 'renamed' | 'skipped' | (string & {})
  uploadStatus?: 'created' | 'overwritten' | 'renamed' | 'skipped' | (string & {})
}

export type AiWorkspaceDetail = {
  project: AiWorkspaceProject
  events: AiWorkspaceEvent[]
  files: AiWorkspaceFile[]
  running: boolean
  activity: AiWorkspaceActivitySnapshot | null
  preview: AiWorkspacePreviewCheckpoint | null
  image_jobs: AiWorkspaceImageJob[] | null
}

export type AiRuntimeAgentConfig = {
  id: string
  name?: string
  capabilities: Array<'chat' | 'image' | (string & {})>
  systemPrompt?: string
  system_prompt?: string
  modelTier?: AiWorkspaceModelTier
  model_tier?: AiWorkspaceModelTier
  imageStylePrompt?: string
  image_style_prompt?: string
}

export type AiRuntimeConfig = {
  name?: string
  capabilities?: Array<'chat' | 'image' | (string & {})>
  systemPrompt?: string
  system_prompt?: string
  modelTier?: AiWorkspaceModelTier
  model_tier?: AiWorkspaceModelTier
  imageStylePrompt?: string
  image_style_prompt?: string
  defaultAgentId?: string
  default_agent_id?: string
  agents?: AiRuntimeAgentConfig[]
}

export type CreateAiWorkspaceInput = {
  title?: string
  description?: string
  ai_enabled?: boolean
  aiEnabled?: boolean
  workspace_kind?: AiWorkspaceKind
  workspaceKind?: AiWorkspaceKind
  ai_runtime?: AiRuntimeConfig
  aiRuntime?: AiRuntimeConfig
}

export type AiWorkspaceModelOption = {
  tier: AiWorkspaceModelTier
  label: string
  description?: string
  default?: boolean
}

export type AiWorkspaceReasoningOption = {
  effort: AiWorkspaceReasoningEffort
  label: string
  description?: string
  default?: boolean
}

export type AiWorkspaceModelOptionsResponse = {
  options: AiWorkspaceModelOption[]
  default_tier: AiWorkspaceModelTier
  reasoning_options?: AiWorkspaceReasoningOption[]
  default_reasoning_effort?: AiWorkspaceReasoningEffort
  min_charge_lychee: number
  billing_text: string
}

export type SendAiWorkspaceMessageInput = {
  prompt: string
  model_tier?: AiWorkspaceModelTier
  reasoning_effort?: AiWorkspaceReasoningEffort
  mode?: string
  instructions?: string
  constraints?: string
  context_paths?: AiWorkspaceContextPath[]
  contextPaths?: AiWorkspaceContextPath[]
}

export type AiWorkspaceContextPath = {
  path: string
  type?: 'file' | 'directory' | 'dir' | (string & {})
}

export type SendAiWorkspaceMessageResponse = {
  ok: boolean
  run_id: string
  startedAt?: string
  started_at?: string
  model_tier?: AiWorkspaceModelTier
  model_label?: string
  reasoning_effort?: AiWorkspaceReasoningEffort
  reasoning_label?: string
  mode?: string
  resume_mode?: string
  instructions?: string
  constraints?: string
  reserved_lychee?: number
  remaining_lychee_count?: number
}

export type StopAiWorkspaceResponse = {
  stopped: boolean
}

export type UploadAiWorkspaceFilesInput = {
  files: File[]
  paths?: string[]
  target_path?: string
  extract_zip?: boolean
  conflict_strategy?: 'overwrite' | 'rename' | 'skip' | (string & {})
  conflictStrategy?: 'overwrite' | 'rename' | 'skip' | (string & {})
}

export type UploadAiWorkspaceFilesResponse = {
  file_count: number
  total_bytes: number
  files: AiWorkspaceFile[]
}

export type GenerateAiWorkspaceImageInput = {
  request_id?: string
  prompt: string
  size?: string
  quality?: string
  style?: string
  target_path?: string
  filename?: string
}

export type GenerateAiWorkspaceImageResponse = {
  file: AiWorkspaceFile
  optimized_prompt?: string
  prompt_cost_lychee?: number
  image_cost_lychee?: number
  total_cost_lychee?: number
  remaining_lychee_count?: number
  message?: string
}

export type PublishAiWorkspaceInput = {
  title?: string
  description?: string
  gallery_tag?: AiToolGalleryTag
  galleryTag?: AiToolGalleryTag
  category?: AiToolCategory
  visibility?: AiToolVisibility
  entry_path?: string
  source_dir?: string
  cover_path?: string
  allowRemix?: boolean
  allow_remix?: boolean
}

export type PublishAiWorkspaceResponse = {
  post_id?: number
  post_public_id?: string | null
  postPublicId?: string | null
  tool_id: string
  version_id: string
  render_url: string
  gallery_tag?: AiToolGalleryTag | null
  galleryTag?: AiToolGalleryTag | null
  file_count: number
  total_bytes: number
  status: string
  allowRemix?: boolean
  remixAvailable?: boolean
}

export type PublishAiSkillInput = {
  title?: string
  description?: string
  category?: AiSkillCategory
  visibility?: AiToolVisibility
  cover_path?: string
  allowRemix?: boolean
  allow_remix?: boolean
}

export type PublishAiSkillResponse = {
  post_id?: number
  post_public_id?: string | null
  postPublicId?: string | null
  skill_id: string
  version_id: string
  use_url?: string | null
  useUrl?: string | null
  cover_url?: string | null
  file_count: number
  total_bytes: number
  status: string
  allowRemix?: boolean
  remixAvailable?: boolean
}

export type PromptOptimizeResponse = {
  optimizedPrompt: string
  modelTier: 'HIGH' | (string & {})
  modelLabel: string
  costLychee: number
  remainingLycheeCount: number
  message: string
}

export type RemixWorkspaceResponse = {
  workspaceId: string
  workspaceKind: AiWorkspaceKind
  title: string
  remixedFrom: RemixedFrom
}

export type UseAiSkillInput = {
  title?: string
  version_id?: string
  versionId?: string
  force_new?: boolean
  forceNew?: boolean
}

export type MoveAiWorkspaceFileInput = {
  from_path: string
  to_path: string
  overwrite?: boolean
}

export type MoveAiWorkspaceFileResponse = {
  from_path: string
  to_path: string
  overwritten: boolean
  files: AiWorkspaceFile[]
}

export type SaveAiWorkspaceFileInput = {
  path: string
  content: string
  expected_updated_at?: string | null
  expectedUpdatedAt?: string | null
}

export type SaveAiWorkspaceFileResponse = {
  path: string
  size?: number
  updated_at?: string
  files: AiWorkspaceFile[]
}

export type DeleteAiWorkspaceFileResponse = {
  deleted_path: string
  deleted_count: number
  files: AiWorkspaceFile[]
}

export type AiWorkspaceListParams = {
  keyword?: string
  status?: AiWorkspaceStatus
  workspace_kind?: AiWorkspaceKind
  workspaceKind?: AiWorkspaceKind
  page?: number
  size?: number
  sort?: AiWorkspaceSort
}

export type AiToolListParams = {
  gallery_tag?: AiToolGalleryTag
  galleryTag?: AiToolGalleryTag
  category?: AiToolCategory
  page?: number
  size?: number
}

export type AiToolSummary = {
  tool_id: string
  post_id: number
  post_public_id?: string | null
  postPublicId?: string | null
  user_id: number
  title: string
  description: string | null
  category: AiToolCategory
  gallery_tag?: AiToolGalleryTag | null
  galleryTag?: AiToolGalleryTag | null
  cover_url: string | null
  visibility: AiToolVisibility
  active_version_id: string
  latest_version_no: number
  render_url: string
  renderUrl?: string
  created_at: string
  updated_at: string
  totalConsumedTokens?: number | null
  allowRemix?: boolean
  remixAvailable?: boolean
  remixCount?: number
  remixedFrom?: RemixedFrom | null
}

export type AiToolDetail = AiToolSummary & {
  workspace_id?: string | null
  workspaceId?: string | null
  versions?: Array<{
    version_id: string
    version_no: number
    entry_path: string
    source_dir: string
    file_count: number
    total_bytes: number
    created_at: string
  }>
}

export type AiSkillDetail = {
  skill_id: string
  skillId?: string
  post_id?: number | null
  postId?: number | null
  user_id?: number | null
  userId?: number | null
  workspace_id?: string | null
  workspaceId?: string | null
  title: string
  description?: string | null
  category?: AiSkillCategory | null
  cover_url?: string | null
  coverUrl?: string | null
  visibility?: AiToolVisibility | null
  active_version_id?: string | null
  activeVersionId?: string | null
  active_version_no?: number | null
  activeVersionNo?: number | null
  use_url?: string | null
  useUrl?: string | null
  has_readme?: boolean
  hasReadme?: boolean
  readme_path?: string | null
  readmePath?: string | null
  readme_md?: string | null
  readmeMd?: string | null
  file_count?: number
  fileCount?: number
  total_bytes?: number
  totalBytes?: number
  usage_count?: number
  usageCount?: number
  created_at?: string | null
  createdAt?: string | null
  updated_at?: string | null
  updatedAt?: string | null
  totalConsumedTokens?: number | null
  allowRemix?: boolean
  remixAvailable?: boolean
  remixCount?: number
  remixedFrom?: RemixedFrom | null
}

export type AiWorkspaceDownload = {
  blob: Blob
  filename: string
}

export type AiWorkspacePreviewDataRuntime = {
  enabled?: boolean
  mode?: string | null
  tool_id?: string | null
  toolId?: string | null
  workspace_id?: string | null
  workspaceId?: string | null
  reason?: string | null
}

export type AiWorkspacePreviewToken = {
  preview_token: string
  preview_url: string
  expires_in_seconds: number
  expires_at: string
  preview_path?: string
  preview_source_dir?: string
  data_runtime?: AiWorkspacePreviewDataRuntime | null
  dataRuntime?: AiWorkspacePreviewDataRuntime | null
}

export type AiRuntimeResponse = {
  image_url?: string
  imageUrl?: string
  url?: string
  images?: unknown[]
  storage_key?: string
  storageKey?: string
  remainingLycheeCount?: number
  remaining_lychee_count?: number
  [key: string]: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function readStringField(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

function readNullableStringField(record: Record<string, unknown>, ...keys: string[]) {
  const value = readStringField(record, ...keys)
  return value || null
}

function readFiniteNumber(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'number' && Number.isFinite(value)) return value
  }
  return 0
}

type RuntimeImageUploadFile = Blob & { name?: string }

function isRuntimeImageUploadFile(value: unknown): value is RuntimeImageUploadFile {
  return typeof Blob !== 'undefined' && value instanceof Blob
}

function runtimeImageUploadExtension(file: RuntimeImageUploadFile) {
  const rawName = typeof file.name === 'string' ? file.name.trim() : ''
  const nameMatch = rawName.match(/\.(png|jpe?g|webp|gif|avif)$/i)
  if (nameMatch) {
    const extension = nameMatch[1].toLowerCase()
    return extension === 'jpeg' ? 'jpg' : extension
  }
  const mime = typeof file.type === 'string' ? file.type.toLowerCase() : ''
  if (mime.includes('png')) return 'png'
  if (mime.includes('webp')) return 'webp'
  if (mime.includes('gif')) return 'gif'
  if (mime.includes('avif')) return 'avif'
  return 'jpg'
}

function runtimeImageUploadFilename(file: RuntimeImageUploadFile, index: number) {
  const rawName = typeof file.name === 'string' ? file.name.trim() : ''
  if (rawName) return rawName
  return `image-${index + 1}.${runtimeImageUploadExtension(file)}`
}

function runtimeImageFilesFromPayload(payload: Record<string, unknown>) {
  const rawImages = payload.images
  if (rawImages === undefined || rawImages === null) return []
  if (!Array.isArray(rawImages)) throw new Error('图片对象已失效，请重新选择图片后再试')

  return rawImages.slice(0, 3).map((value) => {
    if (!isRuntimeImageUploadFile(value)) throw new Error('图片对象已失效，请重新选择图片后再试')
    if (value.size <= 0) throw new Error('图片内容为空，请重新选择图片')
    return value
  })
}

function appendRuntimeImages(form: FormData, images: RuntimeImageUploadFile[]) {
  images.forEach((file, index) => {
    form.append('images', file, runtimeImageUploadFilename(file, index))
  })
}

function buildRuntimeImageForm(payload: Record<string, unknown>, images: RuntimeImageUploadFile[]) {
  const form = new FormData()
  const requestId = readStringField(payload, 'request_id', 'requestId')
  const agentId = readStringField(payload, 'agent_id', 'agentId')
  const size = readStringField(payload, 'size')
  const quality = readStringField(payload, 'quality')
  if (requestId) form.append('request_id', requestId)
  if (agentId) form.append('agent_id', agentId)
  if (typeof payload.prompt === 'string') form.append('prompt', payload.prompt)
  if (size) form.append('size', size)
  if (quality) form.append('quality', quality)
  appendRuntimeImages(form, images)
  return form
}

function buildRuntimeChatWithImagesForm(payload: Record<string, unknown>, images: RuntimeImageUploadFile[]) {
  const form = new FormData()
  const requestId = readStringField(payload, 'request_id', 'requestId')
  const agentId = readStringField(payload, 'agent_id', 'agentId')
  if (requestId) form.append('request_id', requestId)
  if (agentId) form.append('agent_id', agentId)
  if (typeof payload.prompt === 'string') form.append('prompt', payload.prompt)
  appendRuntimeImages(form, images)
  return form
}

function buildRuntimeChatJson(payload: Record<string, unknown>) {
  const body: Record<string, unknown> = {}
  const requestId = readStringField(payload, 'request_id', 'requestId')
  const agentId = readStringField(payload, 'agent_id', 'agentId')
  if (requestId) body.request_id = requestId
  if (agentId) body.agent_id = agentId
  if (typeof payload.prompt === 'string') body.prompt = payload.prompt
  if (Array.isArray(payload.messages)) body.messages = payload.messages
  return body
}

function hasAnyField(record: Record<string, unknown>, ...keys: string[]) {
  return keys.some((key) => Object.prototype.hasOwnProperty.call(record, key))
}

function readOptionalBooleanField(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'boolean') return value
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase()
      if (normalized === 'true') return true
      if (normalized === 'false') return false
    }
  }
  return undefined
}

function normalizeAiWorkspaceFile(value: unknown): AiWorkspaceFile | null {
  if (!isRecord(value)) return null
  const path = readStringField(value, 'path')
  if (!path) return null
  const rawType = readStringField(value, 'type')
  const type = rawType === 'directory' ? 'dir' : rawType || 'file'
  const size = typeof value.size === 'number' && Number.isFinite(value.size) ? value.size : 0
  return {
    path,
    type,
    size,
    updated_at: readStringField(value, 'updated_at', 'updatedAt') || '',
    upload_status: readStringField(value, 'upload_status', 'uploadStatus') || undefined,
    uploadStatus: readStringField(value, 'uploadStatus', 'upload_status') || undefined,
  }
}

function normalizeAiWorkspaceFiles(value: unknown): AiWorkspaceFile[] {
  if (!Array.isArray(value)) return []
  return value.map(normalizeAiWorkspaceFile).filter((file): file is AiWorkspaceFile => Boolean(file))
}

function normalizePageResponse<T>(payload: unknown, page: number, size: number): PageResponse<T> {
  if (isRecord(payload) && Array.isArray(payload.items)) {
    return {
      items: payload.items as T[],
      page: typeof payload.page === 'number' ? payload.page : page,
      size: typeof payload.size === 'number' ? payload.size : size,
      total_elements: typeof payload.total_elements === 'number' ? payload.total_elements : payload.items.length,
      total_pages: typeof payload.total_pages === 'number' ? payload.total_pages : 1,
      has_next: Boolean(payload.has_next),
    }
  }
  if (Array.isArray(payload)) {
    return {
      items: payload as T[],
      page,
      size,
      total_elements: payload.length,
      total_pages: 1,
      has_next: false,
    }
  }
  return { items: [], page, size, total_elements: 0, total_pages: 0, has_next: false }
}

function normalizeAiWorkspaceSourceSkill(value: unknown): AiWorkspaceSourceSkill | null {
  if (!isRecord(value)) return null
  return {
    skill_id: readNullableStringField(value, 'skill_id', 'skillId'),
    skillId: readNullableStringField(value, 'skillId', 'skill_id'),
    version_id: readNullableStringField(value, 'version_id', 'versionId'),
    versionId: readNullableStringField(value, 'versionId', 'version_id'),
    title: readNullableStringField(value, 'title'),
    description: readNullableStringField(value, 'description'),
    readme_md: readNullableStringField(value, 'readme_md', 'readmeMd'),
    readmeMd: readNullableStringField(value, 'readmeMd', 'readme_md'),
    readme_path: readNullableStringField(value, 'readme_path', 'readmePath'),
    readmePath: readNullableStringField(value, 'readmePath', 'readme_path'),
  }
}

function normalizeAiWorkspaceProject(value: unknown): AiWorkspaceProject | null {
  if (!isRecord(value)) return null
  if (isRecord(value.project)) {
    const nested = normalizeAiWorkspaceProject(value.project)
    if (nested) return nested
  }
  const workspaceId = readStringField(value, 'workspace_id', 'workspaceId', 'id')
  if (!workspaceId) return null
  return {
    workspace_id: workspaceId,
    title: readStringField(value, 'title', 'name', 'nickname') || '未命名工作区',
    description: hasAnyField(value, 'description', 'workspaceDescription')
      ? readNullableStringField(value, 'description', 'workspaceDescription')
      : undefined,
    ai_enabled: readOptionalBooleanField(value, 'ai_enabled', 'aiEnabled'),
    workspace_kind: readStringField(value, 'workspace_kind', 'workspaceKind') || 'CREATION',
    source_skill: normalizeAiWorkspaceSourceSkill(value.source_skill) ?? normalizeAiWorkspaceSourceSkill(value.sourceSkill),
    publication: isRecord(value.publication) ? {
      tool_id: readStringField(value.publication, 'tool_id', 'toolId'),
      post_public_id: readStringField(value.publication, 'post_public_id', 'postPublicId'),
      status: readStringField(value.publication, 'status'),
      can_unpublish: readOptionalBooleanField(value.publication, 'can_unpublish', 'canUnpublish') === true,
    } : null,
    cover_url: readNullableStringField(value, 'cover_url', 'coverUrl'),
    status: readStringField(value, 'status') || 'IDLE',
    codex_thread_id: readNullableStringField(value, 'codex_thread_id', 'codexThreadId'),
    codex_resume_mode: readNullableStringField(value, 'codex_resume_mode', 'codexResumeMode'),
    last_message: readNullableStringField(value, 'last_message', 'lastMessage'),
    created_at: readStringField(value, 'created_at', 'createdAt') || new Date().toISOString(),
    updated_at: readStringField(value, 'updated_at', 'updatedAt') || readStringField(value, 'created_at', 'createdAt') || new Date().toISOString(),
  }
}

function normalizeAiWorkspaceProjectOrThrow(value: unknown): AiWorkspaceProject {
  const project = normalizeAiWorkspaceProject(value)
  if (!project) throw new Error('AI_WORKSPACE_PROJECT_INVALID')
  return project
}

function normalizeAiRuntimeResponse(value: unknown): AiRuntimeResponse {
  if (!isRecord(value)) return {} as AiRuntimeResponse
  return { ...value } as AiRuntimeResponse
}

function workspacePath(workspaceId: string, suffix = '') {
  return `/api/ai-workspaces/${encodeURIComponent(workspaceId)}${suffix}`
}

function buildQuery(params: Record<string, string | number | boolean | null | undefined>) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
  })
  return query.toString()
}

function encodeWorkspaceRelativePath(path: string) {
  return path
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/')
}

function readContentDispositionFilename(header: string | null, fallback: string) {
  if (!header) return fallback
  const utf8Match = header.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].replace(/"/g, ''))
    } catch {
      return utf8Match[1].replace(/"/g, '')
    }
  }
  const match = header.match(/filename="?([^"]+)"?/i)
  return match?.[1]?.trim() || fallback
}

function normalizeWorkspaceEvent(value: unknown, typeHint = 'message'): AiWorkspaceEvent | null {
  if (!isRecord(value)) return null
  const type = typeof value.type === 'string' && value.type ? value.type : typeHint
  const failureEvent = type === 'error' || type === 'run_failed' || type === 'image_failed'
  const payload = isRecord(value.payload) ? value.payload : null
  const directNamedPayload = typeHint !== 'message' && typeof value.type !== 'string' && value.payload === undefined
  const code = failureEvent
    ? normalizeErrorCode(payload?.code ?? value.code, 'AI_WORKSPACE_RUN_FAILED')
    : ''
  const errorId = failureEvent
    ? normalizeErrorId(payload?.errorId ?? payload?.error_id ?? value.errorId ?? value.error_id)
    : null
  const failureMessage = failureEvent
      ? safeUserErrorMessage(
        payload?.message ?? value.message ?? value.text ?? value.label,
        DEFAULT_USER_ERROR_MESSAGE,
      )
    : ''
  return {
    id: typeof value.id === 'string' && value.id ? value.id : null,
    workspace_id: readStringField(value, 'workspace_id', 'workspaceId'),
    at: typeof value.at === 'string' ? value.at : new Date().toISOString(),
    startedAt: readNullableStringField(value, 'startedAt', 'started_at'),
    type,
    label: typeof value.label === 'string' ? value.label : null,
    text: failureEvent ? failureMessage : typeof value.text === 'string' ? value.text : null,
    raw_type: readNullableStringField(value, 'raw_type', 'rawType'),
    payload: failureEvent ? {
      code,
      message: failureMessage,
      errorId,
      retryable: payload?.retryable === true || value.retryable === true,
    } : value.payload ?? (directNamedPayload ? value : null),
    code: code || null,
    errorId,
  }
}

function readSseBlock(block: string): { eventName: string; data: string; eventId: string } | null {
  let eventName = 'message'
  let eventId = ''
  const data: string[] = []
  block.split(/\r?\n/).forEach((line) => {
    if (line.startsWith('id:')) eventId = line.slice(3).trim()
    if (line.startsWith('event:')) eventName = line.slice(6).trim() || eventName
    if (line.startsWith('data:')) data.push(line.slice(5).trimStart())
  })
  const text = data.join('\n').trim()
  if (!eventName && !eventId && (!text || text === '[DONE]')) return null
  return { eventName, data: text, eventId }
}

function parseSseEvent(block: string) {
  const parsed = readSseBlock(block)
  if (!parsed) return null
  return parseSsePayload(parsed)
}

function parseSsePayload(parsed: { eventName: string; data: string; eventId: string }) {
  if (parsed.eventName === 'heartbeat' || parsed.eventName === 'stream_reset') return null
  if (!parsed.data || parsed.data === '[DONE]') return null
  try {
    const event = normalizeWorkspaceEvent(JSON.parse(parsed.data), parsed.eventName)
    return event && !event.id && parsed.eventId ? { ...event, id: parsed.eventId } : event
  } catch {
    const event = normalizeWorkspaceEvent({
      type: parsed.eventName,
      label: parsed.eventName,
      text: parsed.data,
    }, parsed.eventName)
    return event && parsed.eventId ? { ...event, id: parsed.eventId } : event
  }
}

export async function fetchAiWorkspaces(params: AiWorkspaceListParams = {}): Promise<PageResponse<AiWorkspaceProject>> {
  const page = params.page ?? 0
  const size = Math.max(1, Math.min(params.size ?? 20, 50))
  const workspaceKind = params.workspace_kind ?? params.workspaceKind
  const query = buildQuery({
    keyword: params.keyword?.trim(),
    status: params.status,
    workspace_kind: workspaceKind,
    page,
    size,
    sort: params.sort,
  })
  const payload = await apiFetch(`/api/ai-workspaces?${query}`)
  const result = normalizePageResponse<unknown>(payload, page, size)
  return {
    ...result,
    items: result.items
      .map(normalizeAiWorkspaceProject)
      .filter((item): item is AiWorkspaceProject => Boolean(item)),
  }
}

export async function createAiWorkspace(input: CreateAiWorkspaceInput = {}): Promise<AiWorkspaceProject> {
  const aiEnabled = input.ai_enabled ?? input.aiEnabled
  const aiRuntime = input.ai_runtime ?? input.aiRuntime
  const workspaceKind = input.workspace_kind ?? input.workspaceKind
  const payload = await apiFetch('/api/ai-workspaces', {
    method: 'POST',
    body: JSON.stringify({
      title: input.title?.trim() || undefined,
      description: input.description?.trim() || undefined,
      ai_enabled: aiEnabled,
      workspace_kind: workspaceKind,
      ai_runtime: aiRuntime,
    }),
  })
  return normalizeAiWorkspaceProjectOrThrow(payload)
}

export async function updateAiWorkspaceTitle(workspaceId: string, title: string): Promise<AiWorkspaceProject> {
  const payload = await apiFetch(workspacePath(workspaceId), {
    method: 'PATCH',
    body: JSON.stringify({ title: title.trim() }),
  })
  return normalizeAiWorkspaceProjectOrThrow(payload)
}

export async function updateAiWorkspaceAiEnabled(workspaceId: string, enabled: boolean): Promise<AiWorkspaceProject> {
  const payload = await apiFetch(workspacePath(workspaceId), {
    method: 'PATCH',
    body: JSON.stringify({ ai_enabled: enabled }),
  })
  return normalizeAiWorkspaceProjectOrThrow(payload)
}

export async function updateAiWorkspaceDescription(workspaceId: string, description: string): Promise<AiWorkspaceProject> {
  const payload = await apiFetch(workspacePath(workspaceId, '/description'), {
    method: 'PATCH',
    body: JSON.stringify({ description: description.trim() }),
  })
  return normalizeAiWorkspaceProjectOrThrow(payload)
}

export async function deleteAiWorkspace(workspaceId: string): Promise<void> {
  await apiFetch(workspacePath(workspaceId), { method: 'DELETE' })
}

export async function fetchAiWorkspaceModelOptions(): Promise<AiWorkspaceModelOptionsResponse> {
  const payload = (await apiFetch('/api/ai-workspaces/model-options')) as Partial<AiWorkspaceModelOptionsResponse>
  const options = Array.isArray(payload.options) ? payload.options : []
  return {
    options,
    default_tier: payload.default_tier || options.find((item) => item.default)?.tier || 'MEDIUM',
    reasoning_options: Array.isArray(payload.reasoning_options) ? payload.reasoning_options : undefined,
    default_reasoning_effort: payload.default_reasoning_effort,
    min_charge_lychee: typeof payload.min_charge_lychee === 'number' ? payload.min_charge_lychee : 1,
    billing_text: typeof payload.billing_text === 'string' ? payload.billing_text : '',
  }
}

export async function fetchAiWorkspace(workspaceId: string): Promise<AiWorkspaceDetail> {
  const [payload, imageJobs] = await Promise.all([
    apiFetch(workspacePath(workspaceId)) as Promise<Partial<AiWorkspaceDetail>>,
    fetchAiWorkspaceImageJobs(workspaceId).catch(() => null),
  ])
  return {
    project: normalizeAiWorkspaceProjectOrThrow(payload.project),
    events: Array.isArray(payload.events)
      ? payload.events.map((event) => normalizeWorkspaceEvent(event)).filter((event): event is AiWorkspaceEvent => Boolean(event))
      : [],
    files: normalizeAiWorkspaceFiles(payload.files),
    running: Boolean(payload.running),
    activity: normalizeAiWorkspaceActivity(payload.activity),
    preview: normalizeAiWorkspacePreviewCheckpoint(payload.preview),
    image_jobs: imageJobs,
  }
}

export async function fetchAiWorkspaceImageJobs(workspaceId: string): Promise<AiWorkspaceImageJob[]> {
  const payload = await apiFetch(workspacePath(workspaceId, '/image-jobs'))
  return Array.isArray(payload)
    ? payload.map(normalizeAiWorkspaceImageJob).filter((item): item is AiWorkspaceImageJob => Boolean(item))
    : []
}

export async function sendAiWorkspaceMessage(
  workspaceId: string,
  input: string | SendAiWorkspaceMessageInput,
): Promise<SendAiWorkspaceMessageResponse> {
  const payload: SendAiWorkspaceMessageInput = typeof input === 'string' ? { prompt: input } : input
  return (await apiFetch(workspacePath(workspaceId, '/messages'), {
    method: 'POST',
    body: JSON.stringify({
      prompt: payload.prompt,
      model_tier: payload.model_tier || undefined,
      reasoning_effort: payload.reasoning_effort || undefined,
      mode: payload.mode?.trim() || undefined,
      instructions: payload.instructions?.trim() || undefined,
      constraints: payload.constraints?.trim() || undefined,
      context_paths: payload.context_paths ?? payload.contextPaths ?? undefined,
    }),
  })) as SendAiWorkspaceMessageResponse
}

export async function stopAiWorkspace(workspaceId: string): Promise<StopAiWorkspaceResponse> {
  return (await apiFetch(workspacePath(workspaceId, '/stop'), { method: 'POST' })) as StopAiWorkspaceResponse
}

export async function uploadAiWorkspaceFiles(
  workspaceId: string,
  input: UploadAiWorkspaceFilesInput,
): Promise<UploadAiWorkspaceFilesResponse> {
  const data = new FormData()
  input.files.forEach((file) => data.append('files', file))
  input.paths?.forEach((path) => data.append('paths', path))
  if (input.target_path !== undefined) data.append('target_path', input.target_path)
  if (input.extract_zip !== undefined) data.append('extract_zip', String(input.extract_zip))
  const conflictStrategy = input.conflict_strategy ?? input.conflictStrategy
  if (conflictStrategy !== undefined) data.append('conflict_strategy', conflictStrategy)
  const payload = await apiFetch(workspacePath(workspaceId, '/uploads'), {
    method: 'POST',
    body: data,
  }) as UploadAiWorkspaceFilesResponse
  return { ...payload, files: normalizeAiWorkspaceFiles(payload.files) }
}

export async function generateAiWorkspaceImage(
  workspaceId: string,
  input: GenerateAiWorkspaceImageInput,
): Promise<GenerateAiWorkspaceImageResponse> {
  return (await apiFetch(workspacePath(workspaceId, '/images/generate'), {
    method: 'POST',
    body: JSON.stringify({
      request_id: input.request_id?.trim() || undefined,
      prompt: input.prompt.trim(),
      size: input.size?.trim() || undefined,
      quality: input.quality?.trim() || undefined,
      style: input.style?.trim() || undefined,
      target_path: input.target_path?.trim() || undefined,
      filename: input.filename?.trim() || undefined,
    }),
  })) as GenerateAiWorkspaceImageResponse
}

export async function fetchAiWorkspaceFiles(
  workspaceId: string,
  options: { hidden?: boolean } = {},
): Promise<AiWorkspaceFile[]> {
  const query = buildQuery({ hidden: options.hidden ?? false })
  const payload = await apiFetch(workspacePath(workspaceId, `/files?${query}`))
  return normalizeAiWorkspaceFiles(payload)
}

export async function fetchAiWorkspaceFile(workspaceId: string, path: string): Promise<string> {
  const query = buildQuery({ path })
  const res = await apiRawFetch(workspacePath(workspaceId, `/file?${query}`))
  return res.text()
}

export async function saveAiWorkspaceFile(
  workspaceId: string,
  input: SaveAiWorkspaceFileInput,
): Promise<SaveAiWorkspaceFileResponse> {
  const payload = await apiFetch(workspacePath(workspaceId, '/file'), {
    method: 'PUT',
    body: JSON.stringify({
      path: input.path,
      content: input.content,
      expected_updated_at: input.expected_updated_at ?? input.expectedUpdatedAt ?? undefined,
    }),
  }) as Partial<SaveAiWorkspaceFileResponse>
  return {
    path: payload.path ?? input.path,
    size: typeof payload.size === 'number' ? payload.size : undefined,
    updated_at: payload.updated_at,
    files: normalizeAiWorkspaceFiles(payload.files),
  }
}

export async function deleteAiWorkspaceFile(workspaceId: string, path: string): Promise<DeleteAiWorkspaceFileResponse> {
  const query = buildQuery({ path })
  const payload = await apiFetch(workspacePath(workspaceId, `/file?${query}`), { method: 'DELETE' }) as Partial<DeleteAiWorkspaceFileResponse>
  return {
    deleted_path: payload.deleted_path ?? path,
    deleted_count: typeof payload.deleted_count === 'number' ? payload.deleted_count : 0,
    files: normalizeAiWorkspaceFiles(payload.files),
  }
}

export async function moveAiWorkspaceFile(
  workspaceId: string,
  input: MoveAiWorkspaceFileInput,
): Promise<MoveAiWorkspaceFileResponse> {
  const payload = await apiFetch(workspacePath(workspaceId, '/file/move'), {
    method: 'PATCH',
    body: JSON.stringify({
      from_path: input.from_path,
      to_path: input.to_path,
      overwrite: input.overwrite ?? false,
    }),
  }) as Partial<MoveAiWorkspaceFileResponse>
  return {
    from_path: payload.from_path ?? input.from_path,
    to_path: payload.to_path ?? input.to_path,
    overwritten: Boolean(payload.overwritten),
    files: normalizeAiWorkspaceFiles(payload.files),
  }
}

export function aiWorkspacePreviewPath(workspaceId: string, path = '') {
  const cleanPath = encodeWorkspaceRelativePath(path)
  return workspacePath(workspaceId, cleanPath ? `/preview/${cleanPath}` : '/preview')
}

export async function createAiWorkspacePreviewToken(workspaceId: string): Promise<AiWorkspacePreviewToken> {
  const payload = await apiFetch(workspacePath(workspaceId, '/preview-token'), {
    method: 'POST',
    timeoutMs: 10_000,
  })
  if (!isRecord(payload)) throw new Error('AI_WORKSPACE_PREVIEW_TOKEN_INVALID')
  return {
    preview_token: readStringField(payload, 'preview_token', 'previewToken'),
    preview_url: readStringField(payload, 'preview_url', 'previewUrl'),
    expires_in_seconds: readFiniteNumber(payload, 'expires_in_seconds', 'expiresInSeconds'),
    expires_at: readStringField(payload, 'expires_at', 'expiresAt'),
    preview_path: readStringField(payload, 'preview_path', 'previewPath') || undefined,
    preview_source_dir: readStringField(payload, 'preview_source_dir', 'previewSourceDir') || undefined,
    data_runtime: isRecord(payload.data_runtime) ? payload.data_runtime : isRecord(payload.dataRuntime) ? payload.dataRuntime : null,
  }
}

export async function fetchAiWorkspaceDownload(
  workspaceId: string,
  path: string,
): Promise<AiWorkspaceDownload> {
  const query = buildQuery({ path })
  const res = await apiRawFetch(workspacePath(workspaceId, `/download?${query}`))
  const blob = await res.blob()
  return {
    blob,
    filename: readContentDispositionFilename(res.headers.get('content-disposition'), path.split('/').pop() || 'download'),
  }
}

export async function fetchAiWorkspaceArchive(workspaceId: string): Promise<AiWorkspaceDownload> {
  const res = await apiRawFetch(workspacePath(workspaceId, '/archive.zip'))
  const blob = await res.blob()
  return {
    blob,
    filename: readContentDispositionFilename(res.headers.get('content-disposition'), `${workspaceId}.zip`),
  }
}

export async function publishAiWorkspace(
  workspaceId: string,
  input: PublishAiWorkspaceInput,
): Promise<PublishAiWorkspaceResponse> {
  const response = (await apiFetch(workspacePath(workspaceId, '/publish'), {
    method: 'POST',
    body: JSON.stringify({
      title: input.title?.trim() || undefined,
      description: input.description?.trim() || undefined,
      gallery_tag: input.gallery_tag || input.galleryTag || undefined,
      category: input.category || undefined,
      visibility: input.visibility || undefined,
      entry_path: input.entry_path?.trim() || undefined,
      source_dir: input.source_dir === undefined ? undefined : input.source_dir.trim(),
      cover_path: input.cover_path?.trim() || undefined,
      allowRemix: input.allowRemix ?? input.allow_remix ?? false,
    }),
  })) as PublishAiWorkspaceResponse
  invalidateCreatorWorksCache()
  return response
}

export async function publishAiSkill(
  workspaceId: string,
  input: PublishAiSkillInput,
): Promise<PublishAiSkillResponse> {
  const response = (await apiFetch(workspacePath(workspaceId, '/publish-skill'), {
    method: 'POST',
    body: JSON.stringify({
      title: input.title?.trim() || undefined,
      description: input.description?.trim() || undefined,
      category: input.category || undefined,
      visibility: input.visibility || undefined,
      cover_path: input.cover_path?.trim() || undefined,
      allowRemix: input.allowRemix ?? input.allow_remix ?? false,
    }),
  })) as PublishAiSkillResponse
  invalidateCreatorWorksCache()
  return response
}

export async function fetchAiSkillDetail(skillId: string): Promise<AiSkillDetail> {
  if (!skillId.trim()) throw new Error('AI_SKILL_ID_REQUIRED')
  const payload = await apiFetch(`/api/ai-skills/${encodeURIComponent(skillId.trim())}`)
  if (!isRecord(payload)) throw new Error('AI_SKILL_DETAIL_INVALID')
  const normalized: AiSkillDetail = {
    ...(payload as AiSkillDetail),
    skill_id: readStringField(payload, 'skill_id', 'skillId', 'id'),
    skillId: readStringField(payload, 'skillId', 'skill_id', 'id') || undefined,
    workspace_id: readNullableStringField(payload, 'workspace_id', 'workspaceId'),
    workspaceId: readNullableStringField(payload, 'workspaceId', 'workspace_id'),
    title: readStringField(payload, 'title') || '',
    description: readNullableStringField(payload, 'description'),
    cover_url: readNullableStringField(payload, 'cover_url', 'coverUrl'),
    coverUrl: readNullableStringField(payload, 'coverUrl', 'cover_url'),
    active_version_id: readNullableStringField(payload, 'active_version_id', 'activeVersionId'),
    activeVersionId: readNullableStringField(payload, 'activeVersionId', 'active_version_id'),
    use_url: readNullableStringField(payload, 'use_url', 'useUrl'),
    useUrl: readNullableStringField(payload, 'useUrl', 'use_url'),
    readme_path: readNullableStringField(payload, 'readme_path', 'readmePath'),
    readmePath: readNullableStringField(payload, 'readmePath', 'readme_path'),
    readme_md: readNullableStringField(payload, 'readme_md', 'readmeMd'),
    readmeMd: readNullableStringField(payload, 'readmeMd', 'readme_md'),
  }
  if (!normalized.skill_id) throw new Error('AI_SKILL_DETAIL_INVALID')
  return normalized
}

export async function optimizeAiWorkspacePrompt(
  workspaceId: string,
  input: { requestId: string; prompt: string },
): Promise<PromptOptimizeResponse> {
  const requestId = input.requestId.trim()
  const prompt = input.prompt.trim()
  if (!requestId) throw new Error('AI_PROMPT_OPTIMIZE_REQUEST_ID_REQUIRED')
  if (!prompt) throw new Error('AI_PROMPT_OPTIMIZE_PROMPT_REQUIRED')
  const payload = await apiFetch(workspacePath(workspaceId, '/prompt/optimize'), {
    method: 'POST',
    // The published contract uses requestId. Some deployed API versions still
    // bind the same field through its snake_case alias, so send both names with
    // one value. This keeps idempotency intact and avoids a second paid request.
    body: JSON.stringify({ requestId, request_id: requestId, prompt }),
  })
  if (!isRecord(payload)) throw new Error('AI_PROMPT_OPTIMIZE_RESPONSE_INVALID')
  const optimizedPrompt = readStringField(payload, 'optimizedPrompt', 'optimized_prompt')
  if (!optimizedPrompt) throw new Error('AI_PROMPT_OPTIMIZE_RESPONSE_INVALID')
  return {
    optimizedPrompt,
    modelTier: (readStringField(payload, 'modelTier', 'model_tier') || 'HIGH') as PromptOptimizeResponse['modelTier'],
    modelLabel: readStringField(payload, 'modelLabel', 'model_label'),
    costLychee: Number(payload.costLychee ?? payload.cost_lychee ?? 0),
    remainingLycheeCount: Number(payload.remainingLycheeCount ?? payload.remaining_lychee_count ?? 0),
    message: readStringField(payload, 'message'),
  }
}

export async function remixAiTool(toolId: string, requestId: string): Promise<RemixWorkspaceResponse> {
  const normalizedRequestId = requestId.trim()
  if (!normalizedRequestId) throw new Error('REMIX_REQUEST_ID_REQUIRED')
  const payload = await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId.trim())}/remix`, {
    method: 'POST',
    body: JSON.stringify({ requestId: normalizedRequestId, request_id: normalizedRequestId }),
  })
  return normalizeRemixWorkspaceResponse(payload)
}

export async function remixAiSkill(skillId: string, requestId: string): Promise<RemixWorkspaceResponse> {
  const normalizedRequestId = requestId.trim()
  if (!normalizedRequestId) throw new Error('REMIX_REQUEST_ID_REQUIRED')
  const payload = await apiFetch(`/api/ai-skills/${encodeURIComponent(skillId.trim())}/remix`, {
    method: 'POST',
    body: JSON.stringify({ requestId: normalizedRequestId, request_id: normalizedRequestId }),
  })
  return normalizeRemixWorkspaceResponse(payload)
}

function normalizeRemixWorkspaceResponse(payload: unknown): RemixWorkspaceResponse {
  if (!isRecord(payload)) throw new Error('REMIX_WORKSPACE_RESPONSE_INVALID')
  const workspaceId = readStringField(payload, 'workspaceId', 'workspace_id')
  if (!workspaceId) throw new Error('REMIX_WORKSPACE_RESPONSE_INVALID')
  const rawSource = payload.remixedFrom ?? payload.remixed_from
  const source = isRecord(rawSource) ? rawSource : {}
  return {
    workspaceId,
    workspaceKind: (readStringField(payload, 'workspaceKind', 'workspace_kind') || 'CREATION') as AiWorkspaceKind,
    title: readStringField(payload, 'title'),
    remixedFrom: {
      workType: readStringField(source, 'workType', 'work_type') || 'AI_TOOL',
      workId: readStringField(source, 'workId', 'work_id'),
      versionId: readStringField(source, 'versionId', 'version_id'),
      title: readStringField(source, 'title'),
      authorUserId: Number(source.authorUserId ?? source.author_user_id ?? 0),
    },
  }
}

export async function useAiSkill(useUrl: string | undefined, input: UseAiSkillInput = {}): Promise<AiWorkspaceProject> {
  if (!useUrl?.trim()) throw new Error('Skill 使用入口不存在')
  const payload = await apiFetch(useUrl.trim(), {
    method: 'POST',
    body: JSON.stringify({
      title: input.title?.trim() || undefined,
      version_id: input.version_id || input.versionId || undefined,
      force_new: input.force_new ?? input.forceNew,
    }),
  })
  return normalizeAiWorkspaceProjectOrThrow(payload)
}

export async function runAiWorkspaceRuntimeChat(workspaceId: string, payload: Record<string, unknown>): Promise<AiRuntimeResponse> {
  const images = runtimeImageFilesFromPayload(payload)
  if (images.length > 0) {
    return normalizeAiRuntimeResponse(await apiFetch(workspacePath(workspaceId, '/runtime/chat'), {
      method: 'POST',
      body: buildRuntimeChatWithImagesForm(payload, images),
    }))
  }
  return normalizeAiRuntimeResponse(await apiFetch(workspacePath(workspaceId, '/runtime/chat'), {
    method: 'POST',
    body: JSON.stringify(buildRuntimeChatJson(payload)),
  }))
}

export async function runAiWorkspaceRuntimeImage(workspaceId: string, payload: Record<string, unknown>): Promise<AiRuntimeResponse> {
  const images = runtimeImageFilesFromPayload(payload)
  return normalizeAiRuntimeResponse(await apiFetch(workspacePath(workspaceId, '/runtime/images'), {
    method: 'POST',
    body: buildRuntimeImageForm(payload, images),
  }))
}

export async function fetchAiTools(params: AiToolListParams = {}): Promise<PageResponse<AiToolSummary>> {
  const page = params.page ?? 0
  const size = Math.max(1, Math.min(params.size ?? 20, 50))
  const query = buildQuery({
    gallery_tag: params.gallery_tag ?? params.galleryTag,
    category: params.category,
    page,
    size,
  })
  const payload = await apiFetch(`/api/ai-tools?${query}`, { auth: 'optional' })
  return normalizePageResponse<AiToolSummary>(payload, page, size)
}

export async function fetchAiToolDetail(toolId: string): Promise<AiToolDetail> {
  const payload = await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}`, { auth: 'optional' })
  if (!isRecord(payload)) throw new Error('AI_TOOL_DETAIL_INVALID')
  return {
    ...(payload as AiToolDetail),
    tool_id: readStringField(payload, 'tool_id', 'toolId', 'id'),
    workspace_id: readNullableStringField(payload, 'workspace_id', 'workspaceId'),
    workspaceId: readNullableStringField(payload, 'workspaceId', 'workspace_id'),
  }
}

export async function deleteAiTool(toolId: string): Promise<void> {
  await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}`, { method: 'DELETE' })
}

export function aiToolAssetPath(toolId: string, versionId: string, path: string) {
  const cleanPath = encodeWorkspaceRelativePath(path)
  return `/api/ai-tools/${encodeURIComponent(toolId)}/versions/${encodeURIComponent(versionId)}/assets/${cleanPath}`
}

export async function runAiToolRuntimeChat(toolId: string, payload: Record<string, unknown>, options: { timeoutMs?: number } = {}): Promise<AiRuntimeResponse> {
  const images = runtimeImageFilesFromPayload(payload)
  if (images.length > 0) {
    return normalizeAiRuntimeResponse(await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}/runtime/chat`, {
      method: 'POST',
      timeoutMs: options.timeoutMs,
      body: buildRuntimeChatWithImagesForm(payload, images),
    }))
  }
  return normalizeAiRuntimeResponse(await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}/runtime/chat`, {
    method: 'POST',
    timeoutMs: options.timeoutMs,
    body: JSON.stringify(buildRuntimeChatJson(payload)),
  }))
}

export async function runAiToolRuntimeImage(toolId: string, payload: Record<string, unknown>, options: { timeoutMs?: number } = {}): Promise<AiRuntimeResponse> {
  const images = runtimeImageFilesFromPayload(payload)
  return normalizeAiRuntimeResponse(await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}/runtime/images`, {
    method: 'POST',
    timeoutMs: options.timeoutMs,
    body: buildRuntimeImageForm(payload, images),
  }))
}

export async function streamAiWorkspace(
  workspaceId: string,
  onEvent: (event: AiWorkspaceEvent) => void,
  options?: AiWorkspaceStreamOptions,
  signal?: AbortSignal,
): Promise<void> {
  const query = buildQuery({ last_event_id: options?.lastEventId })
  const res = await apiRawFetch(workspacePath(workspaceId, `/stream${query ? `?${query}` : ''}`), {
    headers: { Accept: 'text/event-stream' },
    signal,
  })
  options?.onStatus?.('connected')
  if (!res.body) throw new Error('浏览器不支持读取工作区事件流')
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  const handleBlock = (block: string) => {
    const parsed = readSseBlock(block)
    if (!parsed) return
    if (parsed.eventName === 'heartbeat') {
      options?.onSpecialEvent?.('heartbeat')
      return
    }
    if (parsed.eventName === 'stream_reset') {
      options?.onSpecialEvent?.('stream_reset')
      return
    }
    if (parsed.eventId) options?.onEventId?.(parsed.eventId)
    if (!parsed.data || parsed.data === '[DONE]') return
    const event = parseSsePayload(parsed)
    if (event) onEvent(event)
  }
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const blocks = buffer.split(/\r?\n\r?\n/)
      buffer = blocks.pop() ?? ''
      blocks.forEach(handleBlock)
    }
    buffer += decoder.decode()
    if (buffer.trim()) handleBlock(buffer)
  } finally {
    options?.onStatus?.('disconnected')
    reader.releaseLock()
  }
}
