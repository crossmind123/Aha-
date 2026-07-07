import { apiFetch, apiRawFetch, type PageResponse } from './api'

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
export type AiToolGalleryTag = 'AI_TOOL' | 'PROFILE' | 'WEB_GAME' | 'ARTWORK' | 'EXPERIMENT' | (string & {})
export type AiWorkspaceModelTier = 'FAST' | 'MEDIUM' | 'HIGH' | 'ULTRA' | (string & {})
export type AiWorkspaceSort = 'updated_desc' | 'updated_asc' | 'created_desc' | 'created_asc' | 'title_asc' | 'title_desc'
export type AiWorkspaceKind = 'CREATION' | 'SKILL_AUTHORING' | 'SKILL_USAGE' | (string & {})
export type AiSkillCategory = 'ECOMMERCE_IMAGE' | 'WECHAT_LAYOUT' | 'DESIGN_RETOUCH' | 'DOCUMENT_WORKFLOW' | 'DATA_ANALYSIS' | 'OTHER' | (string & {})

export type AiWorkspaceProject = {
  workspace_id: string
  title: string
  description?: string | null
  ai_enabled?: boolean
  workspace_kind?: AiWorkspaceKind
  source_skill?: {
    skill_id?: string | null
    skillId?: string | null
    version_id?: string | null
    versionId?: string | null
    title?: string | null
  } | null
  cover_url: string | null
  status: AiWorkspaceStatus
  codex_thread_id: string | null
  codex_resume_mode: string | null
  last_message: string | null
  created_at: string
  updated_at: string
}

export type AiWorkspaceEvent = {
  id: string
  workspace_id: string
  at: string
  type: string
  label: string
  text: string | null
  raw_type: string | null
  payload: unknown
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
  default?: boolean
}

export type AiWorkspaceModelOptionsResponse = {
  options: AiWorkspaceModelOption[]
  default_tier: AiWorkspaceModelTier
  min_charge_lychee: number
  billing_text: string
}

export type SendAiWorkspaceMessageInput = {
  prompt: string
  model_tier?: AiWorkspaceModelTier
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
  model_tier?: AiWorkspaceModelTier
  model_label?: string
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
}

export type PublishAiSkillInput = {
  title?: string
  description?: string
  category?: AiSkillCategory
  visibility?: AiToolVisibility
  cover_path?: string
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
}

export type UseAiSkillInput = {
  title?: string
  version_id?: string
  versionId?: string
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

export type DeleteAiWorkspaceFileResponse = {
  deleted_path: string
  deleted_count: number
  files: AiWorkspaceFile[]
}

export type AiWorkspaceListParams = {
  keyword?: string
  status?: AiWorkspaceStatus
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
}

export type AiToolDetail = AiToolSummary & {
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

export type AiWorkspaceDownload = {
  blob: Blob
  filename: string
}

export type AiWorkspacePreviewToken = {
  preview_token: string
  preview_url: string
  expires_in_seconds: number
  expires_at: string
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

type RuntimeImageUploadFile = Blob & { name?: string }

function isRuntimeImageUploadFile(value: unknown): value is RuntimeImageUploadFile {
  if (!value || typeof value !== 'object') return false
  if (typeof Blob !== 'undefined' && value instanceof Blob) return true
  const fileLike = value as { arrayBuffer?: unknown; size?: unknown; slice?: unknown; type?: unknown }
  return typeof fileLike.arrayBuffer === 'function'
    && typeof fileLike.slice === 'function'
    && typeof fileLike.size === 'number'
    && typeof fileLike.type === 'string'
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
  return `image-${index + 1}.${runtimeImageUploadExtension(file)}`
}

function runtimeImageUploadBlob(file: RuntimeImageUploadFile) {
  const type = typeof file.type === 'string' && file.type ? file.type : 'application/octet-stream'
  return new Blob([file], { type })
}

function runtimeImageFilesFromPayload(payload: Record<string, unknown>) {
  const rawImages = payload.images
  const images = Array.isArray(rawImages) ? rawImages : rawImages ? [rawImages] : []
  return images.filter(isRuntimeImageUploadFile).slice(0, 3)
}

function runtimeImagePayloadHasFiles(payload: Record<string, unknown>) {
  return runtimeImageFilesFromPayload(payload).length > 0
}

function buildRuntimeImageEditForm(payload: Record<string, unknown>) {
  const form = new FormData()
  const requestId = readStringField(payload, 'request_id', 'requestId')
  const agentId = readStringField(payload, 'agent_id', 'agentId')
  const prompt = readStringField(payload, 'prompt')
  const size = readStringField(payload, 'size')
  const quality = readStringField(payload, 'quality')
  const style = readStringField(payload, 'style')
  if (requestId) form.append('request_id', requestId)
  if (agentId) form.append('agent_id', agentId)
  form.append('prompt', prompt)
  if (size) form.append('size', size)
  if (quality) form.append('quality', quality)
  if (style) form.append('style', style)
  runtimeImageFilesFromPayload(payload).forEach((file, index) => {
    form.append('images', runtimeImageUploadBlob(file), runtimeImageUploadFilename(file, index))
  })
  return form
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
    source_skill: isRecord(value.source_skill) ? value.source_skill : isRecord(value.sourceSkill) ? value.sourceSkill : null,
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
  const response: AiRuntimeResponse = { ...value }
  const imageUrl = readStringField(response, 'image_url', 'imageUrl', 'url')
  if (imageUrl) {
    response.image_url = response.image_url || imageUrl
    response.imageUrl = response.imageUrl || imageUrl
    response.url = response.url || imageUrl
    if (!Array.isArray(response.images)) {
      response.images = [{
        url: imageUrl,
        imageUrl,
        image_url: imageUrl,
        storageKey: response.storageKey ?? response.storage_key,
        storage_key: response.storage_key ?? response.storageKey,
      }]
    }
  }
  const storageKey = readStringField(response, 'storage_key', 'storageKey')
  if (storageKey) {
    response.storage_key = response.storage_key || storageKey
    response.storageKey = response.storageKey || storageKey
  }
  const remaining = response.remainingLycheeCount ?? response.remaining_lychee_count
  if (typeof remaining === 'number' && Number.isFinite(remaining)) {
    response.remainingLycheeCount = remaining
    response.remaining_lychee_count = remaining
  }
  return response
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
  return {
    id: typeof value.id === 'string' && value.id ? value.id : `${type}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    workspace_id: typeof value.workspace_id === 'string' ? value.workspace_id : '',
    at: typeof value.at === 'string' ? value.at : new Date().toISOString(),
    type,
    label: typeof value.label === 'string' ? value.label : type,
    text: typeof value.text === 'string' ? value.text : null,
    raw_type: typeof value.raw_type === 'string' ? value.raw_type : null,
    payload: value.payload ?? null,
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
    return normalizeWorkspaceEvent(JSON.parse(parsed.data), parsed.eventName)
  } catch {
    return normalizeWorkspaceEvent({
      type: parsed.eventName,
      label: parsed.eventName,
      text: parsed.data,
    }, parsed.eventName)
  }
}

export async function fetchAiWorkspaces(params: AiWorkspaceListParams = {}): Promise<PageResponse<AiWorkspaceProject>> {
  const page = params.page ?? 0
  const size = Math.max(1, Math.min(params.size ?? 20, 50))
  const query = buildQuery({
    keyword: params.keyword?.trim(),
    status: params.status,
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
    default_tier: payload.default_tier || options.find((item) => item.default)?.tier || 'FAST',
    min_charge_lychee: typeof payload.min_charge_lychee === 'number' ? payload.min_charge_lychee : 1,
    billing_text: typeof payload.billing_text === 'string' ? payload.billing_text : '',
  }
}

export async function fetchAiWorkspace(workspaceId: string): Promise<AiWorkspaceDetail> {
  const payload = (await apiFetch(workspacePath(workspaceId))) as Partial<AiWorkspaceDetail>
  return {
    project: normalizeAiWorkspaceProjectOrThrow(payload.project),
    events: Array.isArray(payload.events) ? payload.events : [],
    files: normalizeAiWorkspaceFiles(payload.files),
    running: Boolean(payload.running),
  }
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
  return (await apiFetch(workspacePath(workspaceId, '/preview-token'), {
    method: 'POST',
    timeoutMs: 10_000,
  })) as AiWorkspacePreviewToken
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
  return (await apiFetch(workspacePath(workspaceId, '/publish'), {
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
    }),
  })) as PublishAiWorkspaceResponse
}

export async function publishAiSkill(
  workspaceId: string,
  input: PublishAiSkillInput,
): Promise<PublishAiSkillResponse> {
  return (await apiFetch(workspacePath(workspaceId, '/publish-skill'), {
    method: 'POST',
    body: JSON.stringify({
      title: input.title?.trim() || undefined,
      description: input.description?.trim() || undefined,
      category: input.category || undefined,
      visibility: input.visibility || undefined,
      cover_path: input.cover_path?.trim() || undefined,
    }),
  })) as PublishAiSkillResponse
}

export async function useAiSkill(useUrl: string | undefined, input: UseAiSkillInput = {}): Promise<AiWorkspaceProject> {
  if (!useUrl?.trim()) throw new Error('Skill 使用入口不存在')
  const payload = await apiFetch(useUrl.trim(), {
    method: 'POST',
    body: JSON.stringify({
      title: input.title?.trim() || undefined,
      version_id: input.version_id || input.versionId || undefined,
    }),
  })
  return normalizeAiWorkspaceProjectOrThrow(payload)
}

export async function runAiWorkspaceRuntimeChat(workspaceId: string, payload: Record<string, unknown>): Promise<AiRuntimeResponse> {
  return normalizeAiRuntimeResponse(await apiFetch(workspacePath(workspaceId, '/runtime/chat'), {
    method: 'POST',
    body: JSON.stringify(payload),
  }))
}

export async function runAiWorkspaceRuntimeImage(workspaceId: string, payload: Record<string, unknown>): Promise<AiRuntimeResponse> {
  if (runtimeImagePayloadHasFiles(payload)) {
    return normalizeAiRuntimeResponse(await apiFetch(workspacePath(workspaceId, '/runtime/images/edit'), {
      method: 'POST',
      body: buildRuntimeImageEditForm(payload),
    }))
  }
  return normalizeAiRuntimeResponse(await apiFetch(workspacePath(workspaceId, '/runtime/images/generate'), {
    method: 'POST',
    body: JSON.stringify(payload),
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
  return (await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}`, { auth: 'optional' })) as AiToolDetail
}

export async function deleteAiTool(toolId: string): Promise<void> {
  await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}`, { method: 'DELETE' })
}

export function aiToolAssetPath(toolId: string, versionId: string, path: string) {
  const cleanPath = encodeWorkspaceRelativePath(path)
  return `/api/ai-tools/${encodeURIComponent(toolId)}/versions/${encodeURIComponent(versionId)}/assets/${cleanPath}`
}

export async function runAiToolRuntimeChat(toolId: string, payload: Record<string, unknown>): Promise<AiRuntimeResponse> {
  return normalizeAiRuntimeResponse(await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}/runtime/chat`, {
    method: 'POST',
    body: JSON.stringify(payload),
  }))
}

export async function runAiToolRuntimeImage(toolId: string, payload: Record<string, unknown>): Promise<AiRuntimeResponse> {
  if (runtimeImagePayloadHasFiles(payload)) {
    return normalizeAiRuntimeResponse(await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}/runtime/images/edit`, {
      method: 'POST',
      body: buildRuntimeImageEditForm(payload),
    }))
  }
  return normalizeAiRuntimeResponse(await apiFetch(`/api/ai-tools/${encodeURIComponent(toolId)}/runtime/images/generate`, {
    method: 'POST',
    body: JSON.stringify(payload),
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
