import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ClipboardEvent as ReactClipboardEvent, type CSSProperties, type DragEvent as ReactDragEvent, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowUp,
  BookOpen,
  BrainCircuit,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileArchive,
  FileText,
  FolderOpen,
  Globe,
  GlobeLock,
  ImagePlus,
  Loader2,
  Lock,
  Maximize2,
  MessageCircle,
  Plus,
  RefreshCw,
  Sparkles,
  Terminal,
  Upload,
  X,
} from 'lucide-react'
import { useMobileWorkspaceChrome } from './useMobileWorkspaceChrome'
import {
  WorkspaceStarterCards,
  type WorkspaceStarterOption,
} from './WorkspaceStarterCards'
import {
  ACCOUNT_BALANCE_CHANGED_EVENT,
  fetchMe,
  normalizeBackendDocumentUrl,
  type UserMe,
} from '../../lib/api'
import {
  aiWorkspacePreviewPath,
  createAiWorkspacePreviewToken,
  createAiWorkspace,
  deleteAiWorkspaceFile,
  fetchAiWorkspace,
  fetchAiWorkspaceArchive,
  fetchAiWorkspaceDownload,
  fetchAiWorkspaceFile,
  fetchAiWorkspaceFiles,
  fetchAiWorkspaceModelOptions,
  fetchAiSkillDetail,
  generateAiWorkspaceImage,
  moveAiWorkspaceFile,
  optimizeAiWorkspacePrompt,
  publishAiWorkspace,
  publishAiSkill,
  runAiWorkspaceRuntimeChat,
  runAiWorkspaceRuntimeImage,
  saveAiWorkspaceFile,
  sendAiWorkspaceMessage,
  stopAiWorkspace,
  uploadAiWorkspaceFiles,
  updateAiWorkspaceDescription,
  updateAiWorkspaceTitle,
  type AiSkillCategory,
  type AiToolGalleryTag,
  type AiToolVisibility,
  type AiWorkspaceModelOptionsResponse,
  type AiWorkspaceModelTier,
  type AiWorkspaceReasoningEffort,
  type AiWorkspaceReasoningOption,
  type AiWorkspaceEvent,
  type AiWorkspaceFile,
  type AiWorkspaceContextPath,
  type AiWorkspacePreviewDataRuntime,
  type AiWorkspacePreviewToken,
  type AiWorkspaceProject,
  type AiSkillDetail,
  type PublishAiSkillResponse,
  type PublishAiWorkspaceResponse,
} from '../../lib/aiWorkspaceApi'
import {
  bindLycheeAiRuntimeBridge,
  isLycheeRuntimeAuthError,
  installLycheeRuntimeApi,
  lycheeRuntimePayloadWithRequestId,
  lycheeRuntimeRemainingBalance,
  normalizeLycheeRuntimeError,
  readLycheeRuntimeCapabilities,
  type LycheeRuntimeRequestMessage,
} from '../../lib/aiRuntimeBridge'
import { bindLycheeDbBridge, type DataRuntimeMode } from '../../lib/lycheeDbBridge'
import { DraggableFullscreenExit } from '../../components/DraggableFullscreenExit'
import { UserErrorMeta } from '../../components/UserErrorMeta'
import { getApiErrorCode, getApiErrorStatus, toUserError, type UserError } from '../../lib/userError'
import { AiImageGenerationStatus, type AiImageGenerationStatusState } from './AiImageGenerationStatus'
import { AiToolCategorySelector } from './AiToolCategorySelector'
import { MobileWorkspaceActivityBubbles, type MobileWorkspaceActivityBubble } from './MobileWorkspaceActivityBubbles'
import {
  createWorkspaceAgentState,
  selectWorkspaceAgentMobileBubbles,
  selectWorkspaceAgentStatus,
  workspaceAgentReducer,
  workspaceAgentRenderKey,
  workspaceAgentStreamId as workspaceStreamId,
  workspaceAgentStreamingEvents,
  workspaceFileActivityFromEvent,
} from './aiWorkspaceAgentState'
import { rememberAiWorkspaceLastEventId, useAiWorkspaceAgentStream } from './useAiWorkspaceAgentStream'
import {
  shouldAttemptAiWorkspacePreviewRefresh,
  useAiWorkspacePreviewSync,
} from './useAiWorkspacePreviewSync'
import { isMissingAiWorkspacePreviewEntry, probeAiWorkspacePreviewEntry } from './aiWorkspacePreviewAvailability'
import aiAppTutorialHtml from './tutorials/ai-app-workbench.html?raw'
import skillTutorialHtml from './tutorials/skills-workbench.html?raw'

type EditorView = 'preview' | 'code' | 'logs' | 'tutorial'
type WorkspaceTutorialSource = 'first-create' | 'manual' | null
type MessageRole = 'user' | 'assistant' | 'system'
type MobileWorkspaceActivityPhase = 'idle' | 'running' | 'waiting-preview' | 'settling' | 'fading' | 'holding'

type WorkspaceSpeechRecognitionResult = {
  isFinal: boolean
  length: number
  [index: number]: { transcript: string }
}

type WorkspaceSpeechRecognition = {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((event: { results: ArrayLike<WorkspaceSpeechRecognitionResult> }) => void) | null
  onerror: ((event: { error?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type WorkspaceSpeechRecognitionConstructor = new () => WorkspaceSpeechRecognition

type CommandStatus = 'running' | 'completed' | 'failed'

type CommandDisplay = {
  id: string
  command: string
  status: CommandStatus
  exitCode: number | null
  output: string
  syntheticId?: boolean
  matchKey?: string
}

type FileEditDisplay = {
  path: string
  lineCount: number | null
}

type ImageResultDisplay = {
  path: string
  size: number | null
  updatedAt: string
  previewUrl?: string
}

type ImagePreviewState = {
  src: string
  image: ImageResultDisplay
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

type ImagePreviewAnchor = {
  rect: ImagePreviewState['rect']
  naturalWidth: number
  naturalHeight: number
}

type MessageThreadItem = {
  kind: 'message'
  id: string
  role: MessageRole
  body: string
  at: string
  eventType?: string
  completed?: boolean
  attachments?: ImageResultDisplay[]
  errorId?: string | null
}

type CommandThreadItem = {
  kind: 'commands'
  id: string
  collapsed: boolean
  commands: CommandDisplay[]
}

type FileThreadItem = {
  kind: 'files'
  id: string
  collapsed: boolean
  files: FileEditDisplay[]
}

type ImageThreadItem = {
  kind: 'images'
  id: string
  images: ImageResultDisplay[]
}

type RunningStatusThreadItem = {
  kind: 'running-status'
  id: string
  mode: 'thinking' | 'image' | 'file' | 'progress' | 'error'
  label: string
  files?: FileEditDisplay[]
  active?: boolean
  imageState?: AiImageGenerationStatusState
}

type FileActivityPhase = 'started' | 'updated' | 'completed' | 'failed' | 'observed'
type FileActivitySource = 'APP_SERVER' | 'FILESYSTEM'

type CurrentFileActivity = {
  id: string
  streamId: string
  text: string
  action: string
  phase: FileActivityPhase
  source: FileActivitySource
  paths: string[]
  total: number
  at: string
}

type CurrentImageActivity = {
  id: string
  status: 'generating' | 'completed' | 'failed'
  text: string
  path: string
  at: string
}

type ProcessThreadItem = MessageThreadItem | CommandThreadItem | FileThreadItem

type SummaryThreadItem = {
  kind: 'summary'
  id: string
  title: string
  children: ProcessThreadItem[]
  commandCount: number
  fileCount: number
  open?: boolean
}

type ThreadItem = ProcessThreadItem | SummaryThreadItem | ImageThreadItem | RunningStatusThreadItem

type LogMessageItem = {
  kind: 'message'
  id: string
  title: string
  body: string
  tone: 'assistant' | 'user' | 'progress' | 'success' | 'error' | 'system'
}

type LogCommandItem = {
  kind: 'command'
  id: string
  command: CommandDisplay
}

type LogFilesItem = {
  kind: 'files'
  id: string
  files: FileEditDisplay[]
}

type LogItem = LogMessageItem | LogCommandItem | LogFilesItem

type PublishForm = {
  title: string
  description: string
  galleryTag: AiToolGalleryTag | ''
  skillCategory: AiSkillCategory | ''
  visibility: AiToolVisibility | ''
  allowRemix: boolean
  allowStateSharing: boolean
  sourceDir?: string
  entryPath?: string
}

type ImageGenerateForm = {
  prompt: string
  style: string
  targetPath: string
  filename: string
}

type PublishCoverDraft = {
  file?: File
  previewUrl: string
  source: 'local' | 'existing' | 'workspace'
  path?: string
}

type ComposeImageDraft = {
  id: string
  file: File
  previewUrl: string
}

type FileContextMenuState = {
  path: string
  x: number
  y: number
  mode: 'actions' | 'rename' | 'delete'
  renameValue: string
}

type WorkspaceDownloadCacheEntry = {
  blob: Blob
  filename: string
  previewUrl?: string
}

type ImagePreviewLocalCacheEntry = {
  savedAt: number
  workspaceId: string
  path: string
  size: number | null
  updatedAt: string
  dataUrl: string
}

type FileTreeRow = {
  file: AiWorkspaceFile
  depth: number
  label: string
  hasChildren: boolean
  collapsed: boolean
}

type FileTreeNode = {
  file: AiWorkspaceFile
  children: FileTreeNode[]
  childPaths: Set<string>
}

type PreviewRefreshMode = 'immediate' | 'queued' | 'token'

const terminalEventTypes = new Set(['run_complete', 'run_failed', 'stopped'])
const visibleMessageTypes = new Set([
  'system',
  'user',
  'codex',
  'codex_delta',
  'reasoning_delta',
  'reasoning_complete',
  'tool_complete',
  'tool_failed',
  'image_complete',
  'image_failed',
  'image_view',
  'run_failed',
  'error',
  'stopped',
])
const workspaceDeltaEventTypes = new Set(['codex_delta', 'reasoning_delta', 'command_delta', 'run_progress_delta'])
const workspaceLifecycleMessageLabels: Record<string, string> = {
  tool_start: '正在使用工具',
  tool_complete: '工具调用完成',
  tool_failed: '工具调用失败',
  image_start: '正在处理图片',
  image_complete: '图片处理完成',
  image_failed: '图片处理失败',
  image_view: '已查看图片',
}
const textFilePattern = /\.(html?|css|m?js|json|txt|csv|svg|mdx?|xml|yml|yaml)$/i
const imageFilePattern = /\.(png|jpe?g|webp|gif|avif|svg)$/i
const staticToolMode = 'static-tool'
const staticToolConstraints = '只生成静态前端文件，不要创建后端服务。'
const defaultImageUploadTargetPath = 'assets/uploads'
const defaultImageGenerateTargetPath = 'assets/generated'
const defaultCoverUploadTargetPath = 'assets/covers'
const composeImageMaxCount = 9
const reasoningEffortLocalStoragePrefix = 'aha:ai-workspace-reasoning-effort-v2:'
const fixedWorkspaceModelTier: AiWorkspaceModelTier = 'ULTRA'
const imagePreviewLocalStoragePrefix = 'aha:ai-workspace-image-preview:'
const publishFormLocalStoragePrefix = 'aha:ai-workspace-publish-form:'
const publishFormCacheMaxAgeMs = 24 * 60 * 60 * 1000
const imagePreviewCacheMaxAgeMs = 7 * 24 * 60 * 60 * 1000
const imagePreviewCacheMaxEntries = 24
const imagePreviewCacheMaxChars = 8_000_000
const skillReadmePath = 'skills/README.md'
const imagePreviewInflight = new Map<string, Promise<string>>()
const imagePreviewUrlCache = new Map<string, { url: string; expiresAtMs: number; size: number | null }>()
const imagePreviewLoadTimeoutMs = 12_000
const previewTokenInflight = new Map<string, Promise<AiWorkspacePreviewToken>>()
const previewTokenCache = new Map<string, {
  token: string
  expiresAtMs: number
  dataRuntime: AiWorkspacePreviewDataRuntime | null
}>()
const previewTokenRenewBeforeMs = 5 * 60 * 1000
const previewTokenRenewRetryMs = 60 * 1000
const previewInvalidReloadCooldownMs = 15_000
const mobileActivityPreferenceKey = 'aha:ai-workspace:mobile-activity-enabled'
const mobileActivitySettleDurationMs = 4_000
const mobileActivityFadeDurationMs = 280
const visibilityOptions: Array<{ value: AiToolVisibility; label: string; icon: typeof Lock }> = [
  { value: 'PRIVATE', label: '私有', icon: Lock },
  { value: 'UNLISTED', label: '不进广场', icon: GlobeLock },
  { value: 'PUBLIC', label: '公开', icon: Globe },
]

const aiAppStarterOptions: WorkspaceStarterOption[] = [
  {
    id: 'fitness-app',
    label: '做一个记录健身训练数据的应用',
    prompt: '请帮我设计并开发一个记录健身训练数据的网页应用。需要包含训练计划、动作记录（组数、次数、重量）、训练日历、历史记录和数据趋势图表；支持新增、编辑与删除训练记录，并提供清晰的空状态和完整示例数据。整体采用简洁专业的运动风格，优先保证桌面端体验，所有按钮与交互都需要可以实际使用。',
    kind: 'app',
  },
  {
    id: 'tank-game',
    label: '做一个坦克大战，支持双人游玩',
    prompt: '请帮我设计并开发一个俯视角像素风坦克大战网页游戏，支持两名玩家使用同一键盘游玩。玩家一使用 WASD 移动、空格键射击，玩家二使用方向键移动、Enter 键射击；游戏需要包含可破坏砖墙、不可破坏障碍、生命值、得分、胜负判定、重新开始和操作说明。整体采用复古街机像素风，并确保双人控制、碰撞检测、炮弹攻击和完整游戏循环都可以实际运行。',
    kind: 'game',
  },
  {
    id: 'personal-portfolio',
    label: '制作炫酷高级的个人作品展示主页',
    prompt: '请帮我设计并开发一个炫酷高级的个人作品展示网站。首页需要包含个人介绍、核心能力、精选项目、个人经历和联系方式；项目卡片需要展示封面、项目简介、个人职责、技术栈与成果，并支持打开完整项目详情。视觉采用高级暗色风格、克制的动态光效和流畅的页面过渡，排版精致、信息层级清楚，所有导航与交互都需要可以实际使用，并填充完整示例内容。',
    kind: 'portfolio',
  },
]

const skillAuthoringStarterOptions: WorkspaceStarterOption[] = [
  {
    id: 'skill-idea',
    label: '我有一个 Skill 想法，帮我做出来',
    prompt: '我有一个 Skill 想法，请帮我把它做成可以反复使用的 Skill。\n\n1. 我希望 AI 帮我完成：【请填写】\n2. 每次使用时，我会提供：【请填写】\n3. 我希望 AI 最终交付：【请填写】',
    kind: 'skill',
  },
  {
    id: 'work-method',
    label: '把我的工作方法做成 Skill',
    prompt: '请帮我把一套已有的工作方法整理成可以反复调用的 Skill。\n\n1. 这套方法主要用于：【请填写】\n2. 我通常按照这些步骤执行：【请填写】\n3. 执行时必须遵守的标准是：【请填写】',
    kind: 'method',
  },
]

const skillCategoryOptions: Array<{ value: AiSkillCategory; label: string }> = [
  { value: 'ECOMMERCE_IMAGE', label: '电商出图' },
  { value: 'WECHAT_LAYOUT', label: '公众号排版' },
  { value: 'DESIGN_RETOUCH', label: '设计修图' },
  { value: 'DOCUMENT_WORKFLOW', label: '文档工作流' },
  { value: 'DATA_ANALYSIS', label: '数据分析' },
  { value: 'OTHER', label: '其他' },
]

function projectEditorHref(workspaceId: string) {
  return `/create/projects/${encodeURIComponent(workspaceId)}/editor`
}

function publishCoverSignature(cover: PublishCoverDraft | null) {
  if (!cover) return ''
  if (cover.source === 'local' && cover.file) return `local:${cover.file.name}:${cover.file.size}:${cover.file.lastModified}`
  if (cover.source === 'workspace') return `workspace:${cover.path ?? ''}`
  return `existing:${cover.previewUrl}`
}

function publishFormSignature(workspaceId: string, form: PublishForm, cover: PublishCoverDraft | null) {
  return JSON.stringify({
    workspaceId,
    title: form.title.trim(),
    description: form.description.trim(),
    galleryTag: form.galleryTag,
    skillCategory: form.skillCategory,
    visibility: form.visibility,
    allowRemix: form.allowRemix,
    allowStateSharing: form.allowStateSharing,
    sourceDir: form.sourceDir?.trim() ?? '',
    entryPath: form.entryPath?.trim() ?? '',
    cover: publishCoverSignature(cover),
  })
}

function publishFormLocalStorageKey(workspaceId: string) {
  return `${publishFormLocalStoragePrefix}${encodeURIComponent(workspaceId)}`
}

function readCachedPublishForm(workspaceId: string): Omit<PublishForm, 'sourceDir' | 'entryPath'> | null {
  if (!workspaceId || !canUseLocalStorage()) return null
  try {
    const raw = window.localStorage.getItem(publishFormLocalStorageKey(workspaceId))
    if (!raw) return null
    const value = JSON.parse(raw) as Record<string, unknown>
    const savedAt = typeof value.savedAt === 'number' ? value.savedAt : 0
    if (!savedAt || Date.now() - savedAt >= publishFormCacheMaxAgeMs) {
      window.localStorage.removeItem(publishFormLocalStorageKey(workspaceId))
      return null
    }
    const galleryTag = typeof value.galleryTag === 'string' && value.galleryTag.trim()
      ? value.galleryTag as AiToolGalleryTag
      : ''
    const skillCategory = typeof value.skillCategory === 'string' && skillCategoryOptions.some((option) => option.value === value.skillCategory)
      ? value.skillCategory as AiSkillCategory
      : ''
    const visibility = typeof value.visibility === 'string' && visibilityOptions.some((option) => option.value === value.visibility)
      ? value.visibility as AiToolVisibility
      : ''
    return {
      title: typeof value.title === 'string' ? value.title.slice(0, 120) : '',
      description: typeof value.description === 'string' ? value.description.slice(0, 1000) : '',
      galleryTag,
      skillCategory,
      visibility,
      allowRemix: typeof value.allowRemix === 'boolean' ? value.allowRemix : true,
      allowStateSharing: typeof value.allowStateSharing === 'boolean' ? value.allowStateSharing : false,
    }
  } catch {
    return null
  }
}

function cachePublishForm(workspaceId: string, form: PublishForm) {
  if (!workspaceId || !canUseLocalStorage()) return
  try {
    window.localStorage.setItem(publishFormLocalStorageKey(workspaceId), JSON.stringify({
      title: form.title,
      description: form.description,
      galleryTag: form.galleryTag,
      skillCategory: form.skillCategory,
      visibility: form.visibility,
      allowRemix: form.allowRemix,
      allowStateSharing: form.allowStateSharing,
      savedAt: Date.now(),
    }))
  } catch {
    // 浏览器禁止或空间不足时沿用当前内存状态。
  }
}

function clearExpiredPublishFormCaches() {
  if (!canUseLocalStorage()) return
  const now = Date.now()
  const expiredKeys: string[] = []
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index)
    if (!key?.startsWith(publishFormLocalStoragePrefix)) continue
    try {
      const value = JSON.parse(window.localStorage.getItem(key) ?? '') as Record<string, unknown>
      const savedAt = typeof value.savedAt === 'number' ? value.savedAt : 0
      if (!savedAt || now - savedAt >= publishFormCacheMaxAgeMs) expiredKeys.push(key)
    } catch {
      expiredKeys.push(key)
    }
  }
  expiredKeys.forEach((key) => window.localStorage.removeItem(key))
}

function shouldRevokePublishCoverUrl(cover: PublishCoverDraft | null): cover is PublishCoverDraft & { source: 'local' } {
  return Boolean(cover && cover.source === 'local' && cover.previewUrl.startsWith('blob:'))
}

function titleFromProjectId(projectId: string) {
  if (projectId === 'new') return '新建 AI 工作区'
  return 'AI 工作区'
}

function compact(value: string | null | undefined, max: number) {
  const text = (value ?? '').replace(/\s+/g, ' ').trim()
  return text.length > max ? `${text.slice(0, max)}...` : text
}

function formatLycheeCount(value: number | null) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '--'
  return new Intl.NumberFormat('zh-CN').format(value)
}

function lycheeCountFromUser(user: UserMe | null) {
  return typeof user?.lychee_count === 'number' && Number.isFinite(user.lychee_count) ? user.lychee_count : null
}

function lycheeCountFromBillingPayload(payload: unknown) {
  if (!isRecord(payload)) return null
  const value = payload.remainingLycheeCount ?? payload.remaining_lychee_count
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function preserveText(value: string | null | undefined, max: number) {
  const text = (value ?? '').trim()
  return text.length > max ? `${text.slice(0, max)}...` : text
}

function isRunningStatus(status: string | null | undefined) {
  return (status ?? '').trim().toUpperCase() === 'RUNNING'
}

function workspaceKind(project: AiWorkspaceProject | null) {
  return String(project?.workspace_kind ?? 'CREATION').toUpperCase()
}

function sourceSkillIdFromProject(project: AiWorkspaceProject | null) {
  return (project?.source_skill?.skill_id || project?.source_skill?.skillId || '').trim()
}

function sourceSkillReadmeFromProject(project: AiWorkspaceProject | null) {
  return (project?.source_skill?.readme_md || project?.source_skill?.readmeMd || '').trim()
}

function sourceSkillReadmePathFromProject(project: AiWorkspaceProject | null) {
  return (project?.source_skill?.readme_path || project?.source_skill?.readmePath || 'README.md').trim() || 'README.md'
}

function sourceSkillTitleFromProject(project: AiWorkspaceProject | null) {
  return (project?.source_skill?.title || '').trim()
}

function skillDetailReadme(detail: AiSkillDetail | null) {
  return (detail?.readme_md || detail?.readmeMd || '').trim()
}

function skillDetailReadmePath(detail: AiSkillDetail | null) {
  return (detail?.readme_path || detail?.readmePath || 'README.md').trim() || 'README.md'
}

function skillDetailTitle(detail: AiSkillDetail | null) {
  return (detail?.title || '').trim()
}

function buildMoveTarget(sourcePath: string, targetDirectoryPath: string) {
  const name = cleanProjectPath(sourcePath).split('/').filter(Boolean).pop()
  if (!name) return ''
  const directory = cleanProjectPath(targetDirectoryPath)
  return directory ? `${directory}/${name}` : name
}

function buildRenameTarget(sourcePath: string, newName: string) {
  const cleanName = cleanProjectPath(newName).split('/').filter(Boolean).pop() || ''
  if (!cleanName) return ''
  const parentPath = parentPathFromPath(sourcePath)
  return parentPath ? `${parentPath}/${cleanName}` : cleanName
}

function isPathWithin(path: string, parentPath: string) {
  const cleanPath = cleanProjectPath(path)
  const cleanParent = cleanProjectPath(parentPath)
  return cleanPath === cleanParent || cleanPath.startsWith(`${cleanParent}/`)
}

function terminalStatus(type: string) {
  if (type === 'run_complete') return 'COMPLETED'
  if (type === 'stopped') return 'STOPPED'
  if (type === 'run_failed') return 'FAILED'
  return null
}

function formatFileSize(size: number | null | undefined) {
  const value = size ?? 0
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / 1024 / 1024).toFixed(1)} MB`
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

function isImageFile(file: File) {
  return file.type.startsWith('image/') || imageFilePattern.test(file.name)
}

function isLikelyImagePath(path: string) {
  return imageFilePattern.test(cleanProjectPath(path))
}

function latestWorkspaceCoverFile(files: AiWorkspaceFile[]) {
  const coverDirectory = `${defaultCoverUploadTargetPath.toLowerCase()}/`
  return files
    .filter((file) => (
      file.type === 'file'
      && cleanProjectPath(file.path).toLowerCase().startsWith(coverDirectory)
      && isLikelyImagePath(file.path)
    ))
    .sort((left, right) => {
      const updatedDifference = new Date(right.updated_at).getTime() - new Date(left.updated_at).getTime()
      if (Number.isFinite(updatedDifference) && updatedDifference !== 0) return updatedDifference
      return right.path.localeCompare(left.path, 'zh-CN')
    })[0] ?? null
}

function uploadImageExtension(file: File) {
  const name = file.name.split(/[\\/]/).pop() || ''
  const rawExtension = name.includes('.') ? name.split('.').pop() ?? '' : ''
  const extension = rawExtension.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (extension) return extension.slice(0, 12)
  if (file.type === 'image/jpeg') return 'jpg'
  if (file.type === 'image/webp') return 'webp'
  if (file.type === 'image/gif') return 'gif'
  if (file.type === 'image/svg+xml') return 'svg'
  return 'png'
}

function uploadImageStem(file: File) {
  const name = file.name.split(/[\\/]/).pop() || 'image'
  const dotIndex = name.lastIndexOf('.')
  const rawStem = dotIndex > 0 ? name.slice(0, dotIndex) : name
  const stem = rawStem
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  return stem || 'image'
}

function uniqueWorkspaceImageUploadPaths(files: File[]) {
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14)
  return files.map((file, index) => {
    const id = createWorkspaceRequestId().replace(/[^A-Za-z0-9-]/g, '').slice(0, 12)
    const filename = `${uploadImageStem(file)}-${stamp}-${index + 1}-${id}.${uploadImageExtension(file)}`
    return `${defaultImageUploadTargetPath}/${filename}`
  })
}

function composePromptWithImagePaths(prompt: string, paths: string[]) {
  if (!paths.length) return prompt
  const imageList = paths.map((path, index) => `${index + 1}. ${cleanWorkspaceFilePath(path)}`).join('\n')
  const imageText = `我上传了图片：\n${imageList}`
  return [prompt.trim(), imageText].filter(Boolean).join('\n\n')
}

function userMessageDisplayParts(body: string, attachmentUpdatedAt = '') {
  const markers = ['我上传了图片：', '本次随消息上传的参考图片：']
  const match = markers
    .map((marker) => ({ marker, index: body.indexOf(marker) }))
    .filter((item) => item.index >= 0)
    .sort((left, right) => left.index - right.index)[0]
  if (!match) return { body, attachments: [] as ImageResultDisplay[] }
  const visibleBody = body.slice(0, match.index).trim()
  const attachmentText = body.slice(match.index + match.marker.length)
  const attachments = attachmentText
    .split(/\r?\n/)
    .map((line) => cleanWorkspaceFilePath(line.replace(/^\s*\d+[.)、]?\s*/, '').trim()))
    .filter((path) => path && isLikelyImagePath(path))
    .map((path) => ({ path, size: null, updatedAt: attachmentUpdatedAt }))
  return { body: visibleBody, attachments: uniqueImageResults(attachments) }
}

function workspaceDownloadCachePrefix(workspaceId: string, path: string) {
  return `${workspaceId}:${cleanProjectPath(path)}:`
}

function workspaceDownloadCacheKey(workspaceId: string, path: string, file?: AiWorkspaceFile | null) {
  const size = typeof file?.size === 'number' ? file.size : ''
  const updatedAt = file?.updated_at ?? ''
  return `${workspaceDownloadCachePrefix(workspaceId, path)}${size}:${updatedAt}`
}

function createWorkspaceRequestId() {
  const cryptoApi = typeof globalThis !== 'undefined'
    ? globalThis.crypto as (Crypto & { randomUUID?: () => string }) | undefined
    : undefined
  if (typeof cryptoApi?.randomUUID === 'function') return cryptoApi.randomUUID()
  const bytes = new Uint8Array(16)
  if (cryptoApi) {
    cryptoApi.getRandomValues(bytes)
  } else {
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256)
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, '0'))
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10).join('')}`
}

function dateTimeLabel(value: string | null | undefined) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function messageActionTimeLabel(value: string | null | undefined) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const sameDay = date.getFullYear() === now.getFullYear()
    && date.getMonth() === now.getMonth()
    && date.getDate() === now.getDate()
  return date.toLocaleString('zh-CN', sameDay
    ? { hour: '2-digit', minute: '2-digit' }
    : { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function compactDurationLabel(durationMs: number) {
  const totalSeconds = Math.max(0, Math.floor(durationMs / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return minutes > 0 ? `${minutes}m${seconds}s` : `${seconds}s`
}

function cleanProjectPath(value: string | null | undefined) {
  return (value ?? '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .split('/')
    .filter((part) => part && part !== '.' && part !== '..')
    .join('/')
}

function workspaceUploadLocalPath(file: File) {
  const relativePath = (file as File & { webkitRelativePath?: string }).webkitRelativePath
  return cleanProjectPath(relativePath || file.name)
}

function isIgnoredWorkspaceUploadFile(file: File) {
  const segments = workspaceUploadLocalPath(file).split('/').filter(Boolean)
  return segments.some((segment) => {
    const normalized = segment.toLowerCase()
    return segment.startsWith('.')
      || normalized === 'desktop.ini'
      || normalized === 'thumbs.db'
      || normalized === '__macosx'
  })
}

function sortFiles(files: AiWorkspaceFile[]) {
  return [...files].sort((left, right) => {
    if (left.type !== right.type) return left.type === 'dir' ? -1 : 1
    return left.path.localeCompare(right.path)
  })
}

function fileMapByPath(files: AiWorkspaceFile[]) {
  const map = new Map<string, AiWorkspaceFile>()
  files.forEach((file) => {
    const cleanPath = cleanProjectPath(file.path)
    if (cleanPath) map.set(cleanPath, { ...file, path: cleanPath })
  })
  return map
}

function fileNameFromPath(path: string) {
  const cleanPath = cleanProjectPath(path)
  return cleanPath.split('/').pop() || cleanPath
}

function isHiddenPathPart(part: string) {
  return part.startsWith('.') && part.length > 1
}

function isHiddenWorkspacePath(path: string) {
  return cleanProjectPath(path).split('/').some(isHiddenPathPart)
}

function isProtectedWorkspacePath(path: string) {
  const cleanPath = cleanProjectPath(path)
  const [root] = cleanPath.split('/')
  return isHiddenWorkspacePath(cleanPath)
    || root === 'node_modules'
    || cleanPath === 'AGENTS.md'
    || cleanPath === 'aha-ai.json'
}

function isContextSelectableWorkspaceFile(file: AiWorkspaceFile) {
  return Boolean(cleanProjectPath(file.path)) && !isProtectedWorkspacePath(file.path)
}

function workspaceFileContextType(file: AiWorkspaceFile): AiWorkspaceContextPath['type'] {
  return file.type === 'dir' ? 'directory' : 'file'
}

function workspaceContextToken(file: AiWorkspaceFile) {
  const path = cleanProjectPath(file.path)
  return `@${file.type === 'dir' ? `${path}/` : path}`
}

function isMarkdownWorkspacePath(path: string) {
  return /\.mdx?$/i.test(cleanProjectPath(path))
}

function contextTriggerRange(value: string, caretPosition: number | null | undefined) {
  const caret = Math.max(0, Math.min(caretPosition ?? value.length, value.length))
  const beforeCaret = value.slice(0, caret)
  const match = /(^|\s)@[^\s]*$/.exec(beforeCaret)
  if (!match) return null
  const prefixLength = match[1]?.length ?? 0
  return {
    start: caret - match[0].length + prefixLength,
    end: caret,
  }
}

function contextQuery(value: string, caretPosition: number | null | undefined) {
  const range = contextTriggerRange(value, caretPosition)
  if (!range) return ''
  return value.slice(range.start + 1, range.end).toLowerCase()
}

function hasActiveContextTrigger(value: string, caretPosition: number | null | undefined) {
  return Boolean(contextTriggerRange(value, caretPosition))
}

function contextHighlightParts(value: string, contextPaths: AiWorkspaceContextPath[]) {
  const tokens = [...new Set(contextPaths.map((item) => {
    const path = cleanProjectPath(item.path)
    if (!path) return ''
    return `@${item.type === 'directory' ? `${path}/` : path}`
  }).filter(Boolean))].sort((left, right) => right.length - left.length)

  if (!value || !tokens.length) return [{ text: value, highlighted: false }]

  const matches: Array<{ start: number; end: number }> = []
  for (const token of tokens) {
    let start = value.indexOf(token)
    while (start >= 0) {
      matches.push({ start, end: start + token.length })
      start = value.indexOf(token, start + token.length)
    }
  }
  matches.sort((left, right) => left.start - right.start || right.end - left.end)

  const parts: Array<{ text: string; highlighted: boolean }> = []
  let cursor = 0
  for (const match of matches) {
    if (match.start < cursor) continue
    if (match.start > cursor) parts.push({ text: value.slice(cursor, match.start), highlighted: false })
    parts.push({ text: value.slice(match.start, match.end), highlighted: true })
    cursor = match.end
  }
  if (cursor < value.length) parts.push({ text: value.slice(cursor), highlighted: false })
  return parts
}

function contextFileMatchRank(file: AiWorkspaceFile, query: string) {
  if (!query) return 0
  const path = cleanProjectPath(file.path).toLowerCase()
  const name = fileNameFromPath(path).toLowerCase()
  if (name.startsWith(query)) return 0
  if (path.startsWith(query)) return 1
  if (name.includes(query)) return 2
  if (path.includes(query)) return 3
  return 4
}

function sortContextFiles(files: AiWorkspaceFile[], query: string) {
  return [...files].sort((left, right) => {
    const leftRank = contextFileMatchRank(left, query)
    const rightRank = contextFileMatchRank(right, query)
    if (leftRank !== rightRank) return leftRank - rightRank
    if (left.type !== right.type) return left.type === 'dir' ? -1 : 1
    return left.path.localeCompare(right.path)
  })
}

function parentPathFromPath(path: string) {
  const parts = cleanProjectPath(path).split('/').filter(Boolean)
  if (parts.length <= 1) return ''
  return parts.slice(0, -1).join('/')
}

function buildFileTreeRows(files: AiWorkspaceFile[], collapsedDirs: Set<string>): FileTreeRow[] {
  const nodeMap = new Map<string, FileTreeNode>()
  const roots: FileTreeNode[] = []
  const rootPaths = new Set<string>()

  const linkNode = (parentPath: string, node: FileTreeNode) => {
    const parent = parentPath ? nodeMap.get(parentPath) : null
    const siblings = parent ? parent.children : roots
    const siblingPaths = parent ? parent.childPaths : rootPaths
    if (siblingPaths.has(node.file.path)) return
    siblingPaths.add(node.file.path)
    siblings.push(node)
  }

  const ensureDir = (path: string) => {
    const cleanPath = cleanProjectPath(path)
    if (!cleanPath) return null
    const existing = nodeMap.get(cleanPath)
    if (existing) return existing
    const node: FileTreeNode = {
      file: { path: cleanPath, type: 'dir', size: 0, updated_at: '' },
      children: [],
      childPaths: new Set(),
    }
    nodeMap.set(cleanPath, node)
    linkNode(parentPathFromPath(cleanPath), node)
    return node
  }

  files.forEach((file) => {
    const cleanPath = cleanProjectPath(file.path)
    if (!cleanPath) return
    const parts = cleanPath.split('/')
    for (let index = 1; index < parts.length; index += 1) {
      ensureDir(parts.slice(0, index).join('/'))
    }
    const existing = nodeMap.get(cleanPath)
    if (existing) {
      existing.file = { ...file, path: cleanPath }
    } else {
      const node: FileTreeNode = {
        file: { ...file, path: cleanPath },
        children: [],
        childPaths: new Set(),
      }
      nodeMap.set(cleanPath, node)
      linkNode(parentPathFromPath(cleanPath), node)
    }
  })

  const compareNodes = (left: FileTreeNode, right: FileTreeNode) => {
    if (left.file.type !== right.file.type) return left.file.type === 'dir' ? -1 : 1
    return fileNameFromPath(left.file.path).localeCompare(fileNameFromPath(right.file.path), 'zh-CN')
  }

  const rows: FileTreeRow[] = []
  const walk = (nodes: FileTreeNode[], depth: number) => {
    nodes.sort(compareNodes).forEach((node) => {
      const hasChildren = node.children.length > 0
      const collapsed = node.file.type === 'dir' && collapsedDirs.has(node.file.path)
      rows.push({
        file: node.file,
        depth,
        label: fileNameFromPath(node.file.path),
        hasChildren,
        collapsed,
      })
      if (node.file.type === 'dir' && hasChildren && !collapsed) walk(node.children, depth + 1)
    })
  }

  walk(roots, 0)
  return rows
}

function fileTreeSignature(files: AiWorkspaceFile[]) {
  return sortFiles(files)
    .map((file) => [
      file.type,
      cleanProjectPath(file.path),
      file.size ?? 0,
      file.updated_at ?? '',
    ].join(':'))
    .join('|')
}

function pickPublishEntry(files: AiWorkspaceFile[]) {
  const hasFile = (path: string) => files.some((file) => file.type === 'file' && cleanProjectPath(file.path) === path)
  if (hasFile('dist/index.html')) return { sourceDir: 'dist', entryPath: 'index.html' }
  if (hasFile('build/index.html')) return { sourceDir: 'build', entryPath: 'index.html' }
  return { sourceDir: undefined, entryPath: undefined }
}

function hasSkillReadme(files: AiWorkspaceFile[]) {
  const requiredPath = skillReadmePath.toLowerCase()
  return files.some((file) => file.type === 'file' && cleanProjectPath(file.path).toLowerCase() === requiredPath)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function workspaceRunStartedAt(event: AiWorkspaceEvent) {
  const eventRecord = event as AiWorkspaceEvent & { startedAt?: unknown; started_at?: unknown }
  const payload = isRecord(event.payload) ? event.payload : null
  const run = payload && isRecord(payload.run) ? payload.run : null
  const value = [
    payload?.startedAt,
    payload?.started_at,
    run?.startedAt,
    run?.started_at,
    eventRecord.startedAt,
    eventRecord.started_at,
    event.type === 'run_start' ? event.at : null,
  ].find((candidate) => (
    typeof candidate === 'string'
    && candidate.trim()
    && Number.isFinite(new Date(candidate).getTime())
  ))
  return typeof value === 'string' ? value.trim() : null
}

function isWorkspaceDeltaEvent(event: AiWorkspaceEvent) {
  return workspaceDeltaEventTypes.has(event.type)
}

function workspaceLifecycleDisplayKey(event: AiWorkspaceEvent) {
  if (event.type.startsWith('tool_')) {
    const streamId = workspaceStreamId(event)
    return streamId ? `tool:${streamId}` : ''
  }
  if (!event.type.startsWith('image_') || event.type === 'image_view') return ''
  const payload = isRecord(event.payload) ? event.payload : {}
  const file = isRecord(payload.file) ? payload.file : {}
  const streamId = workspaceStreamId(event)
  const filePath = typeof file.path === 'string' ? cleanWorkspaceFilePath(file.path) : ''
  const targetPath = typeof payload.targetPath === 'string' ? cleanWorkspaceFilePath(payload.targetPath) : ''
  const filename = typeof payload.filename === 'string' ? cleanWorkspaceFilePath(payload.filename) : ''
  const targetFile = cleanWorkspaceFilePath([targetPath, filename].filter(Boolean).join('/'))
  const outputPath = filePath || targetFile
  const identity = streamId && outputPath ? `${streamId}:${outputPath}` : streamId || outputPath
  return identity ? `image:${identity}` : ''
}

function collapseWorkspaceLifecycleEvents(events: AiWorkspaceEvent[]) {
  const latestByKey = new Map<string, number>()
  const hidden = new Set<number>()
  events.forEach((event, index) => {
    const key = workspaceLifecycleDisplayKey(event)
    if (!key) return
    const previousIndex = latestByKey.get(key)
    if (previousIndex !== undefined) hidden.add(previousIndex)
    latestByKey.set(key, index)
  })
  return hidden.size ? events.filter((_, index) => !hidden.has(index)) : events
}

function isRawWorkspaceReasoningEvent(event: AiWorkspaceEvent) {
  if (event.type === 'reasoning_delta' || event.type === 'reasoning_complete') return false
  const type = event.type.toLowerCase()
  const rawType = (event.raw_type ?? '').toLowerCase()
  return type === 'reasoning' || type === 'reasoning_raw' || rawType === 'reasoning' || rawType === 'reasoning_raw'
}

function readPayloadItem(event: AiWorkspaceEvent) {
  if (!isRecord(event.payload)) return null
  const item = event.payload.item
  return isRecord(item) ? item : null
}

function readCommandStatus(eventType: string, status: unknown): CommandStatus {
  const value = typeof status === 'string' ? status.toLowerCase() : ''
  if (eventType === 'command_failed' || value === 'failed') return 'failed'
  if (eventType === 'command_complete' || value === 'completed') return 'completed'
  return 'running'
}

function commandFallbackId(command: string) {
  return `command:${command.replace(/\s+/g, ' ').trim()}`
}

function commandTextParts(text: string | null) {
  const raw = text ?? ''
  const match = raw.match(/\r?\n\r?\n/)
  if (!match || match.index === undefined) return { command: raw.trim(), output: '' }
  const command = raw.slice(0, match.index).trim()
  const output = raw.slice(match.index + match[0].length).replace(/^\r?\n/, '').trimEnd()
  return { command, output }
}

function displayCreditText(text: string) {
  return text.replace(/荔枝/g, '灵感')
}

function commandFromEvent(event: AiWorkspaceEvent): CommandDisplay | null {
  const item = readPayloadItem(event)
  const fallback = commandTextParts(event.text)
  const command = typeof item?.command === 'string' ? item.command : fallback.command
  if (!command.trim()) return null
  const payloadId = typeof item?.id === 'string' && item.id ? item.id : ''
  const matchKey = payloadId || commandFallbackId(command)
  const exitCode = typeof item?.exit_code === 'number' ? item.exit_code : null
  const output = typeof item?.aggregated_output === 'string' ? item.aggregated_output : fallback.output
  return {
    id: payloadId || workspaceAgentRenderKey(event),
    command,
    status: readCommandStatus(event.type, item?.status),
    exitCode,
    output: displayCreditText(output),
    syntheticId: !payloadId,
    matchKey,
  }
}

function findLastRunningCommandIndex(commands: CommandDisplay[], matchKey: string | undefined) {
  if (!matchKey) return -1
  for (let index = commands.length - 1; index >= 0; index -= 1) {
    const command = commands[index]
    if (command.syntheticId && command.status === 'running' && command.matchKey === matchKey) return index
  }
  return -1
}

function findLastRunningLogCommandIndex(items: LogItem[], matchKey: string | undefined) {
  if (!matchKey) return -1
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const item = items[index]
    if (
      item.kind === 'command'
      && item.command.syntheticId
      && item.command.status === 'running'
      && item.command.matchKey === matchKey
    ) {
      return index
    }
  }
  return -1
}

function shortCommandLabel(command: string) {
  const normalized = command.replace(/\s+/g, ' ').trim()
  return compact(normalized, 90)
}

function cleanWorkspaceFilePath(path: string) {
  return cleanProjectPath(path.replace(/^\/?workspace\/?/, ''))
}

function displayWorkspacePath(path: string) {
  return cleanWorkspaceFilePath(path) || path
}

function imageResultFromFile(file: AiWorkspaceFile): ImageResultDisplay | null {
  const path = cleanWorkspaceFilePath(file.path)
  if (!path || !isLikelyImagePath(path)) return null
  return {
    path,
    size: typeof file.size === 'number' && Number.isFinite(file.size) ? file.size : null,
    updatedAt: file.updated_at || '',
  }
}

function imageResultFromRecord(value: Record<string, unknown>): ImageResultDisplay | null {
  const rawPath = [
    value.path,
    value.file_path,
    value.filePath,
    value.output_path,
    value.outputPath,
    value.image_path,
    value.imagePath,
    value.workspace_path,
    value.workspacePath,
    value.relative_path,
    value.relativePath,
    value.asset_path,
    value.assetPath,
    value.generated_path,
    value.generatedPath,
  ].find((item): item is string => typeof item === 'string' && Boolean(item.trim()))
  if (!rawPath) return null
  const path = cleanWorkspaceFilePath(rawPath)
  if (!path || !isLikelyImagePath(path)) return null
  const rawSize = value.size ?? value.bytes ?? value.total_bytes ?? value.totalBytes
  return {
    path,
    size: typeof rawSize === 'number' && Number.isFinite(rawSize) ? rawSize : null,
    updatedAt: typeof value.updated_at === 'string'
      ? value.updated_at
      : typeof value.updatedAt === 'string'
        ? value.updatedAt
        : '',
    previewUrl: typeof value.previewUrl === 'string'
      ? value.previewUrl
      : typeof value.preview_url === 'string'
        ? value.preview_url
        : typeof value.localPreviewUrl === 'string'
          ? value.localPreviewUrl
          : typeof value.local_preview_url === 'string'
            ? value.local_preview_url
            : undefined,
  }
}

function uniqueImageResults(images: ImageResultDisplay[]) {
  const map = new Map<string, ImageResultDisplay>()
  images.forEach((image) => {
    if (!image.path) return
    const current = map.get(image.path)
    map.set(image.path, {
      path: image.path,
      size: image.size ?? current?.size ?? null,
      updatedAt: image.updatedAt || current?.updatedAt || '',
      previewUrl: image.previewUrl || current?.previewUrl || undefined,
    })
  })
  return Array.from(map.values())
}

function imageResultsFromUnknown(value: unknown, depth = 0): ImageResultDisplay[] {
  if (depth > 3) return []
  if (Array.isArray(value)) {
    return uniqueImageResults(value.flatMap((item) => imageResultsFromUnknown(item, depth + 1)))
  }
  if (typeof value === 'string') return imagePathsFromText(value)
  if (!isRecord(value)) return []
  const direct = imageResultFromRecord(value)
  const nestedKeys = ['file', 'image', 'item', 'result', 'response', 'data', 'payload']
  const listKeys = ['files', 'images', 'attachments', 'image_files', 'imageFiles']
  const nested = nestedKeys.flatMap((key) => imageResultsFromUnknown(value[key], depth + 1))
  const listed = listKeys.flatMap((key) => imageResultsFromUnknown(value[key], depth + 1))
  return uniqueImageResults([direct, ...nested, ...listed].filter((item): item is ImageResultDisplay => Boolean(item)))
}

function imagePathsFromText(text: string | null | undefined) {
  const value = text ?? ''
  const paths: ImageResultDisplay[] = []
  const pattern = /(?:\/?workspace\/)?(?:assets|images|img|public|static|output|dist|src)\/[A-Za-z0-9._/-]+\.(?:png|jpe?g|webp|gif|avif|svg)/gi
  let match = pattern.exec(value)
  while (match) {
    const path = cleanWorkspaceFilePath(match[0])
    if (path && isLikelyImagePath(path)) {
      paths.push({ path, size: null, updatedAt: '' })
    }
    match = pattern.exec(value)
  }
  return uniqueImageResults(paths)
}

function imageResultsFromEvent(event: AiWorkspaceEvent) {
  const payloadImages = imageResultsFromUnknown(event.payload)
  const textImages = imagePathsFromText([event.text, event.label].filter(Boolean).join('\n'))
    .map((image) => ({ ...image, updatedAt: event.at }))
  return uniqueImageResults([...payloadImages, ...textImages])
}
function changedImageResultsFromSnapshot(
  previous: Map<string, AiWorkspaceFile> | null,
  next: Map<string, AiWorkspaceFile>,
) {
  if (!previous) return []
  const images: ImageResultDisplay[] = []
  next.forEach((file, path) => {
    const oldFile = previous.get(path)
    const changedFile = !oldFile || oldFile.size !== file.size || oldFile.updated_at !== file.updated_at
    const image = changedFile ? imageResultFromFile(file) : null
    if (image) images.push(image)
  })
  return uniqueImageResults(images)
}

function imageThreadItemFromImages(id: string, images: ImageResultDisplay[]): ImageThreadItem | null {
  const unique = uniqueImageResults(images).sort((left, right) => left.path.localeCompare(right.path, 'zh-CN'))
  return unique.length ? { kind: 'images', id, images: unique } : null
}

function canUseLocalStorage() {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
  } catch {
    return false
  }
}

function reasoningEffortLocalStorageKey(workspaceId: string) {
  return `${reasoningEffortLocalStoragePrefix}${encodeURIComponent(workspaceId)}`
}

function readMobileActivityEnabled() {
  if (typeof window === 'undefined') return true
  try {
    return window.localStorage.getItem(mobileActivityPreferenceKey) !== 'off'
  } catch {
    return true
  }
}

function writeMobileActivityEnabled(enabled: boolean) {
  try {
    window.localStorage.setItem(mobileActivityPreferenceKey, enabled ? 'on' : 'off')
  } catch {
    // The preference is optional when browser storage is unavailable.
  }
}

function readWorkspaceReasoningEffort(workspaceId: string, options: AiWorkspaceReasoningOption[]) {
  if (!workspaceId || !canUseLocalStorage()) return ''
  try {
    const effort = window.localStorage.getItem(reasoningEffortLocalStorageKey(workspaceId))
    if (!effort) return ''
    if (!options.some((option) => option.effort === effort)) {
      window.localStorage.removeItem(reasoningEffortLocalStorageKey(workspaceId))
      return ''
    }
    return effort as AiWorkspaceReasoningEffort
  } catch {
    return ''
  }
}

function writeWorkspaceReasoningEffort(workspaceId: string, effort: AiWorkspaceReasoningEffort | '') {
  if (!workspaceId || !canUseLocalStorage()) return
  try {
    if (effort) window.localStorage.setItem(reasoningEffortLocalStorageKey(workspaceId), effort)
    else window.localStorage.removeItem(reasoningEffortLocalStorageKey(workspaceId))
  } catch {
    // Reasoning selection persistence is best-effort.
  }
}

function visibleReasoningOptions(options: AiWorkspaceReasoningOption[]) {
  const labels: Record<string, string> = {
    LOW: '轻度',
    MEDIUM: '平衡',
    HIGH: '深入',
  }
  return options.map((option) => ({
    ...option,
    label: labels[option.effort] ?? option.label,
  }))
}

function reasoningEffortFromWorkspaceEvents(events: AiWorkspaceEvent[], options: AiWorkspaceReasoningOption[]) {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const payload = events[index].payload
    if (!isRecord(payload)) continue
    const effort = [payload.reasoning_effort, payload.reasoningEffort, payload.effort].find((value): value is string => (
      typeof value === 'string' && options.some((option) => option.effort === value)
    ))
    if (effort) return effort as AiWorkspaceReasoningEffort
  }
  return ''
}

function reasoningEffortFromWorkspaceMessages(events: AiWorkspaceEvent[], options: AiWorkspaceReasoningOption[]) {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    if (events[index].type !== 'user') continue
    return reasoningEffortFromWorkspaceEvents(events.slice(index), options)
  }
  return ''
}

function preferredDefaultReasoningEffort(
  options: AiWorkspaceReasoningOption[],
  defaultEffort: AiWorkspaceReasoningEffort | '',
) {
  const standard = options.find((option) => option.effort === 'MEDIUM')?.effort
  if (standard) return standard
  if (defaultEffort && options.some((option) => option.effort === defaultEffort)) return defaultEffort
  return options.find((option) => option.default)?.effort || options[0]?.effort || ''
}

function imagePreviewLocalCacheKey(workspaceId: string, image: ImageResultDisplay) {
  return [
    imagePreviewLocalStoragePrefix,
    encodeURIComponent(workspaceId),
    encodeURIComponent(image.path),
    encodeURIComponent(image.updatedAt || ''),
    image.size ?? '',
  ].join(':')
}

function imagePreviewRequestKey(workspaceId: string, image: ImageResultDisplay) {
  return [
    encodeURIComponent(workspaceId),
    encodeURIComponent(image.path),
    image.size ?? '',
    image.updatedAt ?? '',
  ].join(':')
}

function imagePreviewPathKey(workspaceId: string, path: string) {
  return [
    encodeURIComponent(workspaceId),
    encodeURIComponent(cleanWorkspaceFilePath(path)),
  ].join(':')
}

function clearImagePreviewUrlCache(workspaceId = '') {
  if (!workspaceId) {
    imagePreviewUrlCache.clear()
    return
  }
  const prefix = `${encodeURIComponent(workspaceId)}:`
  Array.from(imagePreviewUrlCache.keys()).forEach((key) => {
    if (key.startsWith(prefix)) imagePreviewUrlCache.delete(key)
  })
}

function usableImagePreviewCacheEntry(key: string, image: ImageResultDisplay) {
  const cached = imagePreviewUrlCache.get(key)
  if (!cached || cached.expiresAtMs - Date.now() <= 30_000) {
    if (cached) imagePreviewUrlCache.delete(key)
    return null
  }
  if (image.size !== null && cached.size !== null && image.size !== cached.size) {
    imagePreviewUrlCache.delete(key)
    return null
  }
  return cached
}

function rememberImagePreviewUrl(workspaceId: string, image: ImageResultDisplay, url: string) {
  const tokenExpiresAt = previewTokenCache.get(workspaceId)?.expiresAtMs
  const expiresAtMs = tokenExpiresAt ?? Date.now() + 25 * 60 * 1000
  const entry = {
    url,
    expiresAtMs,
    size: image.size,
  }
  imagePreviewUrlCache.set(imagePreviewRequestKey(workspaceId, image), entry)
  imagePreviewUrlCache.set(imagePreviewPathKey(workspaceId, image.path), entry)
}

function cachedImagePreviewUrl(workspaceId: string, image: ImageResultDisplay) {
  if (image.previewUrl) return image.previewUrl
  const exactCached = usableImagePreviewCacheEntry(imagePreviewRequestKey(workspaceId, image), image)
  if (exactCached) return exactCached.url
  const pathCached = usableImagePreviewCacheEntry(imagePreviewPathKey(workspaceId, image.path), image)
  if (pathCached) return pathCached.url
  const cachedToken = previewTokenCache.get(workspaceId)
  if (!cachedToken || cachedToken.expiresAtMs - Date.now() <= 30_000) return ''
  const url = previewUrlFromToken(workspaceId, image.path, cachedToken.token, previewUrlVersionForImage(image))
  rememberImagePreviewUrl(workspaceId, image, url)
  return url
}

function forgetImagePreviewUrl(workspaceId: string, image: ImageResultDisplay) {
  imagePreviewUrlCache.delete(imagePreviewRequestKey(workspaceId, image))
  imagePreviewUrlCache.delete(imagePreviewPathKey(workspaceId, image.path))
}

function previewUrlVersionForImage(image: ImageResultDisplay) {
  return [image.updatedAt, image.size ?? ''].filter(Boolean).join(':')
}

function previewUrlFromToken(workspaceId: string, path: string, token: string, version = '') {
  const nextUrl = new URL(aiWorkspacePreviewPath(workspaceId, path), window.location.origin)
  nextUrl.searchParams.set('preview_token', token)
  if (version) nextUrl.searchParams.set('v', version)
  return nextUrl.href
}

function previewEntryUrlFromToken(preview: AiWorkspacePreviewToken, workspaceId: string) {
  const previewPath = new URL(preview.preview_url, window.location.origin).pathname
  const workspacePreviewPrefix = `/api/ai-workspaces/${encodeURIComponent(workspaceId)}/preview`
  const stablePath = previewPath.startsWith(workspacePreviewPrefix) ? previewPath : aiWorkspacePreviewPath(workspaceId)
  return new URL(stablePath, window.location.origin).href
}

function previewDataRuntimeFromToken(preview: AiWorkspacePreviewToken) {
  return preview.data_runtime ?? preview.dataRuntime ?? null
}

function dbModeFromPreviewRuntime(
  runtime: AiWorkspacePreviewDataRuntime | null | undefined,
  currentWorkspaceId: string,
): DataRuntimeMode | null {
  if (!runtime?.enabled) return null

  if (runtime.mode === 'WORKSPACE') {
    const workspaceId = (runtime.workspace_id ?? runtime.workspaceId ?? '').trim()
    const trustedWorkspaceId = currentWorkspaceId.trim()
    if (!workspaceId || !trustedWorkspaceId || workspaceId !== trustedWorkspaceId) return null
    return { kind: 'workspace', workspaceId }
  }

  if (runtime.mode === 'TOOL') {
    const toolId = (runtime.tool_id ?? runtime.toolId ?? '').trim()
    return toolId ? { kind: 'tool', toolId } : null
  }

  return null
}

function rememberPreviewToken(workspaceId: string, preview: AiWorkspacePreviewToken) {
  if (!workspaceId || !preview.preview_token) return
  previewTokenCache.set(workspaceId, {
    token: preview.preview_token,
    expiresAtMs: Date.now() + Math.max(0, preview.expires_in_seconds) * 1000,
    dataRuntime: previewDataRuntimeFromToken(preview),
  })
}

function shouldRenewPreviewToken(workspaceId: string) {
  const cached = previewTokenCache.get(workspaceId)
  return !cached || cached.expiresAtMs - Date.now() <= previewTokenRenewBeforeMs
}

async function getAiWorkspacePreviewToken(workspaceId: string) {
  const cached = previewTokenCache.get(workspaceId)
  if (cached && cached.expiresAtMs - Date.now() > 30_000) return cached.token
  const preview = await getAiWorkspacePreviewTokenDetail(workspaceId)
  return preview.preview_token
}

async function getAiWorkspacePreviewTokenDetail(workspaceId: string, options: { force?: boolean } = {}) {
  const cached = previewTokenCache.get(workspaceId)
  if (!options.force && cached && cached.expiresAtMs > Date.now()) {
    return {
      preview_token: cached.token,
      preview_url: previewUrlFromToken(workspaceId, '', cached.token),
      expires_in_seconds: Math.max(1, Math.floor((cached.expiresAtMs - Date.now()) / 1000)),
      expires_at: new Date(cached.expiresAtMs).toISOString(),
      data_runtime: cached.dataRuntime,
    } satisfies AiWorkspacePreviewToken
  }
  const current = previewTokenInflight.get(workspaceId)
  if (current) return current
  const request = createAiWorkspacePreviewToken(workspaceId)
    .then((preview) => {
      rememberPreviewToken(workspaceId, preview)
      return preview
    })
    .finally(() => {
      previewTokenInflight.delete(workspaceId)
    })
  previewTokenInflight.set(workspaceId, request)
  return request
}

async function createAiWorkspaceImagePreviewUrl(workspaceId: string, image: ImageResultDisplay) {
  const token = await getAiWorkspacePreviewToken(workspaceId)
  return previewUrlFromToken(workspaceId, image.path, token, previewUrlVersionForImage(image))
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string) {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), timeoutMs)
    promise
      .then(resolve, reject)
      .finally(() => window.clearTimeout(timer))
  })
}

function isUsableImagePreviewCacheEntry(
  entry: Partial<ImagePreviewLocalCacheEntry>,
  workspaceId: string,
  image: ImageResultDisplay,
) {
  const fresh = typeof entry.savedAt === 'number' && Date.now() - entry.savedAt <= imagePreviewCacheMaxAgeMs
  const pathMatches = entry.workspaceId === workspaceId && entry.path === image.path
  const sizeMatches = image.size === null || entry.size === image.size
  const updatedAtMatches = Boolean(image.updatedAt && entry.updatedAt === image.updatedAt)
  return Boolean(
    fresh
    && pathMatches
    && sizeMatches
    && updatedAtMatches
    && typeof entry.dataUrl === 'string'
    && entry.dataUrl.startsWith('data:image/')
  )
}

function readImagePreviewLocalCache(workspaceId: string, image: ImageResultDisplay) {
  if (!canUseLocalStorage()) return ''
  try {
    const exactKey = imagePreviewLocalCacheKey(workspaceId, image)
    const readEntry = (key: string) => {
      const raw = window.localStorage.getItem(key)
      if (!raw) return null
      const parsed = JSON.parse(raw) as Partial<ImagePreviewLocalCacheEntry>
      if (!isUsableImagePreviewCacheEntry(parsed, workspaceId, image)) {
        window.localStorage.removeItem(key)
        return null
      }
      return {
        key,
        savedAt: parsed.savedAt ?? 0,
        dataUrl: parsed.dataUrl ?? '',
      }
    }

    const exact = readEntry(exactKey)
    if (exact) return exact.dataUrl

  } catch {
    // Local preview cache is best-effort.
  }
  return ''
}

function pruneImagePreviewLocalCache(extraKey = '') {
  if (!canUseLocalStorage()) return
  try {
    const entries: Array<{ key: string; savedAt: number; length: number }> = []
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index)
      if (!key?.startsWith(imagePreviewLocalStoragePrefix)) continue
      try {
        const raw = window.localStorage.getItem(key)
        const parsed = raw ? JSON.parse(raw) as Partial<ImagePreviewLocalCacheEntry> : null
        const savedAt = typeof parsed?.savedAt === 'number' ? parsed.savedAt : 0
        const expired = !savedAt || Date.now() - savedAt > imagePreviewCacheMaxAgeMs
        if (expired) {
          window.localStorage.removeItem(key)
          index -= 1
          continue
        }
        entries.push({ key, savedAt, length: raw?.length ?? 0 })
      } catch {
        window.localStorage.removeItem(key)
        index -= 1
      }
    }
    entries.sort((left, right) => left.savedAt - right.savedAt)
    let totalLength = entries.reduce((sum, item) => sum + item.length, 0)
    while (entries.length > imagePreviewCacheMaxEntries || totalLength > imagePreviewCacheMaxChars) {
      const oldest = entries.shift()
      if (!oldest) break
      if (oldest.key === extraKey && entries.length) {
        entries.push(oldest)
        continue
      }
      window.localStorage.removeItem(oldest.key)
      totalLength -= oldest.length
    }
  } catch {
    // Local preview cache is best-effort.
  }
}

function writeImagePreviewLocalCache(workspaceId: string, image: ImageResultDisplay, dataUrl: string) {
  if (!canUseLocalStorage() || !dataUrl.startsWith('data:image/')) return
  if (dataUrl.length > imagePreviewCacheMaxChars / 2) return
  const key = imagePreviewLocalCacheKey(workspaceId, image)
  const entry: ImagePreviewLocalCacheEntry = {
    savedAt: Date.now(),
    workspaceId,
    path: image.path,
    size: image.size,
    updatedAt: image.updatedAt,
    dataUrl,
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(entry))
    pruneImagePreviewLocalCache(key)
  } catch {
    pruneImagePreviewLocalCache(key)
    try {
      window.localStorage.setItem(key, JSON.stringify(entry))
    } catch {
      // Cache write failure should not block the image preview.
    }
  }
}

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(reader.error ?? new Error('图片缓存失败'))
    reader.readAsDataURL(blob)
  })
}

function lineEstimateFromCommand(command: string): { path: string; lineCount: number } | null {
  const markerMatch = command.match(/cat\s*>\s*([^\s]+)\s*<<\s*['"]?([A-Za-z0-9_.-]+)['"]?/)
  if (!markerMatch) return null
  const path = displayWorkspacePath(markerMatch[1])
  const marker = markerMatch[2]
  const markerIndex = markerMatch.index ?? 0
  const afterMarker = command.slice(markerIndex + markerMatch[0].length)
  const lines = afterMarker.split(/\r?\n/)
  const start = lines[0]?.trim() ? 0 : 1
  let end = lines.findIndex((line, index) => index >= start && line.trim().replace(/['"]+$/, '') === marker)
  if (end < 0) end = lines.length
  const lineCount = Math.max(0, end - start)
  if (!path || lineCount === 0) return null
  return { path, lineCount }
}

function fileMapFromSnapshot(payload: unknown) {
  if (!Array.isArray(payload)) return null
  const map = new Map<string, AiWorkspaceFile>()
  payload.forEach((item) => {
    if (!isRecord(item) || item.type !== 'file' || typeof item.path !== 'string') return
    const path = cleanProjectPath(item.path)
    if (!path || path.startsWith('.') || path.includes('/.')) return
    if (path.toLowerCase() === 'agents.md') return
    map.set(path, {
      path,
      type: 'file',
      size: typeof item.size === 'number' ? item.size : 0,
      updated_at: typeof item.updated_at === 'string' ? item.updated_at : '',
    })
  })
  return map
}

function changedFilesFromSnapshot(
  previous: Map<string, AiWorkspaceFile> | null,
  next: Map<string, AiWorkspaceFile>,
  lineEstimates: Map<string, number>,
) {
  const changed: FileEditDisplay[] = []
  if (!previous) {
    lineEstimates.forEach((lineCount, path) => {
      if (next.has(path)) changed.push({ path, lineCount })
    })
    return changed.sort((left, right) => left.path.localeCompare(right.path))
  }
  next.forEach((file, path) => {
    const oldFile = previous?.get(path)
    const changedFile = !oldFile || oldFile.size !== file.size || oldFile.updated_at !== file.updated_at
    if (!changedFile) return
    changed.push({ path, lineCount: lineEstimates.get(path) ?? null })
  })
  if (!changed.length && lineEstimates.size) {
    lineEstimates.forEach((lineCount, path) => {
      changed.push({ path, lineCount })
    })
  }
  return changed.sort((left, right) => left.path.localeCompare(right.path))
}

function isLikelyTextFile(path: string) {
  const cleanPath = path.toLowerCase().split('?')[0]
  return textFilePattern.test(cleanPath) || !cleanPath.includes('.')
}

function defaultFilePath(files: AiWorkspaceFile[]) {
  return files.find((file) => file.type === 'file' && file.path === 'index.html')?.path
    ?? files.find((file) => file.type === 'file' && /\.html?$/i.test(file.path))?.path
    ?? files.find((file) => file.type === 'file')?.path
    ?? ''
}

function hasPreviewEntry(files: AiWorkspaceFile[]) {
  return files.some((file) => file.type === 'file' && cleanProjectPath(file.path) === 'index.html')
}

function eventBody(event: AiWorkspaceEvent) {
  return displayCreditText(compact(event.text || event.label || event.type, 1200))
}

function isWorkspaceRuntimeConfigEvent(event: AiWorkspaceEvent) {
  const label = event.label?.trim() ?? ''
  if (event.type !== 'system' && label !== '运行配置') return false
  if (label === '运行配置') return true
  const content = `${event.label ?? ''}\n${event.text ?? ''}`
  return /模型[:：].*(?:思考深度|推理强度)[:：].*上下文[:：]/s.test(content)
}

function cleanErrorReason(value: string | null | undefined) {
  const text = (value ?? '').trim()
  if (!text) return ''
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  const candidate = [...lines].reverse().find((line) => {
    if (/^warning:/i.test(line)) return false
    return /error:|failed|permission denied|exception|traceback|错误|失败|拒绝/i.test(line)
  }) ?? lines[lines.length - 1] ?? text
  return displayCreditText(compact(candidate.replace(/^error:\s*/i, ''), 500))
}

function isExitCodeOnly(value: string) {
  return /退出码\s*\d+|exit code\s*\d+/i.test(value)
}

function failureReasonFromEvents(events: AiWorkspaceEvent[], index: number) {
  const terminalEvent = events[index]
  if (terminalEvent?.type === 'run_failed') {
    return cleanErrorReason(terminalEvent.text || terminalEvent.label) || '任务运行失败，请稍后重试。'
  }
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const event = events[cursor]
    if (!['stderr', 'command_failed', 'error'].includes(event.type)) continue
    const reason = cleanErrorReason(event.text || event.label)
    if (reason && !isExitCodeOnly(reason)) return reason
  }
  const fallback = cleanErrorReason(events[index]?.text || events[index]?.label)
  if (fallback && !isExitCodeOnly(fallback)) return fallback
  return '运行失败，后端没有返回具体错误原因。'
}

function displayBodyForEvent(event: AiWorkspaceEvent, events: AiWorkspaceEvent[], index: number) {
  if (event.type === 'run_failed') return displayCreditText(`运行失败：${failureReasonFromEvents(events, index)}`)
  if (event.type === 'user') return displayCreditText(preserveText(event.text || '', 6000))
  if (event.type === 'codex' || event.type === 'codex_delta' || event.type === 'reasoning_delta' || event.type === 'reasoning_complete') {
    return displayCreditText(preserveText(event.text || event.label || event.type, 6000))
  }
  const imageActivity = imageActivityFromEvent(event)
  if (imageActivity) return displayCreditText(compact(imageActivity.text, 180))
  const lifecycleLabel = workspaceLifecycleMessageLabels[event.type]
  if (lifecycleLabel) {
    const detail = event.text && event.text !== event.label && event.text !== event.type
      ? displayCreditText(compact(event.text, 180))
      : ''
    return detail || lifecycleLabel
  }
  return eventBody(event)
}

function eventRole(event: AiWorkspaceEvent): MessageRole {
  if (event.type === 'user') return 'user'
  if (event.type === 'codex' || event.type === 'codex_delta') return 'assistant'
  return 'system'
}

function messageItemFromEvent(event: AiWorkspaceEvent, events: AiWorkspaceEvent[], index: number): MessageThreadItem | null {
  if (!visibleMessageTypes.has(event.type)) return null
  if (isWorkspaceRuntimeConfigEvent(event)) return null
  if (fileActivityFromEvent(event)) return null
  const role = eventRole(event)
  const rawBody = displayBodyForEvent(event, events, index)
  const display = role === 'user' ? userMessageDisplayParts(rawBody, event.at) : { body: rawBody, attachments: [] as ImageResultDisplay[] }
  const payloadAttachments = role === 'user'
    ? imageResultsFromUnknown(event.payload).map((image) => ({
      ...image,
      updatedAt: image.updatedAt || event.at,
    }))
    : []
  const attachments = uniqueImageResults([...display.attachments, ...payloadAttachments])
  if (!display.body && !attachments.length) return null
  return {
    kind: 'message',
    id: workspaceAgentRenderKey(event, index),
    role,
    body: display.body,
    at: event.at,
    eventType: event.type,
    completed: event.type === 'reasoning_complete',
    attachments,
    errorId: event.errorId ?? null,
  }
}

function fileActivityFromEvent(event: AiWorkspaceEvent): CurrentFileActivity | null {
  const activity = workspaceFileActivityFromEvent(event)
  if (!activity) return null
  return {
    id: activity.key,
    streamId: activity.streamId,
    text: activity.text,
    action: activity.action,
    phase: activity.phase,
    source: activity.source,
    paths: activity.paths,
    total: activity.total,
    at: activity.at,
  }
}

function imageActivityFromEvent(event: AiWorkspaceEvent): CurrentImageActivity | null {
  if (event.type !== 'image_start' && event.type !== 'image_complete' && event.type !== 'image_failed') return null
  const payload = isRecord(event.payload) ? event.payload : {}
  const file = isRecord(payload.file) ? payload.file : {}
  const targetPath = typeof payload.targetPath === 'string' ? cleanWorkspaceFilePath(payload.targetPath) : ''
  const filename = typeof payload.filename === 'string' ? cleanWorkspaceFilePath(payload.filename) : ''
  const targetFile = cleanWorkspaceFilePath([targetPath, filename].filter(Boolean).join('/'))
  const completedPath = typeof file.path === 'string' ? cleanWorkspaceFilePath(file.path) : ''
  const path = completedPath || targetFile
  const references = Array.isArray(payload.referencePaths)
    ? payload.referencePaths.filter((value): value is string => typeof value === 'string' && Boolean(value.trim()))
    : []
  const status = event.type === 'image_start' ? 'generating' : event.type === 'image_complete' ? 'completed' : 'failed'
  const fallback = status === 'generating'
    ? path
      ? `${references.length ? '正在根据参考图生成' : '正在生成图片'} ${path}`
      : '正在生成图片'
    : status === 'completed'
      ? path ? `图片已生成：${path}` : '图片已生成'
      : event.text?.trim() || '图片生成失败'
  const eventText = event.text?.trim() || ''
  const text = status === 'generating'
    ? fallback
    : status === 'completed' && path && !eventText.includes(path)
      ? `${eventText || '图片已生成'}：${path}`
      : eventText || fallback
  return {
    id: workspaceLifecycleDisplayKey(event) || workspaceAgentRenderKey(event),
    status,
    text,
    path,
    at: event.at,
  }
}

function markAssistantMessagesComplete(items: ThreadItem[]) {
  return items.map((item) => (
    item.kind === 'message' && item.role === 'assistant'
      ? { ...item, completed: true }
      : item
  ))
}

function collapsedProcessItem(item: ProcessThreadItem): ProcessThreadItem {
  if (item.kind === 'commands') return { ...item, collapsed: true }
  if (item.kind === 'files') return { ...item, collapsed: true }
  return item
}

function lastAssistantMessageIndex(items: readonly ProcessThreadItem[]) {
  return [...items]
    .map((item, index) => ({ item, index }))
    .reverse()
    .find(({ item }) => item.kind === 'message' && item.role === 'assistant')?.index ?? -1
}

function processItemCounts(items: readonly ProcessThreadItem[]) {
  const commandIds = new Set<string>()
  const filePaths = new Set<string>()
  items.forEach((item) => {
    if (item.kind === 'commands') item.commands.forEach((command) => commandIds.add(command.id))
    if (item.kind === 'files') item.files.forEach((file) => filePaths.add(file.path))
  })
  return { commandCount: commandIds.size, fileCount: filePaths.size }
}

function eventTimeMs(event: AiWorkspaceEvent) {
  const value = new Date(event.at).getTime()
  return Number.isNaN(value) ? 0 : value
}

function processingDurationText(durationMs: number) {
  return `已处理 ${compactDurationLabel(durationMs)}`
}

function processingDurationTitle(startedAt: string | null, endedAtMs: number) {
  const startedAtMs = startedAt ? new Date(startedAt).getTime() : Number.NaN
  if (!Number.isFinite(startedAtMs)) return '已处理'
  return processingDurationText(Math.max(0, endedAtMs - startedAtMs))
}

function threadItemsFromEvents(events: AiWorkspaceEvent[], running = false, nowMs = Date.now()) {
  type RunBuilder = {
    id: string
    startedAt: string | null
    terminal: { event: AiWorkspaceEvent; index: number } | null
    items: ProcessThreadItem[]
    pendingCommands: CommandDisplay[]
    commandIds: Set<string>
    filePaths: Set<string>
    imageResults: ImageResultDisplay[]
    lineEstimates: Map<string, number>
  }

  const result: ThreadItem[] = []
  let currentRun: RunBuilder | null = null
  let pendingRun = false
  let pendingRunItems: ProcessThreadItem[] = []
  let previousFiles: Map<string, AiWorkspaceFile> | null = null

  const appendSummary = (
    id: string,
    title: string,
    children: ProcessThreadItem[],
    open?: boolean,
    keepEmpty = false,
  ) => {
    if (!children.length && !keepEmpty) return
    const counts = processItemCounts(children)
    result.push({
      kind: 'summary',
      id,
      title,
      children: children.map(collapsedProcessItem),
      ...counts,
      open,
    })
  }

  const flushCommands = (run: RunBuilder, collapsed = true) => {
    if (!run.pendingCommands.length) return
    const first = run.pendingCommands[0]
    const last = run.pendingCommands[run.pendingCommands.length - 1]
    run.items.push({
      kind: 'commands',
      id: `commands-${first.id}-${last.id}`,
      collapsed,
      commands: run.pendingCommands,
    })
    run.pendingCommands = []
  }

  const flushRun = () => {
    if (!currentRun) return
    const run = currentRun
    flushCommands(run, true)
    currentRun = null

    if (!run.terminal) {
      const activeAssistantIndex = lastAssistantMessageIndex(run.items)
      const activeAssistantMessage = activeAssistantIndex >= 0 ? run.items[activeAssistantIndex] : null
      const summaryTitle = processingDurationTitle(run.startedAt, nowMs)
      const processItemsBefore = activeAssistantIndex >= 0 ? run.items.slice(0, activeAssistantIndex) : run.items
      const processItemsAfter = activeAssistantIndex >= 0 ? run.items.slice(activeAssistantIndex + 1) : []

      appendSummary(`summary-${run.id}-running-before`, summaryTitle, processItemsBefore, true, true)
      if (activeAssistantMessage) result.push(activeAssistantMessage)
      result.push(...processItemsAfter.map(collapsedProcessItem))
      const imageItem = imageThreadItemFromImages(`images-${run.id}-running`, run.imageResults)
      if (imageItem) result.push(imageItem)
      return
    }

    const terminalEvent = run.terminal.event
    const terminalIndex = run.terminal.index
    const finalIndex = lastAssistantMessageIndex(run.items)
    const finalMessage = finalIndex >= 0 ? run.items[finalIndex] : null
    const processItemsBefore = finalIndex >= 0 ? run.items.slice(0, finalIndex) : run.items
    const processItemsAfter = finalIndex >= 0 ? run.items.slice(finalIndex + 1) : []
    const summaryTitle = processingDurationTitle(run.startedAt, eventTimeMs(terminalEvent))

    appendSummary(`summary-${run.id}-${terminalEvent.id}-before`, summaryTitle, processItemsBefore, undefined, true)
    if (finalMessage) result.push(
      finalMessage.kind === 'message' && finalMessage.role === 'assistant'
        ? { ...finalMessage, completed: true }
        : finalMessage,
    )
    result.push(...processItemsAfter.map(collapsedProcessItem))
    if (terminalEvent.type !== 'run_complete') {
      const terminalMessage = messageItemFromEvent(terminalEvent, events, terminalIndex)
      if (terminalMessage) result.push(terminalMessage)
    }
    const imageItem = imageThreadItemFromImages(`images-${run.id}-${terminalEvent.id}`, run.imageResults)
    if (imageItem) result.push(imageItem)
  }

  const flushPendingRun = () => {
    if (!pendingRun) return
    pendingRun = false
    if (pendingRunItems.length) {
      const finalIndex = lastAssistantMessageIndex(pendingRunItems)
      const finalMessage = finalIndex >= 0 ? pendingRunItems[finalIndex] : null
      const processItemsBefore = finalIndex >= 0 ? pendingRunItems.slice(0, finalIndex) : pendingRunItems
      const processItemsAfter = finalIndex >= 0 ? pendingRunItems.slice(finalIndex + 1) : []
      const summaryId = pendingRunItems[0]?.id ?? `pending-${nowMs}`

      appendSummary(`summary-pending-${summaryId}-before`, '已处理', processItemsBefore, running, true)
      if (finalMessage) result.push(
        finalMessage.kind === 'message' && finalMessage.role === 'assistant' && !running
          ? { ...finalMessage, completed: true }
          : finalMessage,
      )
      result.push(...processItemsAfter.map(collapsedProcessItem))
    }
    pendingRunItems = []
  }

  const appendCommand = (run: RunBuilder, event: AiWorkspaceEvent) => {
    const nextCommand = commandFromEvent(event)
    if (!nextCommand) return
    const existingIndex = nextCommand.syntheticId && nextCommand.status !== 'running'
      ? findLastRunningCommandIndex(run.pendingCommands, nextCommand.matchKey)
      : run.pendingCommands.findIndex((command) => (
        command.syntheticId
          ? command.id === nextCommand.id
          : command.matchKey === nextCommand.matchKey
      ))
    let updatedExistingCommand = false
    if (existingIndex >= 0) {
      const current = run.pendingCommands[existingIndex]
      run.pendingCommands[existingIndex] = {
        ...current,
        ...nextCommand,
        output: nextCommand.output || current.output,
      }
      updatedExistingCommand = true
    } else {
      for (let itemIndex = run.items.length - 1; itemIndex >= 0; itemIndex -= 1) {
        const item = run.items[itemIndex]
        if (item.kind !== 'commands') continue
        const commandIndex = item.commands.findIndex((command) => (
          command.id === nextCommand.id
          || Boolean(nextCommand.matchKey && command.matchKey === nextCommand.matchKey)
        ))
        if (commandIndex < 0) continue
        const current = item.commands[commandIndex]
        const commands = [...item.commands]
        commands[commandIndex] = {
          ...current,
          ...nextCommand,
          output: nextCommand.output || current.output,
        }
        run.items[itemIndex] = { ...item, commands }
        updatedExistingCommand = true
        break
      }
    }
    if (!updatedExistingCommand) run.pendingCommands.push(nextCommand)
    run.commandIds.add(nextCommand.id)
    const estimate = lineEstimateFromCommand(nextCommand.command)
    if (estimate) run.lineEstimates.set(estimate.path, estimate.lineCount)
  }

  const appendOutput = (run: RunBuilder, event: AiWorkspaceEvent) => {
    if (!event.text) return
    const streamId = workspaceStreamId(event)
    const matchedIndex = streamId
      ? run.pendingCommands.findIndex((command) => command.id === streamId || command.matchKey === streamId)
      : -1
    const commandIndex = matchedIndex >= 0 ? matchedIndex : run.pendingCommands.length - 1
    if (commandIndex >= 0) {
      const current = run.pendingCommands[commandIndex]
      run.pendingCommands[commandIndex] = {
        ...current,
        output: displayCreditText([current.output, event.text].filter(Boolean).join('\n')),
      }
      return
    }
    for (let itemIndex = run.items.length - 1; itemIndex >= 0; itemIndex -= 1) {
      const item = run.items[itemIndex]
      if (item.kind !== 'commands') continue
      const matchedCommandIndex = streamId
        ? item.commands.findIndex((command) => command.id === streamId || command.matchKey === streamId)
        : item.commands.length - 1
      if (matchedCommandIndex < 0) continue
      const commands = [...item.commands]
      const current = commands[matchedCommandIndex]
      commands[matchedCommandIndex] = {
        ...current,
        output: displayCreditText([current.output, event.text].filter(Boolean).join('\n')),
      }
      run.items[itemIndex] = { ...item, commands }
      return
    }
  }

  const appendFileSnapshot = (run: RunBuilder | null, event: AiWorkspaceEvent) => {
    const nextFiles = fileMapFromSnapshot(event.payload)
    if (!nextFiles) return
    const lineEstimates = run?.lineEstimates ?? new Map<string, number>()
    const changedFiles = changedFilesFromSnapshot(previousFiles, nextFiles, lineEstimates)
    const changedImages = run ? changedImageResultsFromSnapshot(previousFiles, nextFiles) : []
    previousFiles = nextFiles
    lineEstimates.clear()
    if (run && changedImages.length) {
      run.imageResults = uniqueImageResults([...run.imageResults, ...changedImages])
    }
    if (!changedFiles.length) return
    const item: FileThreadItem = {
      kind: 'files',
      id: `files-${workspaceAgentRenderKey(event)}`,
      collapsed: true,
      files: changedFiles,
    }
    changedFiles.forEach((file) => run?.filePaths.add(file.path))
    if (run) run.items.push(item)
    else result.push(item)
  }

  const handleRunEvent = (run: RunBuilder, event: AiWorkspaceEvent, index: number) => {
    if (event.type === 'command_start' || event.type === 'command_complete' || event.type === 'command_failed') {
      appendCommand(run, event)
      return
    }
    if (event.type === 'command_delta' || event.type === 'stdout' || event.type === 'stderr') {
      appendOutput(run, event)
      return
    }
    if (event.type === 'run_progress' || event.type === 'run_progress_delta' || event.type === 'file_activity') return
    flushCommands(run)
    if (event.type === 'file_snapshot') {
      appendFileSnapshot(run, event)
      return
    }
    if (event.type === 'image_complete') {
      const images = imageResultsFromEvent(event)
      if (images.length) run.imageResults = uniqueImageResults([...run.imageResults, ...images])
      const message = messageItemFromEvent(event, events, index)
      if (message) run.items.push(message)
      return
    }
    if (terminalEventTypes.has(event.type)) {
      run.terminal = { event, index }
      return
    }
    const message = messageItemFromEvent(event, events, index)
    if (message) run.items.push(message)
  }

  events.forEach((event, index) => {
    if (currentRun?.terminal && event.type !== 'file_snapshot') flushRun()

    if (event.type === 'user') {
      flushRun()
      flushPendingRun()
      const message = messageItemFromEvent(event, events, index)
      if (message) result.push(message)
      pendingRun = true
      return
    }

    if (event.type === 'run_start') {
      flushRun()
      const startedAt = workspaceRunStartedAt(event)
      const initialItems = pendingRunItems
      pendingRun = false
      pendingRunItems = []
      currentRun = {
        id: workspaceAgentRenderKey(event, index),
        startedAt,
        terminal: null,
        items: initialItems,
        pendingCommands: [],
        commandIds: new Set(),
        filePaths: new Set(),
        imageResults: [],
        lineEstimates: new Map(),
      }
      const message = messageItemFromEvent(event, events, index)
      if (message) currentRun.items.push(message)
      return
    }

    if (pendingRun && terminalEventTypes.has(event.type)) flushPendingRun()

    if (pendingRun && !terminalEventTypes.has(event.type)) {
      const message = messageItemFromEvent(event, events, index)
      if (message) {
        pendingRunItems.push(message)
        return
      }
    }

    if (currentRun) {
      handleRunEvent(currentRun, event, index)
      return
    }

    if (event.type === 'file_snapshot') {
      appendFileSnapshot(null, event)
      return
    }

    if (event.type === 'image_complete') {
      const message = messageItemFromEvent(event, events, index)
      if (message) result.push(message)
      const imageItem = imageThreadItemFromImages(`images-${workspaceAgentRenderKey(event, index)}`, imageResultsFromEvent(event))
      if (imageItem) result.push(imageItem)
      return
    }

    const message = messageItemFromEvent(event, events, index)
    if (message) result.push(message)
  })

  flushRun()
  flushPendingRun()
  const completedItems = running ? result : markAssistantMessagesComplete(result)
  return completedItems.slice(-80)
}

function logLabelFromEvent(event: AiWorkspaceEvent, events: AiWorkspaceEvent[], index: number) {
  const time = dateTimeLabel(event.at) || new Date().toLocaleTimeString('zh-CN', { hour12: false })
  const label = displayCreditText(event.type === 'run_failed' ? '任务失败' : event.label || event.type)
  const content = displayCreditText(event.type === 'run_failed' ? failureReasonFromEvents(events, index) : event.text || '')
  return { title: `[${time}] ${label}`, body: content && content !== label ? content : '' }
}

function logMessageFromEvent(event: AiWorkspaceEvent, events: AiWorkspaceEvent[], index: number): LogMessageItem {
  const { title, body } = logLabelFromEvent(event, events, index)
  const tone: LogMessageItem['tone'] = event.type === 'user'
    ? 'user'
    : event.type === 'codex' || event.type === 'codex_delta'
      ? 'assistant'
      : event.type === 'run_failed' || event.type === 'command_failed' || event.type === 'tool_failed' || event.type === 'image_failed' || event.type === 'error'
        ? 'error'
        : event.type === 'run_complete' || event.type === 'tool_complete' || event.type === 'image_complete'
          ? 'success'
          : event.type === 'run_start' || event.type === 'run_progress' || event.type === 'run_progress_delta' || event.type === 'reasoning_delta'
            ? 'progress'
            : 'system'
  return { kind: 'message', id: workspaceAgentRenderKey(event, index), title, body, tone }
}

function logItemsFromEvents(events: AiWorkspaceEvent[], options: { showDebug?: boolean } = {}): LogItem[] {
  const result: LogItem[] = []
  const commandIndexes = new Map<string, number>()
  const lineEstimates = new Map<string, number>()
  let activeCommandId = ''
  let previousFiles: Map<string, AiWorkspaceFile> | null = null

  function upsertCommand(command: CommandDisplay) {
    const index = command.syntheticId && command.status !== 'running'
      ? findLastRunningLogCommandIndex(result, command.matchKey)
      : commandIndexes.get(command.id)
    if (typeof index === 'number' && index >= 0) {
      const current = result[index]
      if (current?.kind !== 'command') return
      commandIndexes.delete(current.command.id)
      result[index] = {
        ...current,
        command: {
          ...current.command,
          ...command,
          output: command.output || current.command.output,
        },
      }
      commandIndexes.set(command.id, index)
    } else {
      commandIndexes.set(command.id, result.length)
      result.push({ kind: 'command', id: command.id, command })
    }
  }

  events.forEach((event, index) => {
    if (isWorkspaceRuntimeConfigEvent(event)) return
    if (event.type === 'debug' && !options.showDebug) return
    if (event.type === 'file_activity') return
    if (event.type === 'run_start' || event.type === 'run_progress' || event.type === 'run_progress_delta') return
    if (isRawWorkspaceReasoningEvent(event)) return

    if (event.type === 'command_start' || event.type === 'command_complete' || event.type === 'command_failed') {
      const command = commandFromEvent(event)
      if (!command) {
        result.push(logMessageFromEvent(event, events, index))
        return
      }
      upsertCommand(command)
      activeCommandId = command.id
      const estimate = lineEstimateFromCommand(command.command)
      if (estimate) lineEstimates.set(estimate.path, estimate.lineCount)
      return
    }

    if (event.type === 'stdout' || event.type === 'stderr') {
      const commandIndex = activeCommandId ? commandIndexes.get(activeCommandId) : undefined
      const commandItem = typeof commandIndex === 'number' ? result[commandIndex] : null
      if (typeof commandIndex === 'number' && event.text && commandItem?.kind === 'command') {
        result[commandIndex] = {
          ...commandItem,
          command: {
            ...commandItem.command,
            output: displayCreditText([commandItem.command.output, event.text].filter(Boolean).join('\n')),
          },
        }
      } else {
        result.push(logMessageFromEvent(event, events, index))
      }
      return
    }

    if (event.type === 'file_snapshot') {
      const nextFiles = fileMapFromSnapshot(event.payload)
      if (!nextFiles) return
      const changedFiles = changedFilesFromSnapshot(previousFiles, nextFiles, lineEstimates)
      previousFiles = nextFiles
      lineEstimates.clear()
      if (changedFiles.length) result.push({ kind: 'files', id: `log-files-${workspaceAgentRenderKey(event)}`, files: changedFiles })
      return
    }

    result.push(logMessageFromEvent(event, events, index))
  })

  return result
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

function markdownWorkspaceFilePath(value: string) {
  const href = value.trim()
  if (!href || /^(https?:|mailto:|#)/i.test(href)) return ''
  const path = href.startsWith('/workspace/')
    ? href.replace(/^\/workspace\/?/, '')
    : href.startsWith('workspace/')
      ? href.replace(/^workspace\/?/, '')
      : href.startsWith('/') && !href.startsWith('//')
        ? ''
        : href
  const cleanPath = cleanWorkspaceFilePath(path)
  return cleanPath && cleanPath.includes('.') ? cleanPath : ''
}

function renderInlineMarkdown(text: string, keyPrefix: string, onOpenFile?: (path: string) => void): ReactNode[] {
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
      const src = safeMarkdownImageSrc(imageMatch?.[2] ?? '')
      nodes.push(src
        ? <img className="ai-markdown-image" key={key} src={src} alt={imageMatch?.[1]?.trim() || '预览图片'} loading="lazy" />
        : token)
    } else if (token.startsWith('`')) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>)
    } else if (token.startsWith('**') || token.startsWith('__')) {
      nodes.push(<strong key={key}>{renderInlineMarkdown(token.slice(2, -2), key, onOpenFile)}</strong>)
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      const label = linkMatch?.[1] ?? ''
      const rawHref = linkMatch?.[2] ?? ''
      const workspaceFilePath = onOpenFile ? markdownWorkspaceFilePath(rawHref) : ''
      const href = workspaceFilePath ? '' : safeMarkdownHref(rawHref)
      nodes.push(workspaceFilePath
        ? (
          <button
            type="button"
            className="ai-markdown-file-link"
            key={key}
            onClick={() => onOpenFile?.(workspaceFilePath)}
          >
            {renderInlineMarkdown(label, key, onOpenFile)}
          </button>
        )
        : href
          ? <a key={key} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel={href.startsWith('http') ? 'noreferrer' : undefined}>{renderInlineMarkdown(linkMatch?.[1] ?? '', key)}</a>
          : token)
    } else if (token.startsWith('*')) {
      nodes.push(<em key={key}>{renderInlineMarkdown(token.slice(1, -1), key, onOpenFile)}</em>)
    } else {
      nodes.push(token)
    }
    cursor = start + token.length
    index += 1
  }
  if (cursor < text.length) nodes.push(text.slice(cursor))
  return nodes
}

type MarkdownTableAlignment = 'left' | 'center' | 'right' | undefined

function markdownTableCells(line: string) {
  const source = line.trim()
  if (!source.includes('|')) return null

  const cells: string[] = []
  let cell = ''
  let dividerCount = 0
  let insideCode = false

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index]
    const nextCharacter = source[index + 1]
    if (character === '\\' && (nextCharacter === '|' || nextCharacter === '\\')) {
      cell += nextCharacter
      index += 1
      continue
    }
    if (character === '`') {
      insideCode = !insideCode
      cell += character
      continue
    }
    if (character === '|' && !insideCode) {
      cells.push(cell.trim())
      cell = ''
      dividerCount += 1
      continue
    }
    cell += character
  }
  cells.push(cell.trim())

  if (!dividerCount) return null
  if (source.startsWith('|')) cells.shift()
  if (source.endsWith('|') && !source.endsWith('\\|')) cells.pop()
  return cells
}

function markdownTableAlignments(line: string): MarkdownTableAlignment[] | null {
  const cells = markdownTableCells(line)
  if (!cells?.length || cells.some((cell) => !/^:?-{3,}:?$/.test(cell.replace(/\s+/g, '')))) return null
  return cells.map((cell) => {
    const marker = cell.replace(/\s+/g, '')
    if (marker.startsWith(':') && marker.endsWith(':')) return 'center'
    if (marker.endsWith(':')) return 'right'
    if (marker.startsWith(':')) return 'left'
    return undefined
  })
}

function markdownTableAt(lines: string[], index: number) {
  const headers = markdownTableCells(lines[index] ?? '')
  const alignments = markdownTableAlignments(lines[index + 1] ?? '')
  if (!headers?.length || !alignments || headers.length !== alignments.length) return null
  return { headers, alignments }
}

function MarkdownMessage({ text, onOpenFile }: { text: string; onOpenFile?: (path: string) => void }) {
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
    const key = `md-${index}`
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
        <pre key={key} className="ai-markdown-code-block">
          {language ? <span>{language}</span> : null}
          <code>{codeLines.join('\n')}</code>
        </pre>,
      )
      continue
    }
    const table = markdownTableAt(lines, index)
    if (table) {
      const rows: string[][] = []
      index += 2
      while (index < lines.length && lines[index].trim()) {
        const cells = markdownTableCells(lines[index])
        if (!cells) break
        rows.push(table.headers.map((_, cellIndex) => cells[cellIndex] ?? ''))
        index += 1
      }
      blocks.push(
        <div className="ai-markdown-table-scroll" key={key}>
          <table>
            <thead>
              <tr>
                {table.headers.map((header, cellIndex) => (
                  <th key={cellIndex} style={{ textAlign: table.alignments[cellIndex] }}>
                    {renderInlineMarkdown(header, `${key}-head-${cellIndex}`, onOpenFile)}
                  </th>
                ))}
              </tr>
            </thead>
            {rows.length ? (
              <tbody>
                {rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, cellIndex) => (
                      <td key={cellIndex} style={{ textAlign: table.alignments[cellIndex] }}>
                        {renderInlineMarkdown(cell, `${key}-row-${rowIndex}-${cellIndex}`, onOpenFile)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ) : null}
          </table>
        </div>,
      )
      continue
    }
    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/)
    if (heading) {
      const HeadingTag = `h${heading[1].length + 2}` as 'h3' | 'h4' | 'h5'
      blocks.push(<HeadingTag key={key}>{renderInlineMarkdown(heading[2], key, onOpenFile)}</HeadingTag>)
      index += 1
      continue
    }
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = []
      while (index < lines.length && /^[-*]\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^[-*]\s+/, ''))
        index += 1
      }
      blocks.push(<ul key={key}>{items.map((item, itemIndex) => <li key={itemIndex}>{renderInlineMarkdown(item, `${key}-${itemIndex}`, onOpenFile)}</li>)}</ul>)
      continue
    }
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = []
      while (index < lines.length && /^\d+[.)]\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^\d+[.)]\s+/, ''))
        index += 1
      }
      blocks.push(<ol key={key}>{items.map((item, itemIndex) => <li key={itemIndex}>{renderInlineMarkdown(item, `${key}-${itemIndex}`, onOpenFile)}</li>)}</ol>)
      continue
    }
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = []
      while (index < lines.length && lines[index].trim().startsWith('>')) {
        quoteLines.push(lines[index].trim().replace(/^>\s?/, ''))
        index += 1
      }
      blocks.push(<blockquote key={key}>{quoteLines.map((quote, quoteIndex) => <p key={quoteIndex}>{renderInlineMarkdown(quote, `${key}-${quoteIndex}`, onOpenFile)}</p>)}</blockquote>)
      continue
    }
    const paragraphLines = [trimmed]
    index += 1
    while (
      index < lines.length
      && lines[index].trim()
      && !lines[index].trim().startsWith('```')
      && !/^(#{1,3})\s+/.test(lines[index].trim())
      && !/^[-*]\s+/.test(lines[index].trim())
      && !/^\d+[.)]\s+/.test(lines[index].trim())
      && !lines[index].trim().startsWith('>')
      && !markdownTableAt(lines, index)
    ) {
      paragraphLines.push(lines[index].trim())
      index += 1
    }
    blocks.push(<p key={key}>{renderInlineMarkdown(paragraphLines.join(' '), key, onOpenFile)}</p>)
  }
  return <div className="ai-markdown-message">{blocks}</div>
}

function commandGroupTitle(item: CommandThreadItem) {
  const failed = item.commands.some((command) => command.status === 'failed')
  const running = item.commands.some((command) => command.status === 'running')
  if (item.commands.length === 1) {
    const command = item.commands[0]
    const verb = command.status === 'failed' ? '运行失败' : command.status === 'running' ? '正在运行' : '已运行'
    return `${verb} ${shortCommandLabel(command.command)}`
  }
  if (failed) return `运行了 ${item.commands.length} 条命令，部分失败`
  if (running) return `正在运行 ${item.commands.length} 条命令`
  return `已运行 ${item.commands.length} 条命令`
}

function commandStatusLabel(command: CommandDisplay) {
  if (command.status === 'failed') return command.exitCode === null ? '失败' : `失败 ${command.exitCode}`
  if (command.status === 'running') return '运行中'
  return command.exitCode === null ? '完成' : `完成 ${command.exitCode}`
}

function commandVerbLabel(command: CommandDisplay) {
  if (command.status === 'failed') return '运行失败'
  if (command.status === 'running') return '正在运行'
  return '已运行'
}

function fileGroupTitle(item: FileThreadItem) {
  if (item.files.length === 1) return `编辑了 ${item.files[0].path}`
  return `编辑了 ${item.files.length} 个文件`
}

function ReasoningThreadMessage({
  item,
  onOpenFile,
}: {
  item: MessageThreadItem
  onOpenFile?: (path: string) => void
}) {
  const completed = item.eventType === 'reasoning_complete' || item.completed
  return (
    <ProcessDetails className={`ai-editor-process-block is-reasoning ${completed ? '' : 'is-running'}`} collapsed={Boolean(completed)}>
      <summary>
        <BrainCircuit size={15} />
        {completed ? <span>思考摘要</span> : <RunningText>正在思考</RunningText>}
        <span className="ai-editor-process-chevron" aria-hidden="true">{'>'}</span>
      </summary>
      <div className="ai-editor-process-detail ai-editor-reasoning-detail">
        <MarkdownMessage text={item.body} onOpenFile={onOpenFile} />
      </div>
    </ProcessDetails>
  )
}

function ThreadMessage({
  item,
  compact: dense = false,
  onOpenFile,
  onCopy,
  workspaceId,
  previewVersion,
}: {
  item: MessageThreadItem
  compact?: boolean
  onOpenFile?: (path: string) => void
  onCopy?: (text: string) => void
  workspaceId: string
  previewVersion: string
}) {
  if (item.eventType === 'reasoning_delta' || item.eventType === 'reasoning_complete') {
    return <ReasoningThreadMessage item={item} onOpenFile={onOpenFile} />
  }
  const showActions = item.role === 'assistant' && item.completed && !dense
  const hasBody = Boolean(item.body.trim())
  const attachments = item.attachments ?? []
  const userAttachments = item.role === 'user' ? attachments : []
  const messageAttachments = item.role === 'user' ? [] : attachments
  const message = (
    <article className={`ai-editor-message is-${item.role} ${dense ? 'is-compact' : ''} ${!hasBody ? 'has-no-body' : ''}`}>
      {messageAttachments.length ? <ImageResultsThreadItemView item={{ kind: 'images', id: `attachments-${item.id}`, images: messageAttachments }} workspaceId={workspaceId} previewVersion={previewVersion} /> : null}
      {hasBody ? (
        item.role === 'assistant' ? <MarkdownMessage text={item.body} onOpenFile={onOpenFile} /> : <p>{item.body}</p>
      ) : null}
      <UserErrorMeta errorId={item.errorId} className="ai-editor-message-error-meta" />
      {item.eventType === 'codex_delta' ? <span className="ai-editor-stream-caret" aria-hidden="true" /> : null}
      {showActions ? (
        <footer className="ai-editor-message-actions" aria-label="回答操作">
          <time dateTime={item.at}>{messageActionTimeLabel(item.at)}</time>
          <button type="button" aria-label="复制" title="复制" onClick={() => onCopy?.(item.body)}>
            <Copy size={14} aria-hidden="true" />
          </button>
        </footer>
      ) : null}
    </article>
  )
  if (item.role === 'user' && userAttachments.length) {
    return (
      <div className="ai-editor-user-message-wrap">
        {userAttachments.length ? (
          <ImageResultsThreadItemView item={{ kind: 'images', id: `attachments-${item.id}`, images: userAttachments }} workspaceId={workspaceId} previewVersion={previewVersion} />
        ) : null}
        {hasBody ? message : null}
      </div>
    )
  }
  return (
    message
  )
}

function loadImageResultPreviewUrl(workspaceId: string, image: ImageResultDisplay) {
  const cachedUrl = cachedImagePreviewUrl(workspaceId, image)
  if (cachedUrl) return Promise.resolve(cachedUrl)
  const requestKey = imagePreviewRequestKey(workspaceId, image)
  let request = imagePreviewInflight.get(requestKey)
  if (!request) {
    request = withTimeout(createAiWorkspaceImagePreviewUrl(workspaceId, image), imagePreviewLoadTimeoutMs, '图片预览加载超时')
      .then((url) => {
        rememberImagePreviewUrl(workspaceId, image, url)
        return url
      })
      .finally(() => {
        imagePreviewInflight.delete(requestKey)
      })
    imagePreviewInflight.set(requestKey, request)
  }
  return request
}

function ImageResultCard({
  workspaceId,
  image,
  previewVersion,
  onPreview,
}: {
  workspaceId: string
  image: ImageResultDisplay
  previewVersion: string
  onPreview: (image: ImageResultDisplay, src: string, anchor: ImagePreviewAnchor) => void
}) {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const aliveRef = useRef(true)
  const initialPreviewUrl = workspaceId && image.path ? cachedImagePreviewUrl(workspaceId, image) : ''
  const [previewUrl, setPreviewUrl] = useState(initialPreviewUrl)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const localPreviewUrl = typeof image.previewUrl === 'string' ? image.previewUrl : ''
  const previewImage = useMemo(() => ({
    path: image.path,
    size: image.size,
    updatedAt: image.updatedAt,
    previewUrl: image.previewUrl,
  }), [image.path, image.previewUrl, image.size, image.updatedAt])
  const displayPreviewUrl = localPreviewUrl || previewUrl
  const previewKey = useMemo(() => (
    workspaceId && previewImage.path ? imagePreviewRequestKey(workspaceId, previewImage) : ''
  ), [previewImage, workspaceId])
  const previewKeyRef = useRef(previewKey)

  useEffect(() => () => {
    aliveRef.current = false
  }, [])

  useEffect(() => {
    previewKeyRef.current = previewKey
    setPreviewUrl(localPreviewUrl || (workspaceId && previewImage.path ? cachedImagePreviewUrl(workspaceId, previewImage) : ''))
    setError('')
  }, [localPreviewUrl, previewImage, previewKey, previewVersion, workspaceId])

  const loadPreviewUrl = useCallback(async () => {
    if (!workspaceId || !previewImage.path) return ''
    if (localPreviewUrl) return localPreviewUrl
    if (previewUrl) return previewUrl
    const activeKey = previewKey
    setLoading(true)
    setError('')
    try {
      const nextUrl = await loadImageResultPreviewUrl(workspaceId, previewImage)
      if (aliveRef.current && previewKeyRef.current === activeKey) setPreviewUrl(nextUrl)
      return nextUrl
    } catch (loadError) {
      if (aliveRef.current && previewKeyRef.current === activeKey) setError(friendlyError(loadError))
      return ''
    } finally {
      if (aliveRef.current && previewKeyRef.current === activeKey) setLoading(false)
    }
  }, [localPreviewUrl, previewImage, previewKey, previewUrl, workspaceId])

  useEffect(() => {
    if (!workspaceId || !previewImage.path || displayPreviewUrl || error) return
    void loadPreviewUrl()
  }, [displayPreviewUrl, error, loadPreviewUrl, previewImage.path, workspaceId])

  async function openPreview(event: ReactMouseEvent<HTMLButtonElement>) {
    if (!workspaceId || !previewImage.path || (loading && !displayPreviewUrl)) return
    const target = event.currentTarget
    const rect = target.getBoundingClientRect()
    const imageElement = target.querySelector('img')
    const anchor: ImagePreviewAnchor = {
      rect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
      naturalWidth: imageElement?.naturalWidth || rect.width,
      naturalHeight: imageElement?.naturalHeight || rect.height,
    }
    const nextPreviewUrl = displayPreviewUrl || await loadPreviewUrl()
    if (nextPreviewUrl) onPreview(previewImage, nextPreviewUrl, anchor)
  }

  return (
    <div className="ai-editor-image-result-card" ref={cardRef}>
      <button
        type="button"
        className={`ai-editor-image-result-preview ${displayPreviewUrl ? 'has-preview' : ''}`}
        aria-label={`预览 ${image.path}`}
        disabled={loading && !displayPreviewUrl}
        onClick={(event) => void openPreview(event)}
      >
        {displayPreviewUrl ? (
          <img
            src={displayPreviewUrl}
            alt={fileNameFromPath(image.path)}
            loading="lazy"
            decoding="async"
            onLoad={() => setError('')}
            onError={() => {
              forgetImagePreviewUrl(workspaceId, previewImage)
              setPreviewUrl('')
              setLoading(false)
              setError('图片预览加载失败，请稍后重试')
            }}
          />
        ) : loading ? (
          <Loader2 className="ai-editor-spinner" size={22} aria-hidden="true" />
        ) : (
          <>
            <ImagePlus size={22} aria-hidden="true" />
            <span>{fileNameFromPath(image.path)}</span>
          </>
        )}
      </button>
      {error ? <span className="ai-editor-image-result-error">{error}</span> : null}
    </div>
  )
}
function ImageResultsThreadItemView({
  item,
  workspaceId,
  previewVersion,
}: {
  item: ImageThreadItem
  workspaceId: string
  previewVersion: string
}) {
  const [previewImage, setPreviewImage] = useState<ImagePreviewState | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [downloadError, setDownloadError] = useState('')
  const previewCloseTimer = useRef<number | null>(null)

  const closeImagePreview = useCallback(() => {
    setPreviewOpen(false)
    if (previewCloseTimer.current) window.clearTimeout(previewCloseTimer.current)
    previewCloseTimer.current = window.setTimeout(() => {
      setPreviewImage(null)
      setDownloadError('')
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

  function openImagePreview(image: ImageResultDisplay, src: string, anchor: ImagePreviewAnchor) {
    if (previewCloseTimer.current) {
      window.clearTimeout(previewCloseTimer.current)
      previewCloseTimer.current = null
    }
    setPreviewImage({
      src,
      image,
      rect: anchor.rect,
      targetRect: fitImagePreviewRect(anchor.naturalWidth, anchor.naturalHeight),
    })
    setDownloadError('')
    setPreviewOpen(false)
    window.requestAnimationFrame(() => setPreviewOpen(true))
  }

  async function downloadPreviewImage() {
    if (!workspaceId || !previewImage?.image.path) return
    try {
      const download = await fetchAiWorkspaceDownload(workspaceId, previewImage.image.path)
      triggerBlobDownload(download.blob, download.filename)
    } catch (downloadImageError) {
      setDownloadError(friendlyError(downloadImageError))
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
    <section className="ai-editor-image-results" aria-label="本次生成的图片">
      <div className="ai-editor-image-result-grid">
        {item.images.map((image) => (
          <ImageResultCard
            workspaceId={workspaceId}
            image={image}
            previewVersion={previewVersion}
            onPreview={openImagePreview}
            key={image.path}
          />
        ))}
      </div>
      {previewImage ? (
        <div
          className={`aha-image-lightbox ai-editor-image-lightbox ${previewOpen ? 'is-open' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label="图片预览"
          style={previewStyle}
          onClick={closeImagePreview}
        >
          <figure className="aha-image-lightbox-figure" onClick={(event) => event.stopPropagation()}>
            <img src={previewImage.src} alt="" />
          </figure>
          <div className="ai-editor-image-lightbox-actions" onClick={(event) => event.stopPropagation()}>
            {downloadError ? <span>{downloadError}</span> : null}
            <button type="button" aria-label="下载图片" onClick={() => void downloadPreviewImage()}>
              <Download size={19} aria-hidden="true" />
            </button>
            <button type="button" aria-label="关闭图片预览" onClick={closeImagePreview}>
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}

function ProcessDetails({
  className,
  collapsed,
  children,
}: {
  className: string
  collapsed: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(!collapsed)
  return (
    <details className={className} open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      {children}
    </details>
  )
}

function RunningText({ as = 'span', className, children }: { as?: 'span' | 'code' | 'em'; className?: string; children: string }) {
  const Component = as
  return (
    <Component className={className} data-running-text={children}>
      {children}
    </Component>
  )
}

function CommandProcessBlock({ item, compact: dense = false }: { item: CommandThreadItem; compact?: boolean }) {
  return (
    <ProcessDetails className={`ai-editor-process-block is-command ${dense ? 'is-compact' : ''}`} collapsed={item.collapsed}>
      <summary>
        <Terminal size={15} />
        <RunningText>{commandGroupTitle(item)}</RunningText>
        <span className="ai-editor-process-chevron" aria-hidden="true">{'>'}</span>
      </summary>
      <div className="ai-editor-process-detail">
        {item.commands.map((command) => (
          <details className={`ai-editor-command-row is-${command.status}`} key={command.id}>
            <summary>
              <RunningText>{commandVerbLabel(command)}</RunningText>
              <RunningText as="code">{shortCommandLabel(command.command)}</RunningText>
              <RunningText as="em">{commandStatusLabel(command)}</RunningText>
              <span className="ai-editor-process-chevron" aria-hidden="true">{'>'}</span>
            </summary>
            {command.output ? <pre>{compact(command.output, 1200)}</pre> : null}
          </details>
        ))}
      </div>
    </ProcessDetails>
  )
}

function FileProcessBlock({ item, compact: dense = false }: { item: FileThreadItem; compact?: boolean }) {
  return (
    <ProcessDetails className={`ai-editor-process-block is-files ${dense ? 'is-compact' : ''}`} collapsed={item.collapsed}>
      <summary>
        <FileText size={15} />
        <span>{fileGroupTitle(item)}</span>
        <span className="ai-editor-process-chevron" aria-hidden="true">{'>'}</span>
      </summary>
      <div className="ai-editor-process-detail">
        {item.files.map((file) => (
          <div className="ai-editor-file-row" key={file.path}>
            <span>已编辑</span>
            <code>{file.path}</code>
            {file.lineCount ? <em>约 {file.lineCount} 行</em> : null}
          </div>
        ))}
      </div>
    </ProcessDetails>
  )
}

function RunningStatusMessage({ item }: { item: RunningStatusThreadItem }) {
  if (item.imageState) {
    return <AiImageGenerationStatus state={item.imageState} detail={item.label} />
  }
  if (item.mode === 'file' && item.files?.length) {
    return (
      <ProcessDetails className={`ai-editor-process-block is-files ${item.active === false ? '' : 'is-running'}`} collapsed>
        <summary>
          <FileText size={15} />
          {item.active === false ? <span>{item.label}</span> : <RunningText>{item.label}</RunningText>}
          <span className="ai-editor-process-chevron" aria-hidden="true">{'>'}</span>
        </summary>
        <div className="ai-editor-process-detail">
          {item.files.map((file) => (
            <div className="ai-editor-file-row" key={file.path}>
              <span>{item.active === false ? '已更新' : '正在编辑'}</span>
              <code>{file.path}</code>
            </div>
          ))}
        </div>
      </ProcessDetails>
    )
  }

  return (
    <div className="ai-editor-running-wrap" role="status" aria-live="polite">
      <div className={`ai-editor-running-status is-${item.mode}`}>
        {item.active === false ? <span>{item.label}</span> : <RunningText>{item.label}</RunningText>}
      </div>
    </div>
  )
}

function LogMessageRow({ item }: { item: LogMessageItem }) {
  const titleMatch = item.title.match(/^\[([^\]]+)]\s*(.*)$/)
  const time = titleMatch?.[1] ?? ''
  const title = titleMatch?.[2] || item.title
  const compactBody = item.body && !item.body.includes('\n') && item.body.length <= 140
  const icon = item.tone === 'assistant'
    ? <MessageCircle size={17} />
    : item.tone === 'success'
      ? <Check size={17} />
      : item.tone === 'error'
        ? <X size={17} />
        : item.tone === 'progress'
          ? <Loader2 className="ai-editor-spinner" size={17} />
          : <Sparkles size={17} />
  if (!item.body || compactBody) {
    return (
      <div className={`ai-editor-log-line is-${item.tone}`}>
        <span className="ai-editor-log-icon" aria-hidden="true">{icon}</span>
        <span className="ai-editor-log-copy">
          <span className="ai-editor-log-title">
            <strong>{title}</strong>
            {time ? <time>{time}</time> : null}
          </span>
          {item.body ? <em>{item.body}</em> : null}
        </span>
      </div>
    )
  }

  return (
    <details className={`ai-editor-log-entry is-message is-${item.tone}`}>
      <summary>
        <span className="ai-editor-log-icon" aria-hidden="true">{icon}</span>
        <span className="ai-editor-log-title">
          <strong>{title}</strong>
          {time ? <time>{time}</time> : null}
        </span>
        <span className="ai-editor-process-chevron" aria-hidden="true">{'>'}</span>
      </summary>
      <pre>{item.body}</pre>
    </details>
  )
}

function LogCommandRow({ item }: { item: LogCommandItem }) {
  const command = item.command
  const friendlyTitle = `执行 ${shortCommandLabel(command.command)} 命令`
  return (
    <details className={`ai-editor-log-entry is-command is-${command.status}`}>
      <summary>
        <span className="ai-editor-log-icon" aria-hidden="true"><Terminal size={17} /></span>
        <span className="ai-editor-log-title"><strong>{friendlyTitle}</strong></span>
        <span className="ai-editor-process-chevron" aria-hidden="true">{'>'}</span>
      </summary>
      <div className="ai-editor-log-technical-detail">
        <span>技术详情</span>
        <code>{shortCommandLabel(command.command)}</code>
      </div>
      {command.output ? <pre>{compact(command.output, 1800)}</pre> : <p>这项检查没有额外信息。</p>}
    </details>
  )
}

function LogFilesRow({ item }: { item: LogFilesItem }) {
  return (
    <details className="ai-editor-log-entry is-files">
      <summary>
        <span className="ai-editor-log-icon" aria-hidden="true"><FileText size={17} /></span>
        <span className="ai-editor-log-title"><strong>文件已更新</strong></span>
        <em>{item.files.length} 个文件</em>
        <span className="ai-editor-process-chevron" aria-hidden="true">{'>'}</span>
      </summary>
      <div className="ai-editor-log-file-list">
        {item.files.map((file) => (
          <div className="ai-editor-file-row" key={file.path}>
            <span>已编辑</span>
            <code>{file.path}</code>
            {file.lineCount ? <em>约 {file.lineCount} 行</em> : null}
          </div>
        ))}
      </div>
    </details>
  )
}

function LogView({
  items,
  showDebug,
  hiddenDebugCount,
  onToggleDebug,
}: {
  items: LogItem[]
  showDebug: boolean
  hiddenDebugCount: number
  onToggleDebug: (value: boolean) => void
}) {
  const viewRef = useRef<HTMLElement | null>(null)
  const shouldFollowLatestRef = useRef(true)
  const hasPositionedRef = useRef(false)
  const lastItemId = items.at(-1)?.id ?? ''
  useEffect(() => {
    const view = viewRef.current
    if (!view || (!shouldFollowLatestRef.current && hasPositionedRef.current)) return
    const frame = window.requestAnimationFrame(() => {
      view.scrollTo({
        top: view.scrollHeight,
        behavior: hasPositionedRef.current ? 'smooth' : 'auto',
      })
      hasPositionedRef.current = true
    })
    return () => window.cancelAnimationFrame(frame)
  }, [lastItemId, showDebug])

  function handleLogScroll() {
    const view = viewRef.current
    if (!view) return
    shouldFollowLatestRef.current = view.scrollHeight - view.scrollTop - view.clientHeight < 96
  }

  const debugToggle = hiddenDebugCount ? (
    <label className="ai-editor-log-toggle">
      <input type="checkbox" checked={showDebug} onChange={(event) => onToggleDebug(event.currentTarget.checked)} />
      <span>显示技术记录</span>
      {!showDebug ? <em>{hiddenDebugCount}</em> : null}
    </label>
  ) : null
  if (!items.length) {
    return (
      <section ref={viewRef} className="ai-editor-log-view is-empty">
        <header className="ai-editor-log-header">
          <span><strong>工作记录</strong><small>AI 的处理过程会显示在这里</small></span>
          {debugToggle}
        </header>
        <div className="ai-editor-log-empty-copy">
          <Sparkles size={22} />
          <span>还没有工作记录</span>
        </div>
      </section>
    )
  }
  return (
    <section ref={viewRef} className="ai-editor-log-view" aria-label="工作记录" onScroll={handleLogScroll}>
      <header className="ai-editor-log-header">
        <span><strong>工作记录</strong><small>已自动定位到最新进展</small></span>
        {debugToggle}
      </header>
      <div className="ai-editor-log-list">
        {items.map((item) => {
          if (item.kind === 'command') return <LogCommandRow item={item} key={`command-${item.id}`} />
          if (item.kind === 'files') return <LogFilesRow item={item} key={`files-${item.id}`} />
          return <LogMessageRow item={item} key={`message-${item.id}`} />
        })}
      </div>
    </section>
  )
}

function ProcessThreadItemView({
  item,
  workspaceId,
  previewVersion,
  compact = false,
  onOpenFile,
  onCopy,
}: {
  item: ProcessThreadItem
  workspaceId: string
  previewVersion: string
  compact?: boolean
  onOpenFile?: (path: string) => void
  onCopy?: (text: string) => void
}) {
  if (item.kind === 'message') return <ThreadMessage item={item} workspaceId={workspaceId} previewVersion={previewVersion} compact={compact} onOpenFile={onOpenFile} onCopy={onCopy} />
  if (item.kind === 'commands') return <CommandProcessBlock item={item} compact={compact} />
  return <FileProcessBlock item={item} compact={compact} />
}

function SummaryThreadItemView({
  item,
  workspaceId,
  previewVersion,
  onOpenFile,
  onCopy,
}: {
  item: SummaryThreadItem
  workspaceId: string
  previewVersion: string
  onOpenFile?: (path: string) => void
  onCopy?: (text: string) => void
}) {
  const meta = [
    item.commandCount ? `${item.commandCount} 条命令` : '',
    item.fileCount ? `${item.fileCount} 个文件` : '',
  ].filter(Boolean).join(' · ')
  if (!item.children.length) {
    return (
      <div className="ai-editor-run-summary is-pending" role="status" aria-live="polite">
        <span>{item.title}</span>
      </div>
    )
  }
  return (
    <details className="ai-editor-run-summary" open={item.open || undefined}>
      <summary>
        <span>{item.title}</span>
        {meta ? <em>{meta}</em> : null}
        <span className="ai-editor-process-chevron" aria-hidden="true">{'>'}</span>
      </summary>
      <div className="ai-editor-run-summary-detail">
        {item.children.map((child) => (
          <ProcessThreadItemView
            key={`${child.id}-${child.kind === 'message' ? 'message' : child.collapsed ? 'closed' : 'open'}`}
            item={child}
            workspaceId={workspaceId}
            previewVersion={previewVersion}
            compact
            onOpenFile={onOpenFile}
            onCopy={onCopy}
          />
        ))}
      </div>
    </details>
  )
}

function ThreadItemView({
  item,
  workspaceId,
  previewVersion,
  onOpenFile,
  onCopy,
}: {
  item: ThreadItem
  workspaceId: string
  previewVersion: string
  onOpenFile?: (path: string) => void
  onCopy?: (text: string) => void
}) {
  if (item.kind === 'summary') return <SummaryThreadItemView item={item} workspaceId={workspaceId} previewVersion={previewVersion} onOpenFile={onOpenFile} onCopy={onCopy} />
  if (item.kind === 'images') return <ImageResultsThreadItemView item={item} workspaceId={workspaceId} previewVersion={previewVersion} />
  if (item.kind === 'running-status') return <RunningStatusMessage item={item} />
  return <ProcessThreadItemView item={item} workspaceId={workspaceId} previewVersion={previewVersion} onOpenFile={onOpenFile} onCopy={onCopy} />
}

function friendlyError(error: unknown) {
  const code = getApiErrorCode(error)
  const status = getApiErrorStatus(error)
  const raw = error instanceof Error ? error.message : String(error)
  if (code === 'AI_WORKSPACE_DISABLED' || raw.includes('AI_WORKSPACE_DISABLED')) return 'AI 工作区暂未开放，后端开关打开后才能使用。'
  if (code === 'AI_WORKSPACE_RUNNING' || raw.includes('AI_WORKSPACE_RUNNING')) return '当前工作区已经有任务在运行。'
  if (code === 'AI_WORKSPACE_RUNNING_LIMIT' || raw.includes('AI_WORKSPACE_RUNNING_LIMIT')) return '当前账号已经有工作区任务在运行。'
  if (code === 'AI_WORKSPACE_MODEL_INVALID') return '模型选项已更新，请重新选择后发送。'
  if (code === 'AI_WORKSPACE_REASONING_EFFORT_INVALID') return '推理强度选项已更新，请重新选择后发送。'
  if (['AI_WORKSPACE_FILE_CONFLICT', 'EXPECTED_UPDATED_AT'].includes(code)) return '文件已被其他操作更新，请重新打开后再保存。'
  if (code === 'DATA_CONFLICT') return '数据已被其他操作更新，请刷新后重试。'
  if (code === 'AI_WORKSPACE_PROTECTED_PATH') return '系统目录或平台配置文件不能直接编辑。'
  if (code === 'AI_WORKSPACE_FILE_NOT_FOUND') return '文件不存在，请刷新文件树后重试。'
  if (code === 'AI_WORKSPACE_BINARY_FILE') return '这个文件不是文本文件，可以下载后查看。'
  if (code === 'AI_WORKSPACE_FILE_TOO_LARGE') return '这个文件太大，不能直接预览。'
  if (code === 'AI_WORKSPACE_PREVIEW_TOKEN_INVALID') return '预览链接已过期，请刷新预览。'
  if (code === 'AI_WORKSPACE_CONTEXT_PATH_NOT_FOUND') return '引用的文件已不存在，请刷新文件树后重选。'
  if (code === 'AI_WORKSPACE_CONTEXT_PATH_INVALID') return '不能引用系统目录或平台配置文件。'
  if (code === 'AI_WORKSPACE_CONTEXT_PATH_TYPE_MISMATCH') return '引用文件类型已变化，请刷新文件树后重选。'
  if (status === 401 || code === 'UNAUTHORIZED') return '登录状态已失效，请重新登录。'
  return toUserError(error, '操作失败，请稍后重试').message
}

function promptOptimizeValidationMessage(error: unknown) {
  const detail = friendlyError(error)
    .replace(/^VALIDATION_ERROR:\s*/i, '')
    .replace(/^BAD_REQUEST:\s*/i, '')
    .trim()
  if (detail && !/^(bad request|validation error)$/i.test(detail)) return detail
  return '请再具体描述一些内容，例如要优化的页面、目标和期望效果。'
}

async function fetchWorkspaceRuntimeConfigText(workspaceId: string) {
  try {
    return await fetchAiWorkspaceFile(workspaceId, 'aha-ai.json')
  } catch {
    return fetchAiWorkspaceFile(workspaceId, 'lychee-ai.json')
  }
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function dedupeEvents(events: AiWorkspaceEvent[]) {
  const map = new Map<string, AiWorkspaceEvent>()
  events.forEach((event, index) => {
    const payload = event.payload && typeof event.payload === 'object' && !Array.isArray(event.payload)
      ? event.payload as Record<string, unknown>
      : null
    const streamId = typeof payload?.streamId === 'string' ? payload.streamId.trim() : ''
    const streamKind = event.type === 'codex' || event.type === 'codex_delta'
      ? 'assistant'
      : event.type === 'reasoning_complete' || event.type === 'reasoning_delta'
        ? 'reasoning'
        : event.type === 'command_complete' || event.type === 'command_failed' || event.type === 'command_delta'
          ? 'command'
          : ''
    const key = streamId && streamKind
      ? `stream:${streamKind}:${streamId}`
      : event.id || workspaceAgentRenderKey(event, index)
    const previous = map.get(key)
    const previousPayload = previous?.payload && typeof previous.payload === 'object' && !Array.isArray(previous.payload)
      ? previous.payload as Record<string, unknown>
      : null
    const previousIsComplete = previousPayload?.replace === true
      || previous?.type === 'codex'
      || previous?.type === 'reasoning_complete'
      || previous?.type === 'command_complete'
      || previous?.type === 'command_failed'
    const currentIsDelta = workspaceDeltaEventTypes.has(event.type)
    if (previousIsComplete && currentIsDelta) return
    map.set(key, event)
  })
  return Array.from(map.values()).sort((left, right) => {
    const leftTime = new Date(left.at).getTime()
    const rightTime = new Date(right.at).getTime()
    return (Number.isNaN(leftTime) ? 0 : leftTime) - (Number.isNaN(rightTime) ? 0 : rightTime)
  })
}

function clampChatWidth(value: number) {
  if (typeof window === 'undefined') return value
  const max = Math.min(560, Math.max(360, window.innerWidth * 0.34))
  return Math.min(Math.max(value, 320), max)
}

function clampFileTreeWidth(value: number) {
  if (typeof window === 'undefined') return value
  const max = Math.min(640, Math.max(320, window.innerWidth * 0.5))
  return Math.min(Math.max(value, 180), max)
}

export function AiProjectEditorPage({
  projectId,
  authReady,
  canUseWorkspace,
  requireAuth,
  showNotice,
}: {
  projectId: string
  authReady: boolean
  canUseWorkspace: boolean
  requireAuth: (message?: string) => boolean
  showNotice?: (notice: string | UserError, kind?: 'status' | 'error') => void
}) {
  const [workspaceId, setWorkspaceId] = useState(projectId === 'new' ? '' : projectId)
  const [project, setProject] = useState<AiWorkspaceProject | null>(null)
  const [activeView, setActiveView] = useState<EditorView>('preview')
  const [workspaceTutorialSource, setWorkspaceTutorialSource] = useState<WorkspaceTutorialSource>(null)
  const [conversationIntroDismissed, setConversationIntroDismissed] = useState(false)
  const [chatWidth, setChatWidth] = useState(() => clampChatWidth(400))
  const [fileTreeWidth, setFileTreeWidth] = useState(() => clampFileTreeWidth(220))
  const [workspaceFullscreen, setWorkspaceFullscreen] = useState(false)
  const [input, setInput] = useState('')
  const [promptOptimizing, setPromptOptimizing] = useState(false)
  const [promptOptimizeUndo, setPromptOptimizeUndo] = useState<{ before: string; optimized: string } | null>(null)
  const promptOptimizeInFlightRef = useRef(false)
  const promptOptimizeRetryRef = useRef<{ prompt: string; requestId: string } | null>(null)
  const [mobileVoiceListening, setMobileVoiceListening] = useState(false)
  const [conversationIntroExiting, setConversationIntroExiting] = useState(false)
  const [selectedStarterId, setSelectedStarterId] = useState('')
  const [events, setEvents] = useState<AiWorkspaceEvent[]>([])
  const [agentState, dispatchAgent] = useReducer(workspaceAgentReducer, undefined, () => createWorkspaceAgentState())
  const [files, setFiles] = useState<AiWorkspaceFile[]>([])
  const [collapsedFileDirs, setCollapsedFileDirs] = useState<Set<string>>(() => new Set())
  const [selectedPath, setSelectedPath] = useState('')
  const [selectedContent, setSelectedContent] = useState<string | null>('')
  const [selectedOriginalContent, setSelectedOriginalContent] = useState<string | null>('')
  const [selectedFileLoading, setSelectedFileLoading] = useState(false)
  const [selectedFileSaving, setSelectedFileSaving] = useState(false)
  const [selectedFileSaveError, setSelectedFileSaveError] = useState('')
  const [selectedImagePreviewUrl, setSelectedImagePreviewUrl] = useState('')
  const [selectedImageLoading, setSelectedImageLoading] = useState(false)
  const [fileReadError, setFileReadError] = useState('')
  const [fileContextMenu, setFileContextMenu] = useState<FileContextMenuState | null>(null)
  const [fileDeletingPath, setFileDeletingPath] = useState('')
  const [fileMovingPath, setFileMovingPath] = useState('')
  const [fileDraggingPath, setFileDraggingPath] = useState('')
  const [contextMenuOpen, setContextMenuOpen] = useState(false)
  const [contextActiveIndex, setContextActiveIndex] = useState(0)
  const [contextPaths, setContextPaths] = useState<AiWorkspaceContextPath[]>([])
  const [contextCaret, setContextCaret] = useState<number | null>(null)
  const [previewEntryUrl, setPreviewEntryUrl] = useState('')
  const [previewDataRuntime, setPreviewDataRuntime] = useState<AiWorkspacePreviewDataRuntime | null>(null)
  const [previewError, setPreviewError] = useState('')
  const [previewReloadNonce, setPreviewReloadNonce] = useState(0)
  const [previewVersion, setPreviewVersion] = useState('')
  const [loadingProject, setLoadingProject] = useState(false)
  const [creatingDraftWorkspace, setCreatingDraftWorkspace] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [lycheeBalance, setLycheeBalance] = useState<number | null>(null)
  const [lycheeLoading, setLycheeLoading] = useState(false)
  const [mobilePreviewRefreshing, setMobilePreviewRefreshing] = useState(false)
  const [mobileActivityEnabled, setMobileActivityEnabled] = useState(readMobileActivityEnabled)
  const [mobileActivityPhase, setMobileActivityPhase] = useState<MobileWorkspaceActivityPhase>('idle')
  const [reasoningOptions, setReasoningOptions] = useState<AiWorkspaceReasoningOption[]>([])
  const [selectedReasoningEffort, setSelectedReasoningEffort] = useState<AiWorkspaceReasoningEffort | ''>('')
  const [reasoningMenuOpen, setReasoningMenuOpen] = useState(false)
  const [reasoningOptionsError, setReasoningOptionsError] = useState('')
  const [showDebugLogs, setShowDebugLogs] = useState(false)
  const [imageMenuOpen, setImageMenuOpen] = useState(false)
  const [fileUploading, setFileUploading] = useState(false)
  const [skillUsageDetail, setSkillUsageDetail] = useState<AiSkillDetail | null>(null)
  const [skillUsageReadmeLoading, setSkillUsageReadmeLoading] = useState(false)
  const [skillUsageReadmeError, setSkillUsageReadmeError] = useState('')
  const [imageUploading, setImageUploading] = useState(false)
  const [imageGenerateOpen, setImageGenerateOpen] = useState(false)
  const [imageGenerating, setImageGenerating] = useState(false)
  const [runtimeConfigDetected, setRuntimeConfigDetected] = useState(false)
  const [composeImages, setComposeImages] = useState<ComposeImageDraft[]>([])
  const [composeDragActive, setComposeDragActive] = useState(false)
  const [imageGenerateForm, setImageGenerateForm] = useState<ImageGenerateForm>({
    prompt: '',
    style: '',
    targetPath: defaultImageGenerateTargetPath,
    filename: '',
  })
  const [publishing, setPublishing] = useState(false)
  const [publishOpen, setPublishOpen] = useState(false)
  const [publishForm, setPublishForm] = useState<PublishForm>({
    title: '',
    description: '',
    galleryTag: '',
    skillCategory: '',
    visibility: '',
    allowRemix: true,
    allowStateSharing: false,
  })
  const [publishCover, setPublishCover] = useState<PublishCoverDraft | null>(null)
  const [coverDragActive, setCoverDragActive] = useState(false)
  const [publishResult, setPublishResult] = useState<PublishAiWorkspaceResponse | PublishAiSkillResponse | null>(null)
  const shellRef = useRef<HTMLElement | null>(null)
  const threadRef = useRef<HTMLDivElement | null>(null)
  const workspaceRef = useRef<HTMLElement | null>(null)
  const previewFrameRef = useRef<HTMLIFrameElement | null>(null)
  const firstCreatedTutorialRequestedRef = useRef(
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('welcomeTutorial') === '1',
  )
  const draftWorkspaceRequestRef = useRef<Promise<AiWorkspaceProject> | null>(null)
  const sendSubmissionLockRef = useRef(false)
  const publishLockRef = useRef(false)
  const lastPublishedSignatureRef = useRef('')
  const workspaceFileInputRef = useRef<HTMLInputElement | null>(null)
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const imageToolsRef = useRef<HTMLDivElement | null>(null)
  const coverInputRef = useRef<HTMLInputElement | null>(null)
  const publishCoverRef = useRef<PublishCoverDraft | null>(null)
  const publishCoverLoadIdRef = useRef(0)
  const composeTextareaRef = useRef<HTMLTextAreaElement | null>(null)
  const composeHighlightRef = useRef<HTMLDivElement | null>(null)
  const mobileVoiceWaveRef = useRef<HTMLSpanElement | null>(null)
  const mobileVoiceHoldTimerRef = useRef<number | null>(null)
  const mobileVoicePointerRef = useRef<{ pointerId: number; x: number; y: number } | null>(null)
  const mobileVoiceRecognitionRef = useRef<WorkspaceSpeechRecognition | null>(null)
  const mobileVoiceBaseInputRef = useRef('')
  const mobileVoiceActiveRef = useRef(false)
  const mobileVoiceStreamRef = useRef<MediaStream | null>(null)
  const mobileVoiceAudioContextRef = useRef<AudioContext | null>(null)
  const mobileVoiceMeterFrameRef = useRef<number | null>(null)
  const mobileVoiceStartTokenRef = useRef(0)
  const conversationIntroTimerRef = useRef<number | null>(null)
  const contextOptionRefs = useRef<Array<HTMLButtonElement | null>>([])
  const composeImagesRef = useRef<ComposeImageDraft[]>([])
  const sentImagePreviewUrlsRef = useRef<Set<string>>(new Set())
  const selectedImagePreviewUrlRef = useRef('')
  const workspaceDownloadCacheRef = useRef(new Map<string, WorkspaceDownloadCacheEntry>())
  const previewRefreshTimerRef = useRef<number | null>(null)
  const previewReloadTimerRef = useRef<number | null>(null)
  const previewInvalidReloadAtRef = useRef(0)
  const mobileActivitySettleTimerRef = useRef<number | null>(null)
  const mobileActivityRemoveTimerRef = useRef<number | null>(null)
  const mobileActivityAwaitingPreviewRef = useRef(false)
  const mobileActivityPhaseRef = useRef<MobileWorkspaceActivityPhase>('idle')
  const previewEntryUrlRef = useRef('')
  const refreshPreviewRef = useRef<(nextWorkspaceId: string, options?: { reload?: boolean; renewToken?: boolean; silent?: boolean; throwOnError?: boolean }) => void>(() => undefined)
  const reasoningMenuRef = useRef<HTMLDivElement | null>(null)
  const reasoningWorkspaceRef = useRef(workspaceId)
  const reasoningManuallySelectedRef = useRef(false)
  const filesSignatureRef = useRef('')
  const filesByPathRef = useRef(new Map<string, AiWorkspaceFile>())
  const selectedPathRef = useRef('')
  const selectedFileLoadIdRef = useRef(0)
  const defaultViewWorkspaceRef = useRef('')
  const skillUsageReadmeRequestRef = useRef(0)
  const seenEventIdsRef = useRef(new Set<string>())
  const threadShouldStickToBottomRef = useRef(true)
  const lycheeRequestIdRef = useRef(0)
  const resizeDragRef = useRef<{
    pointerId: number
    element: HTMLDivElement
    previousCursor: string
    previousUserSelect: string
    cleanup?: () => void
  } | null>(null)
  const fileTreeResizeDragRef = useRef<{
    pointerId: number
    element: HTMLDivElement
    startX: number
    startWidth: number
    previousCursor: string
    previousUserSelect: string
    cleanup?: () => void
  } | null>(null)

  const mobileChrome = useMobileWorkspaceChrome()
  const running = agentState.running

  const updateMobileActivityPhase = useCallback((phase: MobileWorkspaceActivityPhase) => {
    mobileActivityPhaseRef.current = phase
    setMobileActivityPhase(phase)
  }, [])

  const clearMobileActivityTimers = useCallback(() => {
    if (mobileActivitySettleTimerRef.current !== null) {
      window.clearTimeout(mobileActivitySettleTimerRef.current)
      mobileActivitySettleTimerRef.current = null
    }
    if (mobileActivityRemoveTimerRef.current !== null) {
      window.clearTimeout(mobileActivityRemoveTimerRef.current)
      mobileActivityRemoveTimerRef.current = null
    }
  }, [])

  const beginMobileActivity = useCallback(() => {
    clearMobileActivityTimers()
    mobileActivityAwaitingPreviewRef.current = false
    updateMobileActivityPhase('running')
  }, [clearMobileActivityTimers, updateMobileActivityPhase])

  const holdMobileActivity = useCallback(() => {
    clearMobileActivityTimers()
    mobileActivityAwaitingPreviewRef.current = false
    updateMobileActivityPhase('holding')
  }, [clearMobileActivityTimers, updateMobileActivityPhase])

  const waitForMobileActivityPreview = useCallback(() => {
    clearMobileActivityTimers()
    mobileActivityAwaitingPreviewRef.current = false
    updateMobileActivityPhase('waiting-preview')
  }, [clearMobileActivityTimers, updateMobileActivityPhase])

  const prepareMobileActivityPreview = useCallback(() => {
    if (mobileActivityPhaseRef.current !== 'waiting-preview') return false
    mobileActivityAwaitingPreviewRef.current = true
    return true
  }, [])

  const settleMobileActivity = useCallback(() => {
    if (!mobileActivityAwaitingPreviewRef.current && mobileActivityPhaseRef.current !== 'waiting-preview') return
    mobileActivityAwaitingPreviewRef.current = false
    clearMobileActivityTimers()
    updateMobileActivityPhase('settling')
    mobileActivitySettleTimerRef.current = window.setTimeout(() => {
      mobileActivitySettleTimerRef.current = null
      updateMobileActivityPhase('fading')
      mobileActivityRemoveTimerRef.current = window.setTimeout(() => {
        mobileActivityRemoveTimerRef.current = null
        updateMobileActivityPhase('idle')
      }, mobileActivityFadeDurationMs)
    }, mobileActivitySettleDurationMs)
  }, [clearMobileActivityTimers, updateMobileActivityPhase])

  useEffect(() => {
    writeMobileActivityEnabled(mobileActivityEnabled)
  }, [mobileActivityEnabled])

  useEffect(() => {
    clearMobileActivityTimers()
    mobileActivityAwaitingPreviewRef.current = false
    updateMobileActivityPhase('idle')
  }, [clearMobileActivityTimers, updateMobileActivityPhase, workspaceId])

  useEffect(() => () => {
    clearMobileActivityTimers()
  }, [clearMobileActivityTimers])

  useEffect(() => {
    if (!mobileChrome.mobileViewport) return
    setActiveView('preview')
    setWorkspaceFullscreen(false)
  }, [mobileChrome.mobileViewport])

  useEffect(() => () => {
    if (mobileVoiceHoldTimerRef.current !== null) window.clearTimeout(mobileVoiceHoldTimerRef.current)
    mobileVoiceActiveRef.current = false
    mobileVoiceStartTokenRef.current += 1
    mobileVoiceRecognitionRef.current?.abort()
    if (mobileVoiceMeterFrameRef.current !== null) window.cancelAnimationFrame(mobileVoiceMeterFrameRef.current)
    mobileVoiceStreamRef.current?.getTracks().forEach((track) => track.stop())
    void mobileVoiceAudioContextRef.current?.close()
  }, [])

  useEffect(() => {
    const finishVoiceGesture = (event: Event) => {
      if (mobileVoiceActiveRef.current || mobileVoiceRecognitionRef.current) {
        finishMobileVoiceInput()
        return
      }
      if (!mobileVoicePointerRef.current) return
      clearMobileVoiceHoldTimer()
      mobileVoicePointerRef.current = null
      if (event.type === 'pointercancel' || event.type === 'touchcancel') return
      const textarea = composeTextareaRef.current
      if (!textarea) return
      textarea.focus()
      const caret = textarea.value.length
      textarea.setSelectionRange(caret, caret)
    }
    const stopSelection = (event: Event) => {
      if (!mobileVoiceActiveRef.current) return
      event.preventDefault()
      window.getSelection()?.removeAllRanges()
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') finishVoiceGesture(new Event('touchcancel'))
    }

    window.addEventListener('pointerup', finishVoiceGesture, true)
    window.addEventListener('pointercancel', finishVoiceGesture, true)
    window.addEventListener('touchend', finishVoiceGesture, true)
    window.addEventListener('touchcancel', finishVoiceGesture, true)
    document.addEventListener('selectstart', stopSelection, true)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      window.removeEventListener('pointerup', finishVoiceGesture, true)
      window.removeEventListener('pointercancel', finishVoiceGesture, true)
      window.removeEventListener('touchend', finishVoiceGesture, true)
      window.removeEventListener('touchcancel', finishVoiceGesture, true)
      document.removeEventListener('selectstart', stopSelection, true)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  const projectTitle = project?.title || titleFromProjectId(projectId)
  const sortedFiles = useMemo(() => sortFiles(files), [files])
  const fileTreeRows = useMemo(() => buildFileTreeRows(files, collapsedFileDirs), [collapsedFileDirs, files])
  const selectedFile = sortedFiles.find((file) => file.path === selectedPath) ?? null
  const fileContextTarget = fileContextMenu
    ? sortedFiles.find((file) => file.path === fileContextMenu.path) ?? null
    : null
  const currentWorkspaceKind = workspaceKind(project)
  const isAiAppWorkspace = currentWorkspaceKind === 'CREATION'
  const isSkillAuthoringWorkspace = currentWorkspaceKind === 'SKILL_AUTHORING'
  const isSkillUsageWorkspace = currentWorkspaceKind === 'SKILL_USAGE'
  const canShowWorkspaceTutorial = isAiAppWorkspace || isSkillAuthoringWorkspace || isSkillUsageWorkspace
  const canShowWorkspaceTutorialModal = isAiAppWorkspace || isSkillAuthoringWorkspace
  const workspaceTutorialHtml = isAiAppWorkspace ? aiAppTutorialHtml : isSkillAuthoringWorkspace ? skillTutorialHtml : ''
  const sourceSkillId = sourceSkillIdFromProject(project)
  const sourceSkillReadmeMd = sourceSkillReadmeFromProject(project)
  const skillUsageReadmeMd = sourceSkillReadmeMd || skillDetailReadme(skillUsageDetail)
  const skillUsageReadmePath = sourceSkillReadmeMd ? sourceSkillReadmePathFromProject(project) : skillDetailReadmePath(skillUsageDetail)
  const skillUsageTutorialTitle = sourceSkillTitleFromProject(project) || skillDetailTitle(skillUsageDetail) || projectTitle
  const canManageFiles = Boolean(workspaceId) && !running
  const selectedFileIsText = Boolean(selectedFile?.type === 'file' && selectedPath && isLikelyTextFile(selectedPath))
  const selectedFileIsMarkdown = isMarkdownWorkspacePath(selectedPath)
  const selectedFileCanEdit = Boolean(selectedFileIsText && !isProtectedWorkspacePath(selectedPath))
  const selectedFileDirty = Boolean(selectedFileCanEdit && selectedContent !== null && selectedOriginalContent !== null && selectedContent !== selectedOriginalContent)
  const streamingEvents = useMemo(
    () => workspaceAgentStreamingEvents(agentState, workspaceId)
      .sort((left, right) => eventTimeMs(left) - eventTimeMs(right)),
    [agentState, workspaceId],
  )
  const threadEvents = useMemo(
    () => collapseWorkspaceLifecycleEvents(dedupeEvents([...events, ...streamingEvents])),
    [events, streamingEvents],
  )
  const threadItems = useMemo(() => threadItemsFromEvents(threadEvents, running, nowMs), [nowMs, running, threadEvents])
  const retryableFailurePrompt = useMemo(() => {
    for (let index = threadEvents.length - 1; index >= 0; index -= 1) {
      const event = threadEvents[index]
      if (!terminalEventTypes.has(event.type)) continue
      if (event.type !== 'run_failed') return ''
      const payload = isRecord(event.payload) ? event.payload : null
      if (payload?.retryable !== true) return ''
      for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
        const candidate = threadEvents[cursor]
        if (candidate.type === 'user' && candidate.text?.trim()) return candidate.text.trim()
      }
      return ''
    }
    return ''
  }, [threadEvents])
  const liveRunningStatus = useMemo(() => {
    const status = selectWorkspaceAgentStatus(agentState, nowMs)
    if (!status) return null
    return {
      kind: 'running-status' as const,
      id: status.id,
      mode: status.mode,
      label: displayCreditText(compact(status.label, 160)),
      files: status.paths?.map((path) => ({ path, lineCount: null })),
      active: status.active,
      imageState: status.imageState,
    }
  }, [agentState, nowMs])
  const mobileActivityBubbles = useMemo(
    () => selectWorkspaceAgentMobileBubbles(agentState, mobileActivityPhase, nowMs) as MobileWorkspaceActivityBubble[],
    [agentState, mobileActivityPhase, nowMs],
  )
  const logs = useMemo(() => logItemsFromEvents(events, { showDebug: showDebugLogs }), [events, showDebugLogs])
  const hiddenDebugLogCount = useMemo(() => events.filter((event) => event.type === 'debug').length, [events])
  const hasStartedConversation = useMemo(() => (
    agentState.streams.size > 0 || events.some((event) => event.type === 'user' || event.type === 'codex' || event.type === 'run_start')
  ), [agentState.streams.size, events])
  const hasExistingAiAppFiles = useMemo(() => (
    isAiAppWorkspace && files.some((file) => file.type === 'file')
  ), [files, isAiAppWorkspace])
  const conversationStarterOptions = isAiAppWorkspace
    ? aiAppStarterOptions
    : isSkillAuthoringWorkspace
      ? skillAuthoringStarterOptions
      : []
  const conversationIntroVisible = Boolean(
    (projectId === 'new' || (project && workspaceId))
    && !loadingProject
    && !hasStartedConversation
    && !hasExistingAiAppFiles
    && !conversationIntroDismissed
    && conversationStarterOptions.length,
  )
  const showConversationStarterContent = conversationIntroVisible || conversationIntroExiting
  const conversationStarterTemplatesHidden = Boolean(input.trim())
  const streamingTextSize = useMemo(
    () => [...agentState.streams.values()].reduce((total, item) => total + item.text.length, 0),
    [agentState.streams],
  )
  const lycheeBalanceText = formatLycheeCount(lycheeBalance)
  const selectedReasoningOption = useMemo(() => (
    reasoningOptions.find((option) => option.effort === selectedReasoningEffort) ?? reasoningOptions[0] ?? null
  ), [reasoningOptions, selectedReasoningEffort])
  const selectableContextFiles = useMemo(
    () => sortedFiles.filter(isContextSelectableWorkspaceFile),
    [sortedFiles],
  )
  const canOpenContextMenu = Boolean(workspaceId && selectableContextFiles.length)
  const contextSearchQuery = contextQuery(input, contextCaret)
  const rankedContextFiles = useMemo(() => {
    return sortContextFiles(selectableContextFiles, contextSearchQuery).slice(0, 80)
  }, [contextSearchQuery, selectableContextFiles])
  const composeContextHighlightParts = useMemo(
    () => contextHighlightParts(input, contextPaths),
    [contextPaths, input],
  )
  const isAiWorkspace = project?.ai_enabled === true || runtimeConfigDetected || files.some((file) => file.type === 'file' && ['aha-ai.json', 'lychee-ai.json'].includes(file.path))

  useEffect(() => {
    const textarea = composeTextareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, 148)}px`
  }, [input])

  useEffect(() => {
    if (conversationIntroTimerRef.current !== null) {
      window.clearTimeout(conversationIntroTimerRef.current)
      conversationIntroTimerRef.current = null
    }
    setConversationIntroExiting(false)
    setConversationIntroDismissed(false)
    setSelectedStarterId('')
  }, [workspaceId])

  useEffect(() => {
    setCollapsedFileDirs(new Set())
  }, [files])

  useEffect(() => {
    setFileContextMenu((current) => {
      if (!current) return null
      return files.some((file) => file.path === current.path) ? current : null
    })
  }, [files])

  useEffect(() => {
    if (!canOpenContextMenu && contextMenuOpen) setContextMenuOpen(false)
  }, [canOpenContextMenu, contextMenuOpen])

  useEffect(() => {
    if (contextMenuOpen) setContextActiveIndex(0)
  }, [contextMenuOpen, contextSearchQuery])

  useEffect(() => {
    setContextActiveIndex((current) => {
      if (!rankedContextFiles.length) return 0
      return Math.min(Math.max(current, 0), rankedContextFiles.length - 1)
    })
  }, [rankedContextFiles.length])

  useEffect(() => {
    if (!contextMenuOpen) return
    contextOptionRefs.current[contextActiveIndex]?.scrollIntoView({ block: 'nearest' })
  }, [contextActiveIndex, contextMenuOpen])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    if (url.searchParams.get('welcomeTutorial') !== '1') return
    url.searchParams.delete('welcomeTutorial')
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
  }, [])

  useEffect(() => {
    if (activeView === 'tutorial' && project && !isSkillUsageWorkspace) setActiveView('preview')
  }, [activeView, isSkillUsageWorkspace, project])

  useEffect(() => {
    if (!project?.workspace_id) return
    if (defaultViewWorkspaceRef.current === project.workspace_id) return
    defaultViewWorkspaceRef.current = project.workspace_id
    setActiveView(isSkillUsageWorkspace ? 'tutorial' : 'preview')
  }, [isSkillUsageWorkspace, project?.workspace_id])

  useEffect(() => {
    if (!project?.workspace_id || !firstCreatedTutorialRequestedRef.current) return
    firstCreatedTutorialRequestedRef.current = false
    if (!canShowWorkspaceTutorialModal) return
    setActiveView('preview')
    setWorkspaceTutorialSource('first-create')
  }, [canShowWorkspaceTutorialModal, project?.workspace_id])

  useEffect(() => {
    if (!workspaceTutorialSource) return undefined
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setWorkspaceTutorialSource(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [workspaceTutorialSource])

  useEffect(() => {
    setSkillUsageDetail(null)
    setSkillUsageReadmeError('')
    setSkillUsageReadmeLoading(false)
  }, [isSkillUsageWorkspace, sourceSkillId, sourceSkillReadmeMd])

  const toggleFileDir = useCallback((path: string) => {
    const cleanPath = cleanProjectPath(path)
    if (!cleanPath) return
    setCollapsedFileDirs((current) => {
      const next = new Set(current)
      if (next.has(cleanPath)) {
        next.delete(cleanPath)
      } else {
        next.add(cleanPath)
      }
      return next
    })
  }, [])

  function applyFileSnapshot(nextFiles: AiWorkspaceFile[], focusPath?: string, previewMode: PreviewRefreshMode = 'queued') {
    const sorted = sortFiles(nextFiles)
    filesSignatureRef.current = fileTreeSignature(sorted)
    filesByPathRef.current = fileMapByPath(sorted)
    setFiles(sorted)
    if (focusPath) {
      const cleanFocusPath = cleanProjectPath(focusPath)
      const focusFile = sorted.find((file) => cleanProjectPath(file.path) === cleanFocusPath)
      if (focusFile?.type === 'file') void loadSelectedFile(workspaceId, focusFile.path)
    }
    if (workspaceId) refreshPreviewRef.current(workspaceId, { reload: previewMode !== 'token', silent: previewMode === 'token' })
  }

  function clearSelectedFileView() {
    selectedFileLoadIdRef.current += 1
    setSelectedPath('')
    setSelectedContent('')
    setSelectedOriginalContent('')
    setFileReadError('')
    setSelectedFileSaveError('')
    setSelectedFileLoading(false)
    setSelectedFileSaving(false)
    setSelectedImageLoading(false)
    clearSelectedImagePreview()
  }

  const refreshLycheeBalance = useCallback(async () => {
    const requestId = lycheeRequestIdRef.current + 1
    lycheeRequestIdRef.current = requestId
    setLycheeLoading(true)
    try {
      const user = await fetchMe({ force: true })
      if (lycheeRequestIdRef.current === requestId) setLycheeBalance(lycheeCountFromUser(user))
    } catch {
      // Keep the last visible balance when the account endpoint is temporarily unavailable.
    } finally {
      if (lycheeRequestIdRef.current === requestId) setLycheeLoading(false)
    }
  }, [])

  const applyWorkspaceModelOptions = useCallback((
    nextWorkspaceId: string,
    payload: AiWorkspaceModelOptionsResponse,
    options: { forceDefaults?: boolean } = {},
  ) => {
    const nextReasoningOptions = visibleReasoningOptions(payload.reasoning_options ?? [])
    const workspaceChanged = reasoningWorkspaceRef.current !== nextWorkspaceId
    reasoningWorkspaceRef.current = nextWorkspaceId
    setReasoningOptions(nextReasoningOptions)

    setSelectedReasoningEffort((current) => {
      if (!nextReasoningOptions.length) {
        writeWorkspaceReasoningEffort(nextWorkspaceId, '')
        return ''
      }
      const nextEffort = options.forceDefaults
        ? preferredDefaultReasoningEffort(nextReasoningOptions, payload.default_reasoning_effort || '')
        : readWorkspaceReasoningEffort(nextWorkspaceId, nextReasoningOptions)
          || (!workspaceChanged && current && nextReasoningOptions.some((option) => option.effort === current) ? current : '')
          || preferredDefaultReasoningEffort(nextReasoningOptions, payload.default_reasoning_effort || '')
      writeWorkspaceReasoningEffort(nextWorkspaceId, nextEffort)
      return nextEffort
    })
  }, [])

  useEffect(() => {
    if (!authReady || !canUseWorkspace) return
    document.title = `${projectTitle} - AI 工作区 - Aha！灵光一现`
  }, [authReady, canUseWorkspace, projectTitle])

  useEffect(() => {
    function handleFullscreenChange() {
      setWorkspaceFullscreen(document.fullscreenElement === workspaceRef.current)
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    handleFullscreenChange()
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  useEffect(() => {
    if (!authReady || !canUseWorkspace) return
    void refreshLycheeBalance()
  }, [authReady, canUseWorkspace, refreshLycheeBalance])

  useEffect(() => {
    if (!authReady || !canUseWorkspace) return undefined
    let alive = true
    const nextWorkspaceId = workspaceId
    setReasoningOptionsError('')
    fetchAiWorkspaceModelOptions()
      .then((payload) => {
        if (!alive) return
        applyWorkspaceModelOptions(nextWorkspaceId, payload)
      })
      .catch((error) => {
        if (!alive) return
        setReasoningOptions([])
        setSelectedReasoningEffort('')
        setReasoningOptionsError(friendlyError(error))
      })
    return () => {
      alive = false
    }
  }, [applyWorkspaceModelOptions, authReady, canUseWorkspace, workspaceId])

  useEffect(() => {
    if (!reasoningMenuOpen) return undefined
    function handlePointerDown(event: globalThis.PointerEvent) {
      if (!reasoningMenuRef.current?.contains(event.target as Node)) setReasoningMenuOpen(false)
    }
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setReasoningMenuOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [reasoningMenuOpen])

  useEffect(() => {
    if (!imageMenuOpen) return undefined
    function handlePointerDown(event: globalThis.PointerEvent) {
      if (!imageToolsRef.current?.contains(event.target as Node)) setImageMenuOpen(false)
    }
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setImageMenuOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [imageMenuOpen])

  useEffect(() => {
    if (!fileContextMenu) return undefined
    function handlePointerDown(event: globalThis.PointerEvent) {
      const target = event.target
      if (target instanceof Element && target.closest('.ai-editor-file-context-menu')) return
      setFileContextMenu(null)
    }
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setFileContextMenu(null)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [fileContextMenu])

  useEffect(() => {
    if (!reasoningOptions.length) setReasoningMenuOpen(false)
  }, [reasoningOptions.length])

  useEffect(() => {
    if (!publishOpen || !workspaceId) return
    cachePublishForm(workspaceId, publishForm)
  }, [publishForm, publishOpen, workspaceId])

  useEffect(() => {
    clearExpiredPublishFormCaches()
    const timer = window.setInterval(clearExpiredPublishFormCaches, publishFormCacheMaxAgeMs)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!running && mobileActivityPhase === 'idle') return undefined
    setNowMs(Date.now())
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [mobileActivityPhase, running])

  useEffect(() => {
    if (!workspaceId || !reasoningOptions.length || !events.length) return
    if (reasoningManuallySelectedRef.current) return
    const eventReasoningEffort = reasoningEffortFromWorkspaceMessages(events, reasoningOptions)
    if (eventReasoningEffort) {
      writeWorkspaceReasoningEffort(workspaceId, eventReasoningEffort)
      setSelectedReasoningEffort((current) => current === eventReasoningEffort ? current : eventReasoningEffort)
    }
  }, [events, reasoningOptions, workspaceId])

  useEffect(() => {
    publishCoverRef.current = publishCover
  }, [publishCover])

  useEffect(() => {
    composeImagesRef.current = composeImages
  }, [composeImages])

  useEffect(() => {
    const node = threadRef.current
    if (!node) return undefined
    const updateStickToBottom = () => {
      const distanceToBottom = node.scrollHeight - node.scrollTop - node.clientHeight
      threadShouldStickToBottomRef.current = distanceToBottom < 96
    }
    updateStickToBottom()
    node.addEventListener('scroll', updateStickToBottom, { passive: true })
    return () => node.removeEventListener('scroll', updateStickToBottom)
  }, [])

  useEffect(() => {
    if (!threadShouldStickToBottomRef.current) return
    const node = threadRef.current
    if (!node) return
    window.requestAnimationFrame(() => {
      node.scrollTo({ top: node.scrollHeight })
    })
  }, [liveRunningStatus?.id, liveRunningStatus?.label, nowMs, streamingTextSize, threadItems.length])

  useEffect(() => {
    selectedPathRef.current = selectedPath
  }, [selectedPath])

  useEffect(() => {
    dispatchAgent({ type: 'reset' })
  }, [workspaceId])

  function appendLocalLog(text: string) {
    const event: AiWorkspaceEvent = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      workspace_id: workspaceId,
      at: new Date().toISOString(),
      type: 'system',
      label: text,
      text,
      raw_type: null,
      payload: null,
    }
    setEvents((current) => dedupeEvents([...current, event]).slice(-400))
  }

  function appendLocalUserMessage(text: string, attachments: ImageResultDisplay[] = []) {
    const event: AiWorkspaceEvent = {
      id: `local-user-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      workspace_id: workspaceId,
      at: new Date().toISOString(),
      type: 'user',
      label: '?',
      text,
      raw_type: null,
      payload: attachments.length ? { attachments } : null,
    }
    setEvents((current) => dedupeEvents([...current, event]).slice(-400))
    return event.id
  }

  function notifyError(text: string, sourceError?: unknown) {
    const cleanText = compact(text, 180)
    if (!cleanText) return
    showNotice?.(sourceError ? { ...toUserError(sourceError), message: cleanText } : cleanText, 'error')
    appendLocalLog(cleanText)
  }

  async function optimizePrompt() {
    const prompt = input.trim()
    if (!workspaceId || !prompt || running || promptOptimizing || promptOptimizeInFlightRef.current) return
    const originalInput = input
    const retryRequest = promptOptimizeRetryRef.current
    const requestId = retryRequest?.prompt === prompt ? retryRequest.requestId : createWorkspaceRequestId()
    promptOptimizeRetryRef.current = { prompt, requestId }
    promptOptimizeInFlightRef.current = true
    setPromptOptimizing(true)
    try {
      const result = await optimizeAiWorkspacePrompt(workspaceId, {
        requestId,
        prompt,
      })
      setInput(result.optimizedPrompt)
      setPromptOptimizeUndo({ before: originalInput, optimized: result.optimizedPrompt })
      promptOptimizeRetryRef.current = null
      setLycheeBalance(result.remainingLycheeCount)
      window.dispatchEvent(new Event(ACCOUNT_BALANCE_CHANGED_EVENT))
      showNotice?.(result.message || '提示词已优化')
      window.requestAnimationFrame(() => {
        const textarea = composeTextareaRef.current
        if (!textarea) return
        textarea.focus()
        textarea.setSelectionRange(textarea.value.length, textarea.value.length)
      })
    } catch (error) {
      const code = getApiErrorCode(error)
      const status = getApiErrorStatus(error)
      const userError = toUserError(error, '优化输入失败，请稍后重试')
      const raw = error instanceof Error ? error.message : String(error)
      const isNetworkFailure = code === 'NETWORK_ERROR' || code === 'REQUEST_TIMEOUT'
        || /failed to fetch|networkerror|network request failed|err_network|load failed/i.test(raw)
      if (!isNetworkFailure) promptOptimizeRetryRef.current = null
      if (status === 402 || code.includes('INSUFFICIENT') || code.includes('BALANCE')) {
        showNotice?.({ ...userError, message: '灵感余额不足，暂时无法优化输入' }, 'error')
        openSubscriptionWindow()
      } else if (status === 401 || code === 'UNAUTHORIZED') {
        showNotice?.({ ...userError, message: '登录状态已失效，请重新登录后再试' }, 'error')
      } else if (status === 404 || code === 'AI_WORKSPACE_NOT_FOUND') {
        showNotice?.({ ...userError, message: '工作区不存在，或当前账号无权访问' }, 'error')
      } else if (status === 429) {
        showNotice?.({ ...userError, message: '操作太频繁，请稍后再试' }, 'error')
      } else if (status === 409 || code === 'AI_REQUEST_ID_USED') {
        showNotice?.({ ...userError, message: '这次完善请求已处理，请重新点击' }, 'error')
      } else if (status === 502) {
        showNotice?.({ ...userError, message: 'AI 服务暂时不可用，本次预扣会由后端自动退回' }, 'error')
      } else if (status === 400 || code === 'VALIDATION_ERROR') {
        showNotice?.({ ...userError, message: promptOptimizeValidationMessage(error) }, 'error')
      } else {
        showNotice?.(userError, 'error')
      }
    } finally {
      promptOptimizeInFlightRef.current = false
      setPromptOptimizing(false)
    }
  }

  function undoPromptOptimize() {
    if (promptOptimizeUndo === null) return
    setInput(promptOptimizeUndo.before)
    setPromptOptimizeUndo(null)
    window.requestAnimationFrame(() => composeTextareaRef.current?.focus())
  }

  useEffect(() => {
    if (promptOptimizeUndo && input !== promptOptimizeUndo.optimized) setPromptOptimizeUndo(null)
  }, [input, promptOptimizeUndo])

  function openSubscriptionWindow() {
    window.open('/subscription', '_blank', 'noopener,noreferrer')
  }

  function stopResizeDrag() {
    const drag = resizeDragRef.current
    if (!drag) return
    resizeDragRef.current = null
    drag.cleanup?.()
    try {
      drag.element.releasePointerCapture(drag.pointerId)
    } catch {
      // Pointer capture may already be released.
    }
    document.body.style.cursor = drag.previousCursor
    document.body.style.userSelect = drag.previousUserSelect
  }

  function stopFileTreeResizeDrag() {
    const drag = fileTreeResizeDragRef.current
    if (!drag) return
    fileTreeResizeDragRef.current = null
    drag.cleanup?.()
    try {
      drag.element.releasePointerCapture(drag.pointerId)
    } catch {
      // Pointer capture may already be released.
    }
    document.body.style.cursor = drag.previousCursor
    document.body.style.userSelect = drag.previousUserSelect
  }

  function clearPreviewRefreshTimer() {
    if (previewRefreshTimerRef.current === null) return
    window.clearTimeout(previewRefreshTimerRef.current)
    previewRefreshTimerRef.current = null
  }

  function clearPreviewReloadTimer() {
    if (previewReloadTimerRef.current === null) return
    window.clearTimeout(previewReloadTimerRef.current)
    previewReloadTimerRef.current = null
  }

  function clearPreviewTokenState(nextWorkspaceId = '') {
    if (nextWorkspaceId) {
      previewTokenCache.delete(nextWorkspaceId)
      previewTokenInflight.delete(nextWorkspaceId)
      clearImagePreviewUrlCache(nextWorkspaceId)
      return
    }
    previewTokenCache.clear()
    previewTokenInflight.clear()
    clearImagePreviewUrlCache()
  }

  function clearPreviewState(message = '') {
    clearPreviewRefreshTimer()
    clearPreviewReloadTimer()
    previewEntryUrlRef.current = ''
    setPreviewEntryUrl('')
    setPreviewDataRuntime(null)
    setPreviewVersion('')
    setPreviewError(message)
  }

  function clearSelectedImagePreview() {
    selectedImagePreviewUrlRef.current = ''
    setSelectedImagePreviewUrl('')
  }

  function clearWorkspaceDownloadCache() {
    workspaceDownloadCacheRef.current.forEach((entry) => {
      if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl)
    })
    workspaceDownloadCacheRef.current.clear()
  }

  function rememberWorkspaceDownload(cacheKey: string, prefix: string, entry: WorkspaceDownloadCacheEntry) {
    workspaceDownloadCacheRef.current.forEach((cached, key) => {
      if (key !== cacheKey && key.startsWith(prefix)) {
        if (cached.previewUrl) URL.revokeObjectURL(cached.previewUrl)
        workspaceDownloadCacheRef.current.delete(key)
      }
    })
    workspaceDownloadCacheRef.current.set(cacheKey, entry)
  }

  function getWorkspaceDownloadCacheKey(nextWorkspaceId: string, path: string) {
    const cleanPath = cleanProjectPath(path)
    return workspaceDownloadCacheKey(nextWorkspaceId, cleanPath, filesByPathRef.current.get(cleanPath))
  }

  function getWorkspaceDownloadCacheEntry(nextWorkspaceId: string, path: string) {
    return workspaceDownloadCacheRef.current.get(getWorkspaceDownloadCacheKey(nextWorkspaceId, path)) ?? null
  }

  function ensureWorkspaceDownloadPreviewUrl(entry: WorkspaceDownloadCacheEntry) {
    if (!entry.previewUrl) entry.previewUrl = URL.createObjectURL(entry.blob)
    return entry.previewUrl
  }

  const schedulePreviewRefresh = useCallback((nextWorkspaceId: string, expiresInSeconds: number, silent = true) => {
    clearPreviewRefreshTimer()
    if (!Number.isFinite(expiresInSeconds) || expiresInSeconds <= 0) return
    const renewDelayMs = Math.max(previewTokenRenewRetryMs, expiresInSeconds * 1000 - previewTokenRenewBeforeMs)
    previewRefreshTimerRef.current = window.setTimeout(() => {
      refreshPreviewRef.current(nextWorkspaceId, { silent })
    }, renewDelayMs)
  }, [])

  useEffect(() => {
    return () => {
      if (shouldRevokePublishCoverUrl(publishCoverRef.current)) URL.revokeObjectURL(publishCoverRef.current.previewUrl)
      composeImagesRef.current.forEach((image) => URL.revokeObjectURL(image.previewUrl))
      sentImagePreviewUrlsRef.current.forEach((previewUrl) => URL.revokeObjectURL(previewUrl))
      sentImagePreviewUrlsRef.current.clear()
      clearWorkspaceDownloadCache()
      clearPreviewRefreshTimer()
      clearPreviewReloadTimer()
      if (conversationIntroTimerRef.current !== null) window.clearTimeout(conversationIntroTimerRef.current)
      stopResizeDrag()
      stopFileTreeResizeDrag()
    }
  }, [])

  const loadSelectedFile = useCallback(async (nextWorkspaceId: string, path: string) => {
    const loadId = selectedFileLoadIdRef.current + 1
    selectedFileLoadIdRef.current = loadId
    const cleanPath = cleanProjectPath(path)
    if (!nextWorkspaceId || !cleanPath) {
      setSelectedContent('')
      setSelectedOriginalContent('')
      setFileReadError('')
      setSelectedFileSaveError('')
      setSelectedFileLoading(false)
      setSelectedFileSaving(false)
      setSelectedImageLoading(false)
      clearSelectedImagePreview()
      return
    }
    setSelectedPath(cleanPath)
    setSelectedContent(null)
    setSelectedOriginalContent(null)
    setFileReadError('')
    setSelectedFileSaveError('')
    setSelectedFileSaving(false)
    setSelectedFileLoading(!isLikelyImagePath(cleanPath) && isLikelyTextFile(cleanPath))
    setSelectedImageLoading(false)
    clearSelectedImagePreview()
    if (isLikelyImagePath(cleanPath)) {
      setSelectedContent(null)
      setSelectedImageLoading(true)
      try {
        const file = filesByPathRef.current.get(cleanPath)
        const previewUrl = await loadImageResultPreviewUrl(nextWorkspaceId, {
          path: cleanPath,
          size: typeof file?.size === 'number' ? file.size : null,
          updatedAt: file?.updated_at ?? '',
        })
        if (selectedFileLoadIdRef.current !== loadId) {
          return
        }
        selectedImagePreviewUrlRef.current = previewUrl
        setSelectedImagePreviewUrl(previewUrl)
      } catch (error) {
        if (selectedFileLoadIdRef.current !== loadId) return
        setFileReadError(friendlyError(error))
      } finally {
        if (selectedFileLoadIdRef.current === loadId) setSelectedImageLoading(false)
      }
      return
    }
    if (!isLikelyTextFile(cleanPath)) {
      setSelectedContent(null)
      setSelectedOriginalContent(null)
      setSelectedFileLoading(false)
      return
    }
    try {
      const content = await fetchAiWorkspaceFile(nextWorkspaceId, cleanPath)
      if (selectedFileLoadIdRef.current !== loadId) return
      setSelectedContent(content)
      setSelectedOriginalContent(content)
      setSelectedFileLoading(false)
    } catch (error) {
      if (selectedFileLoadIdRef.current !== loadId) return
      setSelectedContent(null)
      setSelectedOriginalContent(null)
      setSelectedFileLoading(false)
      setFileReadError(friendlyError(error))
    }
  }, [])

  const refreshPreview = useCallback(async (
    nextWorkspaceId: string,
    options: { reload?: boolean; renewToken?: boolean; silent?: boolean; throwOnError?: boolean } = {},
  ) => {
    if (!nextWorkspaceId) return
    clearPreviewRefreshTimer()
    try {
      const preview = await getAiWorkspacePreviewTokenDetail(nextWorkspaceId, {
        force: Boolean((options.renewToken ?? options.reload) || shouldRenewPreviewToken(nextWorkspaceId)),
      })
      rememberPreviewToken(nextWorkspaceId, preview)
      const nextEntryUrl = previewEntryUrlFromToken(preview, nextWorkspaceId)
      const currentEntryUrl = previewEntryUrlRef.current
      const entryChanged = Boolean(currentEntryUrl && currentEntryUrl !== nextEntryUrl)
      if (!currentEntryUrl || options.reload || entryChanged) {
        const availability = await probeAiWorkspacePreviewEntry(nextWorkspaceId, preview.preview_token)
        if (availability === 'missing') {
          if (!previewEntryUrlRef.current) clearPreviewState('')
          return false
        }
        if (availability === 'unknown') throw new Error('预览入口暂不可用')
      }
      setPreviewDataRuntime(previewDataRuntimeFromToken(preview))
      setPreviewVersion(`${nextWorkspaceId}:${preview.preview_token}`)
      if (!currentEntryUrl || options.reload || entryChanged) {
        previewEntryUrlRef.current = nextEntryUrl
        setPreviewEntryUrl(nextEntryUrl)
        setPreviewReloadNonce((value) => value + 1)
      }
      setPreviewError('')
      schedulePreviewRefresh(nextWorkspaceId, preview.expires_in_seconds)
      return true
    } catch (error) {
      if (isMissingAiWorkspacePreviewEntry(error) && !previewEntryUrlRef.current) {
        clearPreviewState('')
        return
      }
      const message = friendlyError(error)
      if (!options.silent && !previewEntryUrlRef.current) {
        setPreviewEntryUrl('')
        setPreviewError(message)
      }
      appendLocalLog(`预览续期失败：${message}`)
      schedulePreviewRefresh(nextWorkspaceId, previewTokenRenewRetryMs / 1000, true)
      if (options.throwOnError) throw error
      return false
    }
  }, [schedulePreviewRefresh])

  useEffect(() => {
    refreshPreviewRef.current = (nextWorkspaceId: string, options?: { reload?: boolean; renewToken?: boolean; silent?: boolean; throwOnError?: boolean }) => {
      void refreshPreview(nextWorkspaceId, options)
    }
  }, [refreshPreview])

  const reloadPreviewWithCurrentToken = useCallback(async (nextWorkspaceId: string) => {
    if (!nextWorkspaceId) return
    await refreshPreview(nextWorkspaceId, {
      reload: true,
      renewToken: false,
      silent: false,
      throwOnError: true,
    })
  }, [refreshPreview])

  const applyWorkspaceFiles = useCallback((
    nextWorkspaceId: string,
    nextFiles: AiWorkspaceFile[],
    preferredPath?: string,
  ) => {
    const sorted = sortFiles(nextFiles)
    const nextSignature = fileTreeSignature(sorted)
    const filesChanged = nextSignature !== filesSignatureRef.current
    filesSignatureRef.current = nextSignature
    filesByPathRef.current = fileMapByPath(sorted)
    setFiles(sorted)
    const currentSelectedPath = selectedPathRef.current
    const nextPath = preferredPath && sorted.some((file) => file.type === 'file' && file.path === preferredPath)
      ? preferredPath
      : currentSelectedPath && sorted.some((file) => file.type === 'file' && file.path === currentSelectedPath)
        ? currentSelectedPath
        : defaultFilePath(sorted)
    if (nextPath) void loadSelectedFile(nextWorkspaceId, nextPath)
    return { previewAvailable: hasPreviewEntry(sorted), filesChanged }
  }, [loadSelectedFile])

  const refreshFiles = useCallback(async (
    nextWorkspaceId: string,
    preferredPath?: string,
    previewMode: PreviewRefreshMode = 'immediate',
  ) => {
    if (!nextWorkspaceId) return false
    try {
      const nextFiles = await fetchAiWorkspaceFiles(nextWorkspaceId)
      const { previewAvailable, filesChanged } = applyWorkspaceFiles(nextWorkspaceId, nextFiles, preferredPath)
      if (previewAvailable) {
        if (previewMode === 'queued') {
          if (filesChanged) await reloadPreviewWithCurrentToken(nextWorkspaceId)
        }
        else if (previewMode === 'token') {
          await refreshPreview(nextWorkspaceId, { silent: true })
        }
        else await refreshPreview(nextWorkspaceId, { reload: true })
      }
      else clearPreviewState('')
      return previewAvailable
    } catch (error) {
      notifyError(`文件树读取失败：${friendlyError(error)}`, error)
      return false
    }
  }, [applyWorkspaceFiles, refreshPreview, reloadPreviewWithCurrentToken])

  const applyWorkspaceDetail = useCallback((detail: { project: AiWorkspaceProject; events: AiWorkspaceEvent[]; files: AiWorkspaceFile[]; running: boolean }, options: { refreshPreview: boolean; replaceEvents?: boolean }) => {
    const nextRunning = detail.running || isRunningStatus(detail.project.status)
    setProject(detail.project)
    if (nextRunning && mobileActivityPhaseRef.current === 'idle') beginMobileActivity()
    const nextEvents = dedupeEvents(detail.events).slice(-400)
    dispatchAgent({ type: 'hydrate', events: nextEvents, running: nextRunning })
    if (options.replaceEvents) seenEventIdsRef.current.clear()
    nextEvents.forEach((event) => {
      if (event.id) seenEventIdsRef.current.add(event.id)
    })
    const lastEventId = [...nextEvents].reverse().find((event) => Boolean(event.id))?.id
    if (lastEventId) rememberAiWorkspaceLastEventId(detail.project.workspace_id, lastEventId)
    setEvents((current) => options.replaceEvents ? nextEvents : dedupeEvents([...current, ...nextEvents]).slice(-400))
    const { previewAvailable } = applyWorkspaceFiles(detail.project.workspace_id, detail.files)
    if (options.refreshPreview) {
      if (previewAvailable) void refreshPreview(detail.project.workspace_id)
      else clearPreviewState('')
    }
  }, [applyWorkspaceFiles, beginMobileActivity, refreshPreview])

  const loadWorkspace = useCallback(async (nextWorkspaceId: string) => {
    if (!nextWorkspaceId) return
    setLoadingProject(true)
    setWorkspaceId(nextWorkspaceId)
    setFileReadError('')
    try {
      const detail = await fetchAiWorkspace(nextWorkspaceId)
      applyWorkspaceDetail(detail, { refreshPreview: true })
    } catch (error) {
      notifyError(`工作区读取失败：${friendlyError(error)}`, error)
    } finally {
      setLoadingProject(false)
    }
  }, [applyWorkspaceDetail])

  const refreshWorkspaceDetail = useCallback(async (nextWorkspaceId: string, refreshPreview = false, replaceEvents = false) => {
    if (!nextWorkspaceId) return
    const detail = await fetchAiWorkspace(nextWorkspaceId)
    applyWorkspaceDetail(detail, { refreshPreview, replaceEvents })
  }, [applyWorkspaceDetail])

  const applyPreviewFileSnapshot = useCallback(async (snapshot: AiWorkspaceFile[] | null) => {
    if (!workspaceId) return
    if (snapshot) {
      applyWorkspaceFiles(workspaceId, snapshot)
      return
    }
    const nextFiles = await fetchAiWorkspaceFiles(workspaceId)
    applyWorkspaceFiles(workspaceId, nextFiles)
  }, [applyWorkspaceFiles, workspaceId])

  const refreshIncrementalPreview = useCallback(async (changedPaths: string[]) => {
    if (!workspaceId) return
    const currentFiles = [...filesByPathRef.current.values()]
    if (!shouldAttemptAiWorkspacePreviewRefresh(currentFiles, changedPaths)) return
    if (!hasPreviewEntry(currentFiles)) {
      const nextFiles = await fetchAiWorkspaceFiles(workspaceId)
      const { previewAvailable } = applyWorkspaceFiles(workspaceId, nextFiles)
      if (!previewAvailable) return
    }
    await reloadPreviewWithCurrentToken(workspaceId)
  }, [applyWorkspaceFiles, reloadPreviewWithCurrentToken, workspaceId])

  const refreshFinalPreview = useCallback(async (snapshotApplied: boolean) => {
    if (!workspaceId) return
    const shouldSettleAfterPreview = prepareMobileActivityPreview()
    let previewAvailable = [...filesByPathRef.current.values()].some((file) => (
      file.type === 'file' && cleanProjectPath(file.path) === 'index.html'
    ))
    if (!snapshotApplied) {
      const nextFiles = await fetchAiWorkspaceFiles(workspaceId)
      previewAvailable = applyWorkspaceFiles(workspaceId, nextFiles).previewAvailable
    }
    if (!previewAvailable) {
      clearPreviewState('')
      if (shouldSettleAfterPreview) settleMobileActivity()
      return
    }
    clearPreviewTokenState(workspaceId)
    await refreshPreview(workspaceId, { reload: true, silent: true, throwOnError: true })
  }, [applyWorkspaceFiles, prepareMobileActivityPreview, refreshPreview, settleMobileActivity, workspaceId])

  const {
    handleEvent: handlePreviewSyncEvent,
    refreshing: previewSyncRefreshing,
    error: previewSyncError,
  } = useAiWorkspacePreviewSync({
    workspaceId,
    onIncrementalRefresh: refreshIncrementalPreview,
    onFinalRefresh: refreshFinalPreview,
    onFileSnapshot: applyPreviewFileSnapshot,
    onError: (message) => showNotice?.(`预览更新失败：${compact(message, 120)}`, 'error'),
  })

  useEffect(() => {
    if (!authReady) return
    if (!canUseWorkspace) {
      requireAuth('登录后才能使用 AI 工作区')
      return
    }
    setActiveView('preview')
    setWorkspaceTutorialSource(null)
    reasoningManuallySelectedRef.current = false
    clearPreviewRefreshTimer()
    clearPreviewReloadTimer()
    clearPreviewTokenState()
    previewEntryUrlRef.current = ''
    setPreviewEntryUrl('')
    setPreviewDataRuntime(null)
    setPreviewError('')
    setEvents([])
    seenEventIdsRef.current = new Set()
    filesSignatureRef.current = ''
    filesByPathRef.current = new Map()
    clearWorkspaceDownloadCache()
    setFiles([])
    setSelectedPath('')
    setSelectedContent('')
    setSelectedOriginalContent('')
    setSelectedFileSaveError('')
    setSelectedFileLoading(false)
    setSelectedFileSaving(false)
    setSelectedImageLoading(false)
    clearSelectedImagePreview()
    setFileContextMenu(null)
    setFileDeletingPath('')
    setProject(null)
    setRuntimeConfigDetected(false)
    dispatchAgent({ type: 'reset' })

    if (projectId === 'new') {
      setWorkspaceId('')
      setLoadingProject(false)
      return
    }
    void loadWorkspace(projectId)
  }, [authReady, canUseWorkspace, loadWorkspace, projectId])

  useEffect(() => {
    const iframe = previewFrameRef.current
    if (!iframe || !workspaceId || !canUseWorkspace || !previewEntryUrl) return undefined
    return bindLycheeAiRuntimeBridge({
      iframe,
      previewUrl: previewEntryUrl,
      scope: 'workspace',
      runRequest: async (request) => {
        const payload = lycheeRuntimePayloadWithRequestId(request)
        return request.capability === 'image'
          ? await runAiWorkspaceRuntimeImage(workspaceId, payload)
          : await runAiWorkspaceRuntimeChat(workspaceId, payload)
      },
      onBalanceUpdate: (remaining) => window.setTimeout(() => setLycheeBalance(remaining), 0),
      onError: (error, message) => {
        if (isLycheeRuntimeAuthError(error)) showNotice?.('请先登录后再使用 AI。')
        else if (message === '余额不足') showNotice?.('余额不足', 'error')
      },
    })
  }, [activeView, canUseWorkspace, previewEntryUrl, previewReloadNonce, showNotice, workspaceId])

  useEffect(() => {
    const iframe = previewFrameRef.current
    const dbMode = dbModeFromPreviewRuntime(previewDataRuntime, workspaceId)
    if (!iframe || !previewEntryUrl || !dbMode) return undefined
    return bindLycheeDbBridge({
      iframe,
      renderUrl: previewEntryUrl,
      mode: dbMode,
    })
  }, [activeView, previewDataRuntime, previewEntryUrl, previewReloadNonce, workspaceId])

  const runPreviewRuntimeRequest = useCallback(async (request: LycheeRuntimeRequestMessage) => {
    if (!workspaceId || !canUseWorkspace) throw new Error('请先登录后再使用 AI。')
    try {
      const payload = lycheeRuntimePayloadWithRequestId(request)
      const result = request.capability === 'image'
        ? await runAiWorkspaceRuntimeImage(workspaceId, payload)
        : await runAiWorkspaceRuntimeChat(workspaceId, payload)
      const remaining = lycheeRuntimeRemainingBalance(result)
      if (remaining !== null) {
        window.setTimeout(() => setLycheeBalance(remaining), 0)
      }
      return result
    } catch (error) {
      const message = normalizeLycheeRuntimeError(error)
      const userError = { ...toUserError(error), message }
      if (isLycheeRuntimeAuthError(error)) showNotice?.(userError)
      else showNotice?.(userError, message === '余额不足' ? 'error' : 'status')
      throw userError
    }
  }, [canUseWorkspace, showNotice, workspaceId])

  const installPreviewRuntime = useCallback(async () => {
    if (!workspaceId || !canUseWorkspace) return
    const frameWindow = previewFrameRef.current?.contentWindow
    if (!frameWindow) return
    let frameDocument: Document | null = null
    try {
      frameDocument = previewFrameRef.current?.contentDocument ?? null
    } catch {
      return
    }
    if (!frameDocument) return

    let configText = ''
    try {
      configText = await fetchWorkspaceRuntimeConfigText(workspaceId)
    } catch {
      setRuntimeConfigDetected(false)
      return
    }
    setRuntimeConfigDetected(true)

    if (frameWindow !== previewFrameRef.current?.contentWindow) return
    const capabilities = readLycheeRuntimeCapabilities(configText)
    if (!capabilities.length) return

    installLycheeRuntimeApi(frameWindow, {
      capabilities,
      workspaceId,
      handleRequest: runPreviewRuntimeRequest,
    })
  }, [canUseWorkspace, runPreviewRuntimeRequest, workspaceId])

  const applyWorkspaceEvent = useCallback((event: AiWorkspaceEvent) => {
    if (event.id && seenEventIdsRef.current.has(event.id)) return
    if (event.id) seenEventIdsRef.current.add(event.id)
    dispatchAgent({ type: 'event', event })
    handlePreviewSyncEvent(event)
    if (event.id) {
      setEvents((current) => {
        if (event.type === 'user' && event.text) {
          const localUserEvent = current.find((item) => item.id?.startsWith('local-user-') && item.text === event.text)
          const nextEvents = current.filter((item) => item !== localUserEvent)
          return dedupeEvents([
            ...nextEvents,
            localUserEvent
              ? { ...event, at: localUserEvent.at, payload: event.payload ?? localUserEvent.payload }
              : event,
          ]).slice(-400)
        }
        return dedupeEvents([...current, event]).slice(-400)
      })
    }
    if (
      event.type === 'run_start'
      || event.type === 'run_progress'
      || isWorkspaceDeltaEvent(event)
      || event.type === 'command_start'
      || event.type === 'tool_start'
      || event.type === 'file_activity'
      || event.type === 'image_start'
    ) {
      beginMobileActivity()
      setNowMs(Date.now())
      setProject((current) => current ? { ...current, status: 'RUNNING' } : current)
    }
    if (event.type === 'billing') {
      const nextBalance = lycheeCountFromBillingPayload(event.payload)
      if (nextBalance !== null) setLycheeBalance(nextBalance)
    }
    if (event.type === 'run_complete' || event.type === 'run_failed' || event.type === 'stopped') {
      if (event.type === 'run_complete') waitForMobileActivityPreview()
      else holdMobileActivity()
      setNowMs(eventTimeMs(event) || Date.now())
      const nextStatus = terminalStatus(event.type)
      if (nextStatus) setProject((current) => current ? { ...current, status: nextStatus } : current)
      void refreshLycheeBalance()
    }
  }, [beginMobileActivity, handlePreviewSyncEvent, holdMobileActivity, refreshLycheeBalance, waitForMobileActivityPreview])

  const applyWorkspaceStreamEvent = useCallback((event: AiWorkspaceEvent) => {
    applyWorkspaceEvent(event)
  }, [applyWorkspaceEvent])

  const { connected: streamConnected, waitUntilConnected } = useAiWorkspaceAgentStream({
    workspaceId,
    enabled: canUseWorkspace,
    running,
    onEvent: applyWorkspaceStreamEvent,
    onReset: () => refreshWorkspaceDetail(workspaceId, true, true),
    onFallbackPoll: () => refreshWorkspaceDetail(workspaceId, false),
    onConnectionLost: () => dispatchAgent({ type: 'connection-lost' }),
  })

  const beginResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.preventDefault()
    stopResizeDrag()
    const element = event.currentTarget
    const previousCursor = document.body.style.cursor
    const previousUserSelect = document.body.style.userSelect
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    resizeDragRef.current = {
      pointerId: event.pointerId,
      element,
      previousCursor,
      previousUserSelect,
    }
    try {
      element.setPointerCapture(event.pointerId)
    } catch {
      // Window listeners below keep the drag usable.
    }
    const move = (moveEvent: PointerEvent) => {
      const drag = resizeDragRef.current
      if (!drag || drag.pointerId !== moveEvent.pointerId) return
      if ((moveEvent.buttons & 1) !== 1) {
        stopResizeDrag()
        return
      }
      moveEvent.preventDefault()
      setChatWidth(clampChatWidth(moveEvent.clientX))
    }
    const finish = () => stopResizeDrag()
    const cleanup = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      window.removeEventListener('blur', finish)
      element.removeEventListener('lostpointercapture', finish)
    }
    resizeDragRef.current.cleanup = cleanup
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    window.addEventListener('blur', finish)
    element.addEventListener('lostpointercapture', finish)
  }

  const beginFileTreeResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.preventDefault()
    stopFileTreeResizeDrag()
    const element = event.currentTarget
    const previousCursor = document.body.style.cursor
    const previousUserSelect = document.body.style.userSelect
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    fileTreeResizeDragRef.current = {
      pointerId: event.pointerId,
      element,
      startX: event.clientX,
      startWidth: fileTreeWidth,
      previousCursor,
      previousUserSelect,
    }
    try {
      element.setPointerCapture(event.pointerId)
    } catch {
      // Window listeners below keep the drag usable.
    }
    const move = (moveEvent: PointerEvent) => {
      const drag = fileTreeResizeDragRef.current
      if (!drag || drag.pointerId !== moveEvent.pointerId) return
      if ((moveEvent.buttons & 1) !== 1) {
        stopFileTreeResizeDrag()
        return
      }
      moveEvent.preventDefault()
      setFileTreeWidth(clampFileTreeWidth(drag.startWidth + moveEvent.clientX - drag.startX))
    }
    const finish = () => stopFileTreeResizeDrag()
    const cleanup = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      window.removeEventListener('blur', finish)
      element.removeEventListener('lostpointercapture', finish)
    }
    fileTreeResizeDragRef.current.cleanup = cleanup
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    window.addEventListener('blur', finish)
    element.addEventListener('lostpointercapture', finish)
  }

  async function refreshProject() {
    if (!workspaceId) return
    await Promise.all([
      refreshWorkspaceDetail(workspaceId, false),
      refreshPreview(workspaceId, { reload: true }),
      refreshLycheeBalance(),
    ])
  }

  async function refreshMobilePreview() {
    if (!workspaceId || mobilePreviewRefreshing) return
    setMobilePreviewRefreshing(true)
    try {
      await refreshPreview(workspaceId, { reload: true })
    } finally {
      setMobilePreviewRefreshing(false)
    }
  }

  function handlePreviewFrameLoad() {
    if (!workspaceId) return
    if (mobileActivityAwaitingPreviewRef.current) settleMobileActivity()
    void installPreviewRuntime()
    let bodyText = ''
    try {
      bodyText = previewFrameRef.current?.contentDocument?.body?.innerText ?? ''
    } catch {
      return
    }
    if (!bodyText.includes('AI_WORKSPACE_PREVIEW_TOKEN_INVALID')) return
    const now = Date.now()
    if (now - previewInvalidReloadAtRef.current < previewInvalidReloadCooldownMs) return
    previewInvalidReloadAtRef.current = now
    void refreshPreview(workspaceId, { reload: true, silent: true })
  }

  async function uploadWorkspaceImages(files: FileList | null) {
    if (!workspaceId || imageUploading || imageGenerating) return
    const selected = Array.from(files ?? []).filter(isImageFile)
    if (!selected.length) {
      showNotice?.('请选择图片文件', 'error')
      return
    }
    setImageUploading(true)
    setImageMenuOpen(false)
    try {
      const uploadPaths = uniqueWorkspaceImageUploadPaths(selected)
      const result = await uploadAiWorkspaceFiles(workspaceId, {
        files: selected,
        paths: uploadPaths,
        extract_zip: false,
      })
      const firstPath = result.files.find((file) => file.type === 'file')?.path
      showNotice?.(`已上传 ${result.file_count} 张图片`)
      appendLocalLog(`图片已上传到 ${defaultImageUploadTargetPath}`)
      await refreshFiles(workspaceId, firstPath, 'queued')
    } catch (error) {
      notifyError(`图片上传失败：${friendlyError(error)}`, error)
    } finally {
      setImageUploading(false)
      if (imageInputRef.current) imageInputRef.current.value = ''
    }
  }

  function addComposeImageFiles(files: File[] | FileList | null) {
    const incoming = Array.from(files ?? [])
    if (!incoming.length) return
    const selected = incoming.filter(isImageFile)
    if (!selected.length) {
      showNotice?.('请添加图片文件', 'error')
      return
    }
    const ignoredCount = incoming.length - selected.length
    const current = composeImagesRef.current
    const remainingSlots = Math.max(composeImageMaxCount - current.length, 0)
    if (remainingSlots <= 0) {
      showNotice?.(`最多添加 ${composeImageMaxCount} 张图片`, 'error')
      return
    }
    const accepted = selected.slice(0, remainingSlots).map((file) => ({
      id: createWorkspaceRequestId(),
      file,
      previewUrl: URL.createObjectURL(file),
    }))
    const nextImages = [...current, ...accepted]
    composeImagesRef.current = nextImages
    setComposeImages(nextImages)
    if (selected.length > remainingSlots) showNotice?.(`最多添加 ${composeImageMaxCount} 张图片`, 'error')
    if (ignoredCount > 0) showNotice?.('已跳过非图片文件')
  }

  function handleWorkspaceImageSelection(files: FileList | null) {
    if (workspaceId) {
      void uploadWorkspaceImages(files)
      return
    }
    addComposeImageFiles(files)
    setImageMenuOpen(false)
    if (imageInputRef.current) imageInputRef.current.value = ''
  }

  function removeComposeImage(id: string) {
    const current = composeImagesRef.current
    const removed = current.find((image) => image.id === id)
    if (removed) URL.revokeObjectURL(removed.previewUrl)
    const nextImages = current.filter((image) => image.id !== id)
    composeImagesRef.current = nextImages
    setComposeImages(nextImages)
  }

  function clearComposeImages(images = composeImagesRef.current) {
    images.forEach((image) => URL.revokeObjectURL(image.previewUrl))
    composeImagesRef.current = []
    setComposeImages([])
  }

  function handleComposePaste(event: ReactClipboardEvent<HTMLTextAreaElement>) {
    const dataFiles = Array.from(event.clipboardData.files).filter(isImageFile)
    const itemFiles = Array.from(event.clipboardData.items)
      .map((item) => (item.kind === 'file' ? item.getAsFile() : null))
      .filter((file): file is File => Boolean(file && isImageFile(file)))
    const files = dataFiles.length ? dataFiles : itemFiles
    if (!files.length) return
    event.preventDefault()
    addComposeImageFiles(files)
  }

  function handleComposeDragOver(event: ReactDragEvent<HTMLFormElement>) {
    if (!Array.from(event.dataTransfer.items).some((item) => item.kind === 'file')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setComposeDragActive(true)
  }

  function handleComposeDragLeave(event: ReactDragEvent<HTMLFormElement>) {
    const relatedTarget = event.relatedTarget
    if (relatedTarget instanceof Node && event.currentTarget.contains(relatedTarget)) return
    setComposeDragActive(false)
  }

  function handleComposeDrop(event: ReactDragEvent<HTMLFormElement>) {
    const droppedFiles = Array.from(event.dataTransfer.files)
    setComposeDragActive(false)
    if (!droppedFiles.length) return
    event.preventDefault()
    addComposeImageFiles(droppedFiles)
  }

  function insertContextPath(file: AiWorkspaceFile) {
    if (!isContextSelectableWorkspaceFile(file)) return
    const cleanPath = cleanProjectPath(file.path)
    const token = workspaceContextToken(file)
    const textarea = composeTextareaRef.current
    const start = textarea?.selectionStart ?? input.length
    const end = textarea?.selectionEnd ?? input.length
    const activeTrigger = contextTriggerRange(input, start)
    const replaceStart = activeTrigger?.start ?? start
    const replaceEnd = activeTrigger ? Math.max(activeTrigger.end, end) : end
    const before = input.slice(0, replaceStart)
    const after = input.slice(replaceEnd)
    const needsLeadingSpace = Boolean(before && !/\s$/.test(before))
    const needsTrailingSpace = !after || !/^\s/.test(after)
    const nextInput = `${before}${needsLeadingSpace ? ' ' : ''}${token}${needsTrailingSpace ? ' ' : ''}${after}`
    const cursor = before.length + (needsLeadingSpace ? 1 : 0) + token.length + (needsTrailingSpace ? 1 : 0)
    setInput(nextInput)
    setContextPaths((current) => {
      const next = current.filter((item) => cleanProjectPath(item.path) !== cleanPath)
      next.push({ path: cleanPath, type: workspaceFileContextType(file) })
      return next.slice(-20)
    })
    setContextCaret(null)
    setContextMenuOpen(false)
    window.setTimeout(() => {
      const nextTextarea = composeTextareaRef.current
      nextTextarea?.focus()
      nextTextarea?.setSelectionRange(cursor, cursor)
    }, 0)
  }

  function moveContextActiveIndex(direction: number) {
    setContextActiveIndex((current) => {
      if (!rankedContextFiles.length) return 0
      const next = current + direction
      if (next < 0) return rankedContextFiles.length - 1
      if (next >= rankedContextFiles.length) return 0
      return next
    })
  }

  function handleContextMenuKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
    if (!contextMenuOpen) return false
    if (event.key === 'Escape') {
      event.preventDefault()
      setContextMenuOpen(false)
      composeTextareaRef.current?.focus()
      return true
    }
    if (rankedContextFiles.length && (event.key === 'ArrowDown' || event.key === 'ArrowRight')) {
      event.preventDefault()
      moveContextActiveIndex(1)
      return true
    }
    if (rankedContextFiles.length && (event.key === 'ArrowUp' || event.key === 'ArrowLeft')) {
      event.preventDefault()
      moveContextActiveIndex(-1)
      return true
    }
    if (rankedContextFiles.length && event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      insertContextPath(rankedContextFiles[contextActiveIndex] ?? rankedContextFiles[0])
      return true
    }
    return false
  }

  function openContextMenuFromButton() {
    if (!canOpenContextMenu) return
    const textarea = composeTextareaRef.current
    const start = textarea?.selectionStart ?? input.length
    const end = textarea?.selectionEnd ?? input.length
    const activeTrigger = contextTriggerRange(input, start)
    if (contextMenuOpen && activeTrigger) {
      setContextMenuOpen(false)
      window.setTimeout(() => textarea?.focus(), 0)
      return
    }

    if (activeTrigger) {
      setContextCaret(start)
      setContextMenuOpen(true)
      window.setTimeout(() => {
        const nextTextarea = composeTextareaRef.current
        nextTextarea?.focus()
        nextTextarea?.setSelectionRange(start, start)
      }, 0)
      return
    }

    const before = input.slice(0, start)
    const after = input.slice(end)
    const needsLeadingSpace = Boolean(before && !/\s$/.test(before))
    const token = `${needsLeadingSpace ? ' ' : ''}@`
    const nextInput = `${before}${token}${after}`
    const caret = before.length + token.length
    setInput(nextInput)
    setContextCaret(caret)
    setContextMenuOpen(true)
    window.setTimeout(() => {
      const nextTextarea = composeTextareaRef.current
      nextTextarea?.focus()
      nextTextarea?.setSelectionRange(caret, caret)
    }, 0)
  }

  function workspaceUploadTargetPath() {
    if (isSkillAuthoringWorkspace && !selectedFile) return ''
    if (!selectedFile) return ''
    if (selectedFile.type === 'dir') return cleanProjectPath(selectedFile.path)
    return parentPathFromPath(selectedFile.path)
  }

  async function uploadWorkspaceFileList(files: File[]) {
    if (!workspaceId || fileUploading) return false
    const selected = files.filter((file) => !isIgnoredWorkspaceUploadFile(file))
    if (!selected.length) {
      showNotice?.(files.length ? '所选内容中没有可上传文件' : '请选择文件', 'error')
      return false
    }
    const targetPath = workspaceUploadTargetPath()
    const effectiveTargetPath = targetPath.trim() || undefined
    setFileUploading(true)
    setImageMenuOpen(false)
    try {
      const result = await uploadAiWorkspaceFiles(workspaceId, {
        files: selected,
        target_path: effectiveTargetPath,
        extract_zip: true,
      })
      const firstPath = result.files.find((file) => file.type === 'file')?.path
      const statusCounts = result.files.reduce<Record<string, number>>((counts, file) => {
        const status = file.upload_status || file.uploadStatus || 'created'
        counts[status] = (counts[status] ?? 0) + 1
        return counts
      }, {})
      const statusNote = [
        statusCounts.overwritten ? `覆盖 ${statusCounts.overwritten}` : '',
        statusCounts.renamed ? `重命名 ${statusCounts.renamed}` : '',
        statusCounts.skipped ? `跳过 ${statusCounts.skipped}` : '',
      ].filter(Boolean).join('，')
      const uploadTargetLabel = effectiveTargetPath || '根目录'
      showNotice?.(`文件已上传到 ${uploadTargetLabel}${statusNote ? `，${statusNote}` : ''}`)
      appendLocalLog(`文件已上传到 ${uploadTargetLabel}`)
      await refreshFiles(workspaceId, firstPath, 'queued')
      return true
    } catch (error) {
      notifyError(`文件上传失败：${friendlyError(error)}`, error)
      return false
    } finally {
      setFileUploading(false)
      if (workspaceFileInputRef.current) workspaceFileInputRef.current.value = ''
    }
  }

  async function uploadWorkspaceFiles(files: FileList | null) {
    await uploadWorkspaceFileList(Array.from(files ?? []))
  }

  function openWorkspaceFilePicker() {
    workspaceFileInputRef.current?.click()
  }

  async function saveSelectedFile() {
    const cleanPath = cleanProjectPath(selectedPath)
    if (!workspaceId || !cleanPath || selectedContent === null || selectedFileSaving) return
    if (running) {
      showNotice?.('工作区正在运行，暂时不能保存文件', 'error')
      return
    }
    const currentFile = filesByPathRef.current.get(cleanPath)
    if (!currentFile || currentFile.type !== 'file' || !isLikelyTextFile(cleanPath) || isProtectedWorkspacePath(cleanPath)) {
      showNotice?.('这个文件不能直接编辑', 'error')
      return
    }
    setSelectedFileSaving(true)
    setSelectedFileSaveError('')
    try {
      const result = await saveAiWorkspaceFile(workspaceId, {
        path: cleanPath,
        content: selectedContent,
        expected_updated_at: currentFile.updated_at || undefined,
      })
      const nextFiles = sortFiles(result.files)
      filesSignatureRef.current = fileTreeSignature(nextFiles)
      filesByPathRef.current = fileMapByPath(nextFiles)
      setFiles(nextFiles)
      setSelectedOriginalContent(selectedContent)
      showNotice?.('文件已保存')
      if (hasPreviewEntry(nextFiles)) void reloadPreviewWithCurrentToken(workspaceId)
    } catch (error) {
      const message = friendlyError(error)
      setSelectedFileSaveError(message)
      showNotice?.({ ...toUserError(error), message }, 'error')
    } finally {
      setSelectedFileSaving(false)
    }
  }

  function openFileContextMenu(path: string, clientX: number, clientY: number) {
    const cleanPath = cleanProjectPath(path)
    if (!cleanPath || isProtectedWorkspacePath(cleanPath) || !canManageFiles) return
    const width = 196
    const height = 104
    setFileContextMenu({
      path: cleanPath,
      x: Math.max(8, Math.min(clientX, window.innerWidth - width - 8)),
      y: Math.max(8, Math.min(clientY, window.innerHeight - height - 8)),
      mode: 'actions',
      renameValue: fileNameFromPath(cleanPath),
    })
  }

  async function deleteWorkspaceFile(path: string) {
    const cleanPath = cleanProjectPath(path)
    if (!workspaceId || !cleanPath || fileDeletingPath) return
    if (!canManageFiles) {
      showNotice?.('任务运行中，稍后再试', 'error')
      return
    }
    setFileDeletingPath(cleanPath)
    try {
      const result = await deleteAiWorkspaceFile(workspaceId, cleanPath)
      Array.from(workspaceDownloadCacheRef.current.keys()).forEach((key) => {
        if (!key.startsWith(workspaceDownloadCachePrefix(workspaceId, cleanPath))) return
        const entry = workspaceDownloadCacheRef.current.get(key)
        if (entry?.previewUrl) URL.revokeObjectURL(entry.previewUrl)
        workspaceDownloadCacheRef.current.delete(key)
      })
      if (isPathWithin(selectedPathRef.current, cleanPath)) clearSelectedFileView()
      setFileContextMenu(null)
      showNotice?.(result.deleted_count > 1 ? '目录已删除' : '文件已删除')
      if (result.files.length) applyFileSnapshot(result.files)
      else await refreshFiles(workspaceId, undefined, 'queued')
    } catch (error) {
      notifyError(`删除失败：${friendlyError(error)}`, error)
    } finally {
      setFileDeletingPath('')
    }
  }

  async function moveWorkspaceFile(fromPath: string, toPath: string, overwrite = false, operation: 'move' | 'rename' = 'move') {
    const cleanFromPath = cleanProjectPath(fromPath)
    const cleanToPath = cleanProjectPath(toPath)
    if (!workspaceId || !cleanFromPath || !cleanToPath || fileMovingPath) return
    if (!canManageFiles) {
      showNotice?.('任务运行中，稍后再试', 'error')
      return
    }
    if (cleanFromPath === cleanToPath) {
      setFileContextMenu(null)
      return
    }
    setFileMovingPath(cleanFromPath)
    try {
      const result = await moveAiWorkspaceFile(workspaceId, {
        from_path: cleanFromPath,
        to_path: cleanToPath,
        overwrite,
      })
      Array.from(workspaceDownloadCacheRef.current.keys()).forEach((key) => {
        if (!key.startsWith(workspaceDownloadCachePrefix(workspaceId, cleanFromPath))) return
        const entry = workspaceDownloadCacheRef.current.get(key)
        if (entry?.previewUrl) URL.revokeObjectURL(entry.previewUrl)
        workspaceDownloadCacheRef.current.delete(key)
      })
      const selected = selectedPathRef.current
      if (selected === cleanFromPath) {
        setSelectedPath(result.to_path)
      } else if (selected.startsWith(`${cleanFromPath}/`)) {
        setSelectedPath(`${result.to_path}/${selected.slice(cleanFromPath.length + 1)}`)
      }
      setFileContextMenu(null)
      showNotice?.(result.overwritten ? '已覆盖并移动' : operation === 'rename' ? '重命名完成' : '文件已移动')
      if (result.files.length) applyFileSnapshot(result.files, result.to_path)
      else await refreshFiles(workspaceId, result.to_path, 'queued')
    } catch (error) {
      notifyError(`${operation === 'rename' ? '重命名' : '移动'}失败：${friendlyError(error)}`, error)
    } finally {
      setFileMovingPath('')
    }
  }

  async function submitFileRename() {
    const menu = fileContextMenu
    if (!menu || menu.mode !== 'rename') return
    const targetPath = buildRenameTarget(menu.path, menu.renameValue)
    if (!targetPath) {
      showNotice?.('请输入有效名称', 'error')
      return
    }
    await moveWorkspaceFile(menu.path, targetPath, false, 'rename')
  }

  function handleFileDropOnDirectory(event: ReactDragEvent<HTMLDivElement>, targetDirectoryPath: string) {
    const sourcePath = event.dataTransfer.getData('text/plain') || fileDraggingPath
    setFileDraggingPath('')
    if (!sourcePath || !targetDirectoryPath || !canManageFiles) return
    event.preventDefault()
    const targetPath = buildMoveTarget(sourcePath, targetDirectoryPath)
    if (!targetPath || cleanProjectPath(sourcePath) === targetPath) return
    void moveWorkspaceFile(sourcePath, targetPath, false)
  }

  function openImageGenerateDialog() {
    if (!workspaceId || imageGenerating) return
    setImageMenuOpen(false)
    setImageGenerateForm((current) => ({
      ...current,
      targetPath: current.targetPath.trim() || defaultImageGenerateTargetPath,
    }))
    setImageGenerateOpen(true)
  }

  function updateImageGenerateField(field: keyof ImageGenerateForm, value: string) {
    setImageGenerateForm((current) => ({ ...current, [field]: value }))
  }

  async function submitImageGenerate() {
    if (!workspaceId || imageGenerating) return
    const prompt = imageGenerateForm.prompt.trim()
    if (!prompt) {
      showNotice?.('先写图片提示词', 'error')
      return
    }
    setImageGenerating(true)
    appendLocalLog('正在生成图片素材')
    try {
      const result = await generateAiWorkspaceImage(workspaceId, {
        request_id: createWorkspaceRequestId(),
        prompt,
        style: imageGenerateForm.style,
        target_path: imageGenerateForm.targetPath || defaultImageGenerateTargetPath,
        filename: imageGenerateForm.filename,
      })
      if (typeof result.remaining_lychee_count === 'number' && Number.isFinite(result.remaining_lychee_count)) {
        setLycheeBalance(result.remaining_lychee_count)
      }
      showNotice?.(result.message || '图片已生成')
      appendLocalLog(`图片已生成：${result.file.path}`)
      setImageGenerateOpen(false)
      setImageGenerateForm({
        prompt: '',
        style: '',
        targetPath: defaultImageGenerateTargetPath,
        filename: '',
      })
      await refreshFiles(workspaceId, result.file.path, 'queued')
    } catch (error) {
      notifyError(`图片生成失败：${friendlyError(error)}`, error)
    } finally {
      setImageGenerating(false)
    }
  }

  function clearPublishCover() {
    publishCoverLoadIdRef.current += 1
    setCoverDragActive(false)
    setPublishCover((current) => {
      if (shouldRevokePublishCoverUrl(current)) URL.revokeObjectURL(current.previewUrl)
      publishCoverRef.current = null
      return null
    })
    if (coverInputRef.current) coverInputRef.current.value = ''
  }

  function applyPublishCoverFile(file: File | null) {
    if (publishing) return
    if (!file) return
    if (!isImageFile(file)) {
      showNotice?.('请选择图片文件', 'error')
      if (coverInputRef.current) coverInputRef.current.value = ''
      return
    }
    publishCoverLoadIdRef.current += 1
    const nextCover = {
      file,
      previewUrl: URL.createObjectURL(file),
      source: 'local' as const,
    }
    setPublishCover((current) => {
      if (shouldRevokePublishCoverUrl(current)) URL.revokeObjectURL(current.previewUrl)
      publishCoverRef.current = nextCover
      return nextCover
    })
    setPublishResult(null)
    if (coverInputRef.current) coverInputRef.current.value = ''
  }

  function applyExistingPublishCover(coverUrl: string | null | undefined) {
    const previewUrl = normalizeBackendDocumentUrl(coverUrl) ?? coverUrl?.trim() ?? ''
    if (!previewUrl) return false
    publishCoverLoadIdRef.current += 1
    const nextCover: PublishCoverDraft = {
      previewUrl,
      source: 'existing',
    }
    setPublishCover((current) => {
      if (shouldRevokePublishCoverUrl(current)) URL.revokeObjectURL(current.previewUrl)
      publishCoverRef.current = nextCover
      return nextCover
    })
    return true
  }

  async function applyWorkspacePublishCover(nextWorkspaceId: string, file: AiWorkspaceFile) {
    const path = cleanWorkspaceFilePath(file.path)
    if (!nextWorkspaceId || !path) return
    const loadId = publishCoverLoadIdRef.current + 1
    publishCoverLoadIdRef.current = loadId
    try {
      const previewUrl = await loadImageResultPreviewUrl(nextWorkspaceId, {
        path,
        size: typeof file.size === 'number' ? file.size : null,
        updatedAt: file.updated_at ?? '',
      })
      if (publishCoverLoadIdRef.current !== loadId || publishCoverRef.current) return
      const nextCover: PublishCoverDraft = {
        previewUrl,
        source: 'workspace',
        path,
      }
      publishCoverRef.current = nextCover
      setPublishCover(nextCover)
    } catch (error) {
      if (publishCoverLoadIdRef.current === loadId) {
        appendLocalLog(`自动读取封面失败：${friendlyError(error)}`)
      }
    }
  }

  function handlePublishCoverSelect(files: FileList | null) {
    applyPublishCoverFile(files?.[0] ?? null)
  }

  function handlePublishCoverDragOver(event: ReactDragEvent<HTMLLabelElement>) {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setCoverDragActive(true)
  }

  function handlePublishCoverDragLeave(event: ReactDragEvent<HTMLLabelElement>) {
    const relatedTarget = event.relatedTarget
    if (relatedTarget instanceof Node && event.currentTarget.contains(relatedTarget)) return
    setCoverDragActive(false)
  }

  function handlePublishCoverDrop(event: ReactDragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setCoverDragActive(false)
    const droppedFiles = Array.from(event.dataTransfer.files)
    const nextCover = droppedFiles.find(isImageFile) ?? null
    if (!nextCover && droppedFiles.length) {
      showNotice?.('请选择图片文件', 'error')
      return
    }
    applyPublishCoverFile(nextCover)
  }

  function closePublishDialog() {
    if (publishing) return
    clearPublishCover()
    setPublishOpen(false)
  }

  function contextTokenPresent(prompt: string, contextPath: AiWorkspaceContextPath) {
    const token = `@${cleanProjectPath(contextPath.path)}`
    return prompt.includes(token)
  }

  function currentPromptContextPaths(prompt: string) {
    const filesByPath = filesByPathRef.current
    return contextPaths
      .map((item) => ({
        path: cleanProjectPath(item.path),
        type: item.type === 'dir' ? 'directory' : item.type,
      }))
      .filter((item) => {
        const file = filesByPath.get(item.path)
        return file && isContextSelectableWorkspaceFile(file) && contextTokenPresent(prompt, item)
      })
      .slice(0, 20)
  }

  function selectConversationStarter(option: WorkspaceStarterOption) {
    setSelectedStarterId(option.id)
    setInput(option.prompt)
    setContextPaths([])
    setContextMenuOpen(false)
    window.requestAnimationFrame(() => {
      const textarea = composeTextareaRef.current
      if (!textarea) return
      textarea.focus()
      textarea.setSelectionRange(option.prompt.length, option.prompt.length)
    })
  }

  function clearMobileVoiceHoldTimer() {
    if (mobileVoiceHoldTimerRef.current === null) return
    window.clearTimeout(mobileVoiceHoldTimerRef.current)
    mobileVoiceHoldTimerRef.current = null
  }

  function stopMobileVoiceMeter() {
    if (mobileVoiceMeterFrameRef.current !== null) {
      window.cancelAnimationFrame(mobileVoiceMeterFrameRef.current)
      mobileVoiceMeterFrameRef.current = null
    }
    mobileVoiceStreamRef.current?.getTracks().forEach((track) => track.stop())
    mobileVoiceStreamRef.current = null
    const audioContext = mobileVoiceAudioContextRef.current
    mobileVoiceAudioContextRef.current = null
    if (audioContext && audioContext.state !== 'closed') void audioContext.close()
    mobileVoiceWaveRef.current?.querySelectorAll('i').forEach((bar) => {
      bar.style.removeProperty('transform')
      bar.style.removeProperty('opacity')
    })
  }

  function startMobileVoiceMeter(stream: MediaStream) {
    const audioWindow = window as typeof window & { webkitAudioContext?: typeof AudioContext }
    const AudioContextConstructor = window.AudioContext ?? audioWindow.webkitAudioContext
    if (!AudioContextConstructor) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }

    const audioContext = new AudioContextConstructor()
    const analyser = audioContext.createAnalyser()
    analyser.fftSize = 64
    analyser.smoothingTimeConstant = .74
    analyser.minDecibels = -88
    analyser.maxDecibels = -22
    audioContext.createMediaStreamSource(stream).connect(analyser)
    mobileVoiceStreamRef.current = stream
    mobileVoiceAudioContextRef.current = audioContext
    if (audioContext.state === 'suspended') void audioContext.resume()
    const levels = new Uint8Array(analyser.frequencyBinCount)

    const renderMeter = () => {
      analyser.getByteFrequencyData(levels)
      const bars = mobileVoiceWaveRef.current?.querySelectorAll('i') ?? []
      const center = Math.max(1, (bars.length - 1) / 2)
      bars.forEach((bar, index) => {
        const distanceFromCenter = Math.abs(index - center) / center
        const levelIndex = Math.min(levels.length - 1, Math.round(distanceFromCenter * (levels.length - 1) * .72))
        const level = levels[levelIndex] / 255
        bar.style.transform = `scaleY(${(.14 + level * .94).toFixed(3)})`
        bar.style.opacity = `${(.52 + level * .48).toFixed(3)}`
      })
      mobileVoiceMeterFrameRef.current = window.requestAnimationFrame(renderMeter)
    }
    renderMeter()
  }

  function finishMobileVoiceInput() {
    clearMobileVoiceHoldTimer()
    mobileVoicePointerRef.current = null
    mobileVoiceActiveRef.current = false
    mobileVoiceStartTokenRef.current += 1
    stopMobileVoiceMeter()
    const recognition = mobileVoiceRecognitionRef.current
    mobileVoiceRecognitionRef.current = null
    setMobileVoiceListening(false)
    if (!recognition) {
      return
    }
    try {
      recognition.stop()
    } catch {
      recognition.abort()
    }
  }

  async function startMobileVoiceInput() {
    if (!mobileChrome.mobileViewport || mobileVoiceRecognitionRef.current) return
    const speechWindow = window as typeof window & {
      SpeechRecognition?: WorkspaceSpeechRecognitionConstructor
      webkitSpeechRecognition?: WorkspaceSpeechRecognitionConstructor
    }
    const SpeechRecognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    if (!SpeechRecognition) {
      showNotice?.('当前浏览器暂不支持语音输入', 'error')
      return
    }

    const startToken = mobileVoiceStartTokenRef.current + 1
    mobileVoiceStartTokenRef.current = startToken
    const recognition = new SpeechRecognition()
    const baseInput = input.trimEnd()
    mobileVoiceBaseInputRef.current = baseInput
    recognition.lang = 'zh-CN'
    recognition.continuous = true
    recognition.interimResults = true
    recognition.onresult = (event) => {
      let transcript = ''
      for (let index = 0; index < event.results.length; index += 1) {
        transcript += event.results[index]?.[0]?.transcript ?? ''
      }
      const spokenText = transcript.trim()
      const prefix = mobileVoiceBaseInputRef.current
      setInput(prefix && spokenText ? `${prefix} ${spokenText}` : prefix || spokenText)
    }
    recognition.onerror = (event) => {
      const silentError = event.error === 'aborted' || event.error === 'no-speech'
      mobileVoiceActiveRef.current = false
      stopMobileVoiceMeter()
      setMobileVoiceListening(false)
      if (silentError) return
      showNotice?.(event.error === 'not-allowed' || event.error === 'service-not-allowed'
        ? '请允许麦克风权限后再使用语音输入'
        : '语音输入暂时不可用', 'error')
    }
    recognition.onend = () => {
      if (mobileVoiceRecognitionRef.current === recognition) mobileVoiceRecognitionRef.current = null
      mobileVoiceActiveRef.current = false
      stopMobileVoiceMeter()
      setMobileVoiceListening(false)
    }

    mobileVoiceActiveRef.current = true
    setMobileVoiceListening(true)
    setContextMenuOpen(false)
    composeTextareaRef.current?.blur()
    window.getSelection()?.removeAllRanges()

    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('MEDIA_DEVICES_UNAVAILABLE')
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          autoGainControl: true,
          echoCancellation: true,
          noiseSuppression: true,
        },
      })
      if (mobileVoiceStartTokenRef.current !== startToken || !mobileVoicePointerRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      startMobileVoiceMeter(stream)
      mobileVoiceRecognitionRef.current = recognition
      recognition.start()
    } catch {
      if (mobileVoiceStartTokenRef.current !== startToken) return
      mobileVoiceRecognitionRef.current = null
      mobileVoiceActiveRef.current = false
      stopMobileVoiceMeter()
      setMobileVoiceListening(false)
      recognition.abort()
      showNotice?.('请允许麦克风权限后再使用语音输入', 'error')
    }
  }

  function handleMobileVoicePointerDown(event: ReactPointerEvent<HTMLTextAreaElement>) {
    if (!mobileChrome.mobileViewport || event.button !== 0) return
    clearMobileVoiceHoldTimer()
    mobileVoicePointerRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    }
    event.currentTarget.setPointerCapture?.(event.pointerId)
    mobileVoiceHoldTimerRef.current = window.setTimeout(() => {
      mobileVoiceHoldTimerRef.current = null
      if (mobileVoicePointerRef.current?.pointerId !== event.pointerId) return
      void startMobileVoiceInput()
    }, 300)
  }

  function handleMobileVoicePointerMove(event: ReactPointerEvent<HTMLTextAreaElement>) {
    const pointer = mobileVoicePointerRef.current
    if (!pointer || pointer.pointerId !== event.pointerId || mobileVoiceRecognitionRef.current) return
    if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 8) return
    clearMobileVoiceHoldTimer()
    mobileVoicePointerRef.current = null
  }

  function handleMobileVoicePointerEnd(event: ReactPointerEvent<HTMLTextAreaElement>) {
    const pointer = mobileVoicePointerRef.current
    if (pointer?.pointerId !== event.pointerId) return
    const voiceStarted = mobileVoiceActiveRef.current || Boolean(mobileVoiceRecognitionRef.current)
    if (voiceStarted) {
      finishMobileVoiceInput()
      return
    }
    clearMobileVoiceHoldTimer()
    mobileVoicePointerRef.current = null
    if (event.type !== 'pointerup') return
    event.currentTarget.focus()
    const caret = event.currentTarget.value.length
    event.currentTarget.setSelectionRange(caret, caret)
  }

  function openWorkspaceView(view: EditorView) {
    if (conversationIntroVisible) setConversationIntroDismissed(true)
    setActiveView(view)
  }

  function openWorkspaceTutorial() {
    if (canShowWorkspaceTutorialModal) {
      setWorkspaceTutorialSource('manual')
      return
    }
    openWorkspaceView('tutorial')
  }

  function closeWorkspaceTutorial() {
    setWorkspaceTutorialSource(null)
  }

  function beginConversationIntroExit() {
    if (!conversationIntroVisible || conversationIntroExiting) return
    if (conversationIntroTimerRef.current !== null) window.clearTimeout(conversationIntroTimerRef.current)
    setContextMenuOpen(false)
    setImageMenuOpen(false)
    setReasoningMenuOpen(false)
    setConversationIntroExiting(true)
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    conversationIntroTimerRef.current = window.setTimeout(() => {
      conversationIntroTimerRef.current = null
      setConversationIntroExiting(false)
    }, reduceMotion ? 0 : 560)
  }

  async function ensureDraftWorkspace() {
    if (workspaceId) return workspaceId
    if (projectId !== 'new') throw new Error('AI_WORKSPACE_ID_REQUIRED')
    let request = draftWorkspaceRequestRef.current
    if (!request) {
      setCreatingDraftWorkspace(true)
      request = createAiWorkspace({
        title: '新建 AI 工作区',
        ai_enabled: true,
        workspace_kind: 'CREATION',
      })
      draftWorkspaceRequestRef.current = request
    }
    try {
      const workspace = await request
      setWorkspaceId(workspace.workspace_id)
      setProject(workspace)
      window.history.replaceState({}, '', projectEditorHref(workspace.workspace_id))
      return workspace.workspace_id
    } finally {
      if (draftWorkspaceRequestRef.current === request) draftWorkspaceRequestRef.current = null
      setCreatingDraftWorkspace(false)
    }
  }

  async function sendPrompt(promptOverride?: string) {
    const prompt = (promptOverride ?? input).trim()
    const images = promptOverride === undefined ? composeImagesRef.current : []
    if ((!prompt && !images.length) || running || sendSubmissionLockRef.current) return
    sendSubmissionLockRef.current = true
    let activeWorkspaceId = workspaceId
    if (!activeWorkspaceId) {
      try {
        activeWorkspaceId = await ensureDraftWorkspace()
      } catch (error) {
        notifyError(`工作区创建失败：${friendlyError(error)}`, error)
        sendSubmissionLockRef.current = false
        return
      }
    }
    if (!streamConnected && !await waitUntilConnected(5_000)) {
      notifyError('工作区连接失败，请稍后重试')
      sendSubmissionLockRef.current = false
      return
    }
    const imageDrafts = [...images]
    const promptContextPaths = currentPromptContextPaths(prompt)
    const previousContextPaths = contextPaths
    const localAttachments = imageDrafts.map((image, index) => ({
      path: `local-preview-${image.id || index}.${uploadImageExtension(image.file)}`,
      size: typeof image.file.size === 'number' ? image.file.size : null,
      updatedAt: new Date().toISOString(),
      previewUrl: image.previewUrl,
    }))
    beginConversationIntroExit()
    beginMobileActivity()
    dispatchAgent({ type: 'begin-local-run' })
    setInput('')
    setContextPaths([])
    setContextMenuOpen(false)
    const localUserEventId = appendLocalUserMessage(prompt, localAttachments)
    composeImagesRef.current = []
    setComposeImages([])
    try {
      let imagePaths: string[] = []
      if (imageDrafts.length) {
        const uploadFiles = imageDrafts.map((image) => image.file)
        const uploadPaths = uniqueWorkspaceImageUploadPaths(uploadFiles)
        const uploadResult = await uploadAiWorkspaceFiles(activeWorkspaceId, {
          files: uploadFiles,
          paths: uploadPaths,
          extract_zip: false,
        })
        imagePaths = uploadResult.files
          .filter((file) => file.type === 'file')
          .map((file) => cleanWorkspaceFilePath(file.path))
          .filter(Boolean)
        if (!imagePaths.length) throw new Error('图片上传后没有返回文件路径')
        const firstPath = imagePaths[0]
        appendLocalLog(`图片已上传到 ${defaultImageUploadTargetPath}`)
        await refreshFiles(activeWorkspaceId, firstPath, 'token')
      }
      const finalPrompt = composePromptWithImagePaths(prompt, imagePaths)
      const uploadedAttachments = imagePaths.map((path, index) => ({
        ...(localAttachments[index] ?? {
          size: null,
          updatedAt: new Date().toISOString(),
        }),
        path,
      }))
      if (imageDrafts.length) {
        uploadedAttachments
          .filter((image) => image.previewUrl)
          .forEach((image) => sentImagePreviewUrlsRef.current.add(image.previewUrl as string))
      }
      if (finalPrompt !== prompt) {
        setEvents((current) => {
          const localEvent = [...current].reverse().find((item) => item.id?.startsWith('local-user-') && item.text === prompt)
          if (!localEvent) return current
          return current.map((item) => (
            item === localEvent
              ? {
                ...item,
                text: finalPrompt,
                payload: uploadedAttachments.length ? { attachments: uploadedAttachments } : item.payload,
              }
              : item
          ))
        })
      }
      const messageReasoningEffort = reasoningOptions.length ? selectedReasoningEffort || undefined : undefined
      if (!streamConnected && !await waitUntilConnected(5_000)) throw new Error('工作区连接失败，请稍后重试')
      const result = await sendAiWorkspaceMessage(activeWorkspaceId, {
        prompt: finalPrompt,
        model_tier: fixedWorkspaceModelTier,
        reasoning_effort: messageReasoningEffort,
        mode: isSkillUsageWorkspace ? 'skill' : staticToolMode,
        constraints: isSkillUsageWorkspace ? '请优先把最终结果放在 outputs/ 目录。' : staticToolConstraints,
        context_paths: promptContextPaths.length ? promptContextPaths : undefined,
      })
      const acceptedReasoningEffort = result.reasoning_effort || messageReasoningEffort || ''
      writeWorkspaceReasoningEffort(activeWorkspaceId, acceptedReasoningEffort)
      if (acceptedReasoningEffort) setSelectedReasoningEffort(acceptedReasoningEffort)
      if (typeof result.remaining_lychee_count === 'number' && Number.isFinite(result.remaining_lychee_count)) {
        setLycheeBalance(result.remaining_lychee_count)
      }
    } catch (error) {
      clearMobileActivityTimers()
      mobileActivityAwaitingPreviewRef.current = false
      updateMobileActivityPhase('idle')
      dispatchAgent({ type: 'reset' })
      setEvents((current) => current.filter((event) => event.id !== localUserEventId))
      setInput(prompt)
      setContextPaths(previousContextPaths)
      composeImagesRef.current = imageDrafts
      setComposeImages(imageDrafts)
      const rawError = error instanceof Error ? error.message : String(error)
      if (rawError.includes('AI_WORKSPACE_CONTEXT_PATH_NOT_FOUND') || rawError.includes('AI_WORKSPACE_CONTEXT_PATH_TYPE_MISMATCH')) {
        void refreshFiles(activeWorkspaceId, undefined, 'token')
      }
      if (rawError.includes('AI_WORKSPACE_MODEL_INVALID') || rawError.includes('AI_WORKSPACE_REASONING_EFFORT_INVALID')) {
        try {
          const payload = await fetchAiWorkspaceModelOptions()
          applyWorkspaceModelOptions(activeWorkspaceId, payload, { forceDefaults: true })
        } catch (refreshError) {
          setReasoningOptionsError(friendlyError(refreshError))
        }
      }
      notifyError(`发送失败：${friendlyError(error)}`, error)
    } finally {
      sendSubmissionLockRef.current = false
    }
  }

  async function stopRun() {
    if (!workspaceId || !running) return
    try {
      const result = await stopAiWorkspace(workspaceId)
      dispatchAgent({ type: 'reset' })
      if (!result.stopped) appendLocalLog('当前没有正在运行的任务')
      void loadWorkspace(workspaceId)
      void refreshLycheeBalance()
    } catch (error) {
      notifyError(`停止失败：${friendlyError(error)}`, error)
    }
  }

  async function openPublishDialog() {
    if (isSkillUsageWorkspace) return
    clearPublishCover()
    setPublishResult(null)
    let latestProject = project
    let latestFiles = files
    if (workspaceId) {
      try {
        const detail = await fetchAiWorkspace(workspaceId)
        latestProject = detail.project
        latestFiles = sortFiles(detail.files)
        setProject(detail.project)
        filesSignatureRef.current = fileTreeSignature(latestFiles)
        filesByPathRef.current = fileMapByPath(latestFiles)
        setFiles(latestFiles)
      } catch (error) {
        appendLocalLog(`发布信息同步失败：${friendlyError(error)}`)
      }
    }
    if (isSkillAuthoringWorkspace && !hasSkillReadme(latestFiles)) {
      setActiveView('code')
      showNotice?.(`发布 Skill 前请先创建 ${skillReadmePath}`, 'error')
      return
    }
    const cachedForm = readCachedPublishForm(workspaceId)
    setPublishForm({
      title: cachedForm?.title ?? (latestProject?.title ?? '').trim(),
      description: cachedForm?.description ?? (latestProject?.description ?? '').trim(),
      galleryTag: isSkillAuthoringWorkspace ? '' : cachedForm?.galleryTag ?? '',
      skillCategory: isSkillAuthoringWorkspace ? cachedForm?.skillCategory || 'OTHER' : '',
      visibility: cachedForm?.visibility ?? '',
      allowRemix: cachedForm?.allowRemix ?? true,
      allowStateSharing: cachedForm?.allowStateSharing ?? false,
      ...pickPublishEntry(latestFiles),
    })
    const hasExistingCover = applyExistingPublishCover(latestProject?.cover_url)
    setPublishOpen(true)
    if (!hasExistingCover) {
      const workspaceCover = latestWorkspaceCoverFile(latestFiles)
      if (workspaceCover) void applyWorkspacePublishCover(workspaceId, workspaceCover)
    }
  }

  function updatePublishTextField(field: 'title' | 'description', value: string) {
    setPublishForm((current) => ({ ...current, [field]: value }))
  }

  async function syncPublishWorkspaceMeta(nextWorkspaceId: string, form: PublishForm) {
    let updatedProject: AiWorkspaceProject | null = null
    const nextTitle = form.title.trim()
    const nextDescription = form.description.trim()
    const currentTitle = (project?.title ?? '').trim()
    const currentDescription = (project?.description ?? '').trim()
    if (nextTitle && nextTitle !== currentTitle) {
      updatedProject = await updateAiWorkspaceTitle(nextWorkspaceId, nextTitle)
    }
    if (nextDescription !== currentDescription) {
      updatedProject = await updateAiWorkspaceDescription(nextWorkspaceId, nextDescription)
    }
    if (updatedProject) {
      setProject((current) => ({
        ...(current ?? updatedProject),
        ...updatedProject,
        cover_url: updatedProject.cover_url ?? current?.cover_url ?? null,
      }))
    }
  }

  async function submitPublish() {
    if (!workspaceId || publishLockRef.current) return
    const selectedCover = publishCoverRef.current
    if (!publishForm.title.trim()) {
      showNotice?.('请填写名称', 'error')
      return
    }
    if (!publishForm.description.trim()) {
      showNotice?.('请填写简介', 'error')
      return
    }
    if (isSkillAuthoringWorkspace && !publishForm.skillCategory) {
      showNotice?.('请选择 Skill 分类', 'error')
      return
    }
    if (!isSkillAuthoringWorkspace && !publishForm.galleryTag) {
      showNotice?.('请选择标签', 'error')
      return
    }
    if (!publishForm.visibility) {
      showNotice?.('请选择可见性', 'error')
      return
    }
    if (!isSkillAuthoringWorkspace && !selectedCover) {
      showNotice?.('请上传封面图片', 'error')
      return
    }
    const publishFiles = filesByPathRef.current.size ? Array.from(filesByPathRef.current.values()) : files
    const publishEntry = pickPublishEntry(publishFiles)
    const publishSignature = publishFormSignature(workspaceId, { ...publishForm, ...publishEntry }, selectedCover)
    if (lastPublishedSignatureRef.current === publishSignature) {
      showNotice?.('当前内容已经发布')
      return
    }
    publishLockRef.current = true
    setPublishing(true)
    try {
      await syncPublishWorkspaceMeta(workspaceId, publishForm)
      let coverPath: string | undefined
      if (selectedCover?.source === 'local') {
        if (!selectedCover.file) throw new Error('封面文件无效')
        const uploaded = await uploadAiWorkspaceFiles(workspaceId, {
          files: [selectedCover.file],
          target_path: defaultCoverUploadTargetPath,
          extract_zip: false,
        })
        const uploadedCoverPath = uploaded.files.find((file) => file.type === 'file')?.path
        if (!uploadedCoverPath) throw new Error('封面上传后没有返回文件路径')
        coverPath = uploadedCoverPath
        clearPublishCover()
        appendLocalLog(`封面已上传到 ${uploadedCoverPath}`)
        await refreshFiles(workspaceId, uploadedCoverPath, 'queued')
      } else if (selectedCover?.source === 'workspace') {
        coverPath = selectedCover.path
      }
      const result = isSkillAuthoringWorkspace
        ? await publishAiSkill(workspaceId, {
          title: publishForm.title,
          description: publishForm.description,
          category: publishForm.skillCategory || undefined,
          visibility: publishForm.visibility || undefined,
          cover_path: coverPath,
          allowRemix: publishForm.allowRemix,
        })
        : await publishAiWorkspace(workspaceId, {
          title: publishForm.title,
          description: publishForm.description,
          gallery_tag: publishForm.galleryTag || undefined,
          visibility: publishForm.visibility || undefined,
          source_dir: publishEntry.sourceDir,
          entry_path: publishEntry.entryPath,
          cover_path: coverPath,
          allowRemix: publishForm.allowRemix,
          allow_state_sharing: publishForm.allowStateSharing,
        })
      setPublishResult(result)
      lastPublishedSignatureRef.current = publishSignature
      clearPublishCover()
      setPublishOpen(false)
      showNotice?.(isSkillAuthoringWorkspace ? 'Skill 已发布' : '工具已发布')
      if (result.post_id !== undefined && result.post_id !== null) {
        const nextPostId = result.post_public_id ?? result.postPublicId ?? result.post_id
        window.location.href = `/works/${encodeURIComponent(String(nextPostId))}`
        return
      }
      void loadWorkspace(workspaceId)
    } catch (error) {
      notifyError(`发布失败：${friendlyError(error)}`, error)
    } finally {
      publishLockRef.current = false
      setPublishing(false)
    }
  }

  async function downloadSelectedFile() {
    if (!workspaceId || !selectedPath) return
    try {
      let download = getWorkspaceDownloadCacheEntry(workspaceId, selectedPath)
      if (!download) {
        download = await fetchAiWorkspaceDownload(workspaceId, selectedPath)
        rememberWorkspaceDownload(
          getWorkspaceDownloadCacheKey(workspaceId, selectedPath),
          workspaceDownloadCachePrefix(workspaceId, selectedPath),
          download,
        )
      }
      triggerBlobDownload(download.blob, download.filename)
    } catch (error) {
      notifyError(`下载失败：${friendlyError(error)}`, error)
    }
  }

  async function downloadArchive() {
    if (isSkillUsageWorkspace) return
    if (!workspaceId) return
    try {
      const download = await fetchAiWorkspaceArchive(workspaceId)
      triggerBlobDownload(download.blob, download.filename)
    } catch (error) {
      notifyError(`打包下载失败：${friendlyError(error)}`, error)
    }
  }

  async function copyPublishedUrl(url: string) {
    const href = url.startsWith('http://') || url.startsWith('https://')
      ? url
      : new URL(url, window.location.origin).href
    try {
      await navigator.clipboard.writeText(href)
      showNotice?.('链接已复制')
    } catch (error) {
      notifyError('复制链接失败，请重试', error)
    }
  }

  async function copyThreadMessage(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      showNotice?.('回答已复制')
    } catch (error) {
      notifyError(`复制失败：${friendlyError(error)}`, error)
    }
  }

  function openFullscreen() {
    if (document.fullscreenElement === workspaceRef.current) {
      void document.exitFullscreen?.()
      return
    }
    void workspaceRef.current?.requestFullscreen?.()
  }

  if (project && (isSkillAuthoringWorkspace || isSkillUsageWorkspace)) {
    return (
      <section className="ai-project-editor ai-retired-skill-page" aria-label="Skill 已下架">
        <div>
          <Sparkles size={28} aria-hidden="true" />
          <h1>该功能已下架</h1>
          <p>Skills 已停止提供编辑和发布，当前只支持 AI 应用。</p>
          <a href="/create">返回创作中心</a>
        </div>
      </section>
    )
  }

  const sendDisabled = creatingDraftWorkspace
    || (!running && (
      (!workspaceId && projectId !== 'new')
      || (Boolean(workspaceId) && !streamConnected)
      || (!input.trim() && composeImages.length === 0)
    ))
  const publishPostId = publishResult?.post_public_id ?? publishResult?.postPublicId ?? publishResult?.post_id
  const publishedRenderUrl = publishResult && 'render_url' in publishResult ? publishResult.render_url : ''
  const publishedHref = publishPostId
    ? `${window.location.origin}/works/${encodeURIComponent(String(publishPostId))}`
    : publishedRenderUrl
      ? new URL(publishedRenderUrl, window.location.origin).href
      : ''

  return (
    <section
      ref={shellRef}
      className={`ai-project-editor${conversationIntroVisible ? ' is-conversation-intro' : ''}${conversationIntroExiting ? ' is-conversation-intro-exiting' : ''}${mobileChrome.mobileViewport ? ' is-mobile-workspace' : ''}${mobileChrome.conversationOpen ? ' is-mobile-conversation-open' : ''}`}
      style={{
        '--ai-chat-width': `${chatWidth}px`,
        '--ai-file-tree-width': `${fileTreeWidth}px`,
      } as CSSProperties}
      aria-label="AI 工作区编辑器"
    >
      {mobileChrome.mobileViewport && !mobileChrome.conversationOpen ? (
        <header className="ai-editor-mobile-workspace-header">
          <a href="/create" aria-label="返回创作中心">
            <ArrowLeft size={18} aria-hidden="true" />
            <strong title={projectTitle}>{projectTitle}</strong>
          </a>
          <span>
            <button
              type="button"
              className={`ai-editor-mobile-balance${lycheeLoading ? ' is-loading' : ''}`}
              aria-label={`剩余灵感 ${lycheeBalanceText}`}
              onClick={openSubscriptionWindow}
            >
              <img src="/inspiration.svg" alt="" aria-hidden="true" />
              <b className="aha-inspiration-number">{lycheeBalanceText}</b>
            </button>
            {!showConversationStarterContent && !isSkillUsageWorkspace ? (
              <button
                type="button"
                className="ai-editor-mobile-publish"
                aria-label={isSkillAuthoringWorkspace ? '发布 Skill' : '发布'}
                onClick={() => void openPublishDialog()}
                disabled={publishing || running || !workspaceId}
              >
                {publishing ? <Loader2 className="ai-editor-spinner" size={15} aria-hidden="true" /> : <Upload size={15} aria-hidden="true" />}
                <span>发布</span>
              </button>
            ) : null}
          </span>
        </header>
      ) : null}
      <aside
        className="ai-editor-chat"
        aria-label="AI 对话"
        onDragOver={handleComposeDragOver}
        onDragLeave={handleComposeDragLeave}
        onDrop={handleComposeDrop}
      >
        <header className="ai-editor-chat-head">
          <a className="ai-editor-chat-desktop-return" href="/create" aria-label="返回创作中心">
            <ArrowLeft size={18} />
          </a>
          <button
            className="ai-editor-mobile-context-return"
            type="button"
            aria-label="返回应用预览"
            onClick={mobileChrome.closeConversation}
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <strong>{projectTitle}</strong>
          </div>
          <div className="ai-editor-mobile-context-actions">
            <button
              type="button"
              aria-label="刷新应用预览"
              disabled={mobilePreviewRefreshing || !workspaceId}
              onClick={() => void refreshMobilePreview()}
            >
              <RefreshCw className={mobilePreviewRefreshing ? 'ai-editor-spinner' : ''} size={16} />
            </button>
            <button
              type="button"
              className={lycheeLoading ? 'is-loading' : ''}
              aria-label={`剩余灵感 ${lycheeBalanceText}`}
              onClick={openSubscriptionWindow}
            >
              <img src="/inspiration.svg" alt="" aria-hidden="true" />
              <span className="aha-inspiration-number">{lycheeBalanceText}</span>
            </button>
          </div>
        </header>

        <div className="ai-editor-thread" aria-live="polite" ref={threadRef}>
          {threadItems.length || liveRunningStatus ? (
            <>
              {threadItems.map((item) => (
                <ThreadItemView
                  key={`${item.id}-${item.kind}`}
                  item={item}
                  workspaceId={workspaceId}
                  previewVersion={previewVersion}
                  onOpenFile={(path) => {
                    setActiveView('code')
                    void loadSelectedFile(workspaceId, path)
                  }}
                  onCopy={(text) => void copyThreadMessage(text)}
                />
              ))}
              {liveRunningStatus ? <RunningStatusMessage item={liveRunningStatus} /> : null}
            </>
          ) : (
            <article className="ai-editor-message is-system">
              <p>{isSkillUsageWorkspace ? '上传你的原始文件，或直接描述希望这个 Skill 完成什么。' : isSkillAuthoringWorkspace ? '编辑 SKILL.md，完成后发布 Skill。' : '描述你想做的工具，AI 会在工作区里生成文件。'}</p>
            </article>
          )}
        </div>

        <div className="ai-editor-compose-area">
          {retryableFailurePrompt ? (
            <div className="ai-editor-run-retry">
              <button type="button" disabled={running} onClick={() => void sendPrompt(retryableFailurePrompt)}>
                <RefreshCw size={15} aria-hidden="true" />
                <span>{running ? '正在重试' : '重试'}</span>
              </button>
            </div>
          ) : null}
          {mobileChrome.mobileViewport
            && !mobileChrome.conversationOpen
            && !showConversationStarterContent
            && mobileActivityEnabled
            && mobileActivityPhase !== 'idle' ? (
              <MobileWorkspaceActivityBubbles
                items={mobileActivityBubbles}
                fading={mobileActivityPhase === 'fading'}
              />
            ) : null}
          {showConversationStarterContent ? (
            <header className="ai-editor-conversation-intro-title">
              <strong>准备好了，随时开始</strong>
            </header>
          ) : null}
          {contextMenuOpen ? (
            <div className="ai-editor-context-menu" role="listbox" aria-label="选择工作区文件">
              {rankedContextFiles.length ? rankedContextFiles.map((file, index) => {
                const isDirectory = file.type === 'dir'
                const isActive = index === contextActiveIndex
                return (
                  <button
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    className={isActive ? 'is-active' : ''}
                    ref={(node) => {
                      contextOptionRefs.current[index] = node
                    }}
                    onMouseEnter={() => setContextActiveIndex(index)}
                    onClick={() => insertContextPath(file)}
                    key={file.path}
                  >
                    {isDirectory ? <FolderOpen size={15} /> : <FileText size={15} />}
                    <span>{file.path}{isDirectory ? '/' : ''}</span>
                  </button>
                )
              }) : <span className="ai-editor-context-empty">暂无可引用文件</span>}
            </div>
          ) : null}
          <form
            className={`ai-editor-compose${composeDragActive ? ' is-drag-active' : ''}${mobileVoiceListening ? ' is-mobile-voice-listening' : ''}`}
            onSubmit={(event) => {
              event.preventDefault()
              void sendPrompt()
            }}
          >
            {composeImages.length ? (
              <div className="ai-editor-compose-images" aria-label="待发送图片">
                {composeImages.map((image) => (
                  <figure className="ai-editor-compose-image" key={image.id}>
                    <img src={image.previewUrl} alt={image.file.name || '待发送图片'} />
                    <button
                      type="button"
                      aria-label={`删除 ${image.file.name || '图片'}`}
                      onClick={() => removeComposeImage(image.id)}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </figure>
                ))}
              </div>
            ) : null}
            <div className="ai-editor-compose-input">
              <span ref={mobileVoiceWaveRef} className="ai-editor-mobile-voice-wave" aria-live="polite" aria-label="正在听取语音">
                {Array.from({ length: 31 }, (_, index) => <i key={index} aria-hidden="true" />)}
              </span>
              <div className="ai-editor-compose-highlight" ref={composeHighlightRef} aria-hidden="true">
                {composeContextHighlightParts.map((part, index) => (
                  part.highlighted
                    ? <mark key={`${part.text}-${index}`}>{part.text}</mark>
                    : <span key={`${part.text}-${index}`}>{part.text}</span>
                ))}
                {'\u200b'}
              </div>
              <textarea
                ref={composeTextareaRef}
                aria-label="输入需求"
                value={input}
                onChange={(event) => {
                  const value = event.currentTarget.value
                  const caret = event.currentTarget.selectionStart
                  setInput(value)
                  setPromptOptimizeUndo(null)
                  setContextCaret(caret)
                  setContextMenuOpen(canOpenContextMenu && hasActiveContextTrigger(value, caret))
                }}
                onClick={(event) => {
                  const caret = event.currentTarget.selectionStart
                  setContextCaret(caret)
                  setContextMenuOpen(canOpenContextMenu && hasActiveContextTrigger(event.currentTarget.value, caret))
                }}
                onKeyUp={(event) => {
                  const caret = event.currentTarget.selectionStart
                  setContextCaret(caret)
                  setContextMenuOpen(canOpenContextMenu && hasActiveContextTrigger(event.currentTarget.value, caret))
                }}
                onScroll={(event) => {
                  const highlight = composeHighlightRef.current
                  if (!highlight) return
                  highlight.scrollTop = event.currentTarget.scrollTop
                  highlight.scrollLeft = event.currentTarget.scrollLeft
                }}
                onPaste={handleComposePaste}
                onPointerDown={handleMobileVoicePointerDown}
                onPointerMove={handleMobileVoicePointerMove}
                onPointerUp={handleMobileVoicePointerEnd}
                onPointerCancel={handleMobileVoicePointerEnd}
                onContextMenu={(event) => {
                  if (mobileChrome.mobileViewport) event.preventDefault()
                }}
                onKeyDown={(event) => {
                  if (handleContextMenuKeyDown(event)) return
                  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
                  event.preventDefault()
                  void sendPrompt()
                }}
                placeholder={mobileChrome.mobileViewport
                  ? '描述想法或按住说话'
                  : isSkillUsageWorkspace
                    ? '描述你希望这个 Skill 帮你完成什么...'
                    : isSkillAuthoringWorkspace
                      ? '描述你的 Skill 想法或工作方法...'
                      : '脑洞、创意、想法...'}
                rows={3}
              />
            </div>
          <footer>
            <span className="ai-editor-run-meta">
              <button
                type="button"
                className="ai-editor-context-trigger"
                aria-label="引用工作区文件"
                aria-haspopup="listbox"
                aria-expanded={contextMenuOpen}
                disabled={!canOpenContextMenu}
                onClick={openContextMenuFromButton}
                onKeyDown={(event) => {
                  if (handleContextMenuKeyDown(event)) return
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                    event.preventDefault()
                    openContextMenuFromButton()
                  }
                }}
              >
                @
              </button>
              <div className="ai-editor-image-tools" ref={imageToolsRef}>
                <button
                  type="button"
                  className="ai-editor-image-trigger"
                  aria-label={mobileChrome.mobileViewport ? '上传图片或文件' : '添加图片、文件或生成图片'}
                  aria-haspopup="menu"
                  aria-expanded={imageMenuOpen}
                  disabled={creatingDraftWorkspace || fileUploading || imageUploading || imageGenerating}
                  onClick={() => setImageMenuOpen((open) => !open)}
                >
                  {fileUploading || imageUploading || imageGenerating ? <Loader2 className="ai-editor-spinner" size={16} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
                </button>
                {imageMenuOpen ? (
                  <div className="ai-editor-image-menu" role="menu" aria-label={mobileChrome.mobileViewport ? '更多操作' : '图片素材'}>
                    {mobileChrome.mobileViewport ? (
                      <>
                        <button
                          type="button"
                          role="menuitemcheckbox"
                          aria-checked={mobileActivityEnabled}
                          onClick={() => {
                            setImageMenuOpen(false)
                            setMobileActivityEnabled((enabled) => !enabled)
                          }}
                        >
                          {mobileActivityEnabled ? <Eye size={15} aria-hidden="true" /> : <EyeOff size={15} aria-hidden="true" />}
                          <span>实时动态</span>
                          {mobileActivityEnabled ? <Check className="ai-editor-mobile-activity-check" size={14} aria-hidden="true" /> : null}
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setImageMenuOpen(false)
                            mobileChrome.openConversation()
                          }}
                        >
                          <MessageCircle size={15} aria-hidden="true" />
                          <span>聊天记录</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          disabled={mobilePreviewRefreshing || !workspaceId}
                          onClick={() => {
                            setImageMenuOpen(false)
                            void refreshMobilePreview()
                          }}
                        >
                          <RefreshCw className={mobilePreviewRefreshing ? 'ai-editor-spinner' : ''} size={15} aria-hidden="true" />
                          <span>刷新预览</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          disabled={!workspaceId || !input.trim() || running || promptOptimizing}
                          onClick={() => {
                            setImageMenuOpen(false)
                            void optimizePrompt()
                          }}
                        >
                          {promptOptimizing ? <Loader2 className="ai-editor-spinner" size={15} aria-hidden="true" /> : <Sparkles size={15} aria-hidden="true" />}
                          <span>{promptOptimizing ? '优化中' : '优化输入'}</span>
                        </button>
                        {promptOptimizeUndo !== null ? (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setImageMenuOpen(false)
                              undoPromptOptimize()
                            }}
                          >
                            <ArrowLeft size={15} aria-hidden="true" />
                            <span>撤销优化</span>
                          </button>
                        ) : null}
                      </>
                    ) : null}
                    <label role="menuitem">
                      <ImagePlus size={15} aria-hidden="true" />
                      <span>上传图片</span>
                      <input
                        ref={imageInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(event) => handleWorkspaceImageSelection(event.currentTarget.files)}
                      />
                    </label>
                    <button type="button" role="menuitem" disabled={!workspaceId} onClick={openWorkspaceFilePicker}>
                      <FileText size={15} aria-hidden="true" />
                      <span>上传文件，ZIP</span>
                    </button>
                    <input
                      ref={workspaceFileInputRef}
                      type="file"
                      multiple
                      onChange={(event) => void uploadWorkspaceFiles(event.currentTarget.files)}
                    />
                    {!mobileChrome.mobileViewport ? (
                      <button type="button" role="menuitem" disabled={!workspaceId} onClick={openImageGenerateDialog}>
                        <Sparkles size={15} aria-hidden="true" />
                        <span>AI生成图片</span>
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
              {reasoningOptions.length ? (
                <div className="ai-editor-model-tier" ref={reasoningMenuRef}>
                  <button
                    type="button"
                    className="ai-editor-model-tier-button"
                    aria-haspopup="listbox"
                    aria-expanded={reasoningMenuOpen}
                    aria-label="选择思考强度"
                    onClick={() => setReasoningMenuOpen((open) => !open)}
                  >
                    <span>{selectedReasoningOption?.label ?? '平衡'}</span>
                    <ChevronDown size={14} aria-hidden="true" />
                  </button>
                  {reasoningMenuOpen ? (
                    <div className="ai-editor-reasoning-menu" role="listbox" aria-label="思考强度">
                      <strong>思考强度</strong>
                      {reasoningOptions.map((option) => {
                        const active = option.effort === selectedReasoningEffort
                        return (
                          <button
                            type="button"
                            className={active ? 'is-active' : ''}
                            role="option"
                            aria-selected={active}
                            data-hint={option.description || undefined}
                            key={option.effort}
                            onClick={() => {
                              reasoningManuallySelectedRef.current = true
                              writeWorkspaceReasoningEffort(workspaceId, option.effort)
                              setSelectedReasoningEffort(option.effort)
                              setReasoningMenuOpen(false)
                            }}
                          >
                            <span>{option.label}</span>
                            {active ? <Check size={15} aria-hidden="true" /> : null}
                          </button>
                        )
                      })}
                    </div>
                  ) : null}
                </div>
              ) : reasoningOptionsError ? (
                <span className="ai-editor-model-error" title={reasoningOptionsError}>思考强度读取失败</span>
              ) : null}
              <button
                type="button"
                className="ai-editor-prompt-optimize"
                disabled={!workspaceId || !input.trim() || running || promptOptimizing}
                onClick={() => void optimizePrompt()}
              >
                {promptOptimizing ? <Loader2 className="ai-editor-spinner" size={15} aria-hidden="true" /> : <Sparkles size={15} aria-hidden="true" />}
                <span>{promptOptimizing ? '优化中' : '优化输入'}</span>
              </button>
              {promptOptimizeUndo !== null ? (
                <button type="button" className="ai-editor-prompt-undo" onClick={undoPromptOptimize}>撤销</button>
              ) : null}
            </span>
            <span className="ai-editor-compose-actions">
              <button
                type={running ? 'button' : 'submit'}
                className={`ai-editor-send ${running ? 'is-stopping' : ''}`}
                aria-label={running ? '停止' : creatingDraftWorkspace ? '正在创建工作区' : '发送'}
                disabled={sendDisabled}
                onClick={running ? () => void stopRun() : undefined}
              >
                {running
                  ? <span className="ai-editor-stop-square" aria-hidden="true" />
                  : creatingDraftWorkspace
                    ? <Loader2 className="ai-editor-spinner" size={18} aria-hidden="true" />
                    : <ArrowUp size={19} />}
              </button>
            </span>
          </footer>
          </form>
          {showConversationStarterContent ? (
            <WorkspaceStarterCards
              options={conversationStarterOptions}
              selectedId={selectedStarterId}
              disabled={conversationIntroExiting}
              hidden={conversationStarterTemplatesHidden}
              onSelect={selectConversationStarter}
            />
          ) : null}
        </div>
      </aside>

      <div
        className="ai-editor-resizer"
        role="separator"
        aria-label="调整对话区宽度"
        aria-orientation="vertical"
        onPointerDown={beginResize}
      />

      <main ref={workspaceRef} className={`ai-editor-workspace${workspaceFullscreen ? ' is-fullscreen' : ''}`}>
        <header className="ai-editor-toolbar">
          <div className="ai-editor-toolbar-left">
            {showConversationStarterContent ? (
              <div className="ai-editor-intro-workspace-identity">
                <a href="/create" aria-label="返回创作中心">
                  <ArrowLeft size={18} />
                </a>
                <strong title={projectTitle}>{projectTitle}</strong>
              </div>
            ) : null}
            <button
              type="button"
              className={!showConversationStarterContent && activeView === 'preview' ? 'is-active' : ''}
              aria-label="预览"
              onClick={() => openWorkspaceView('preview')}
            >
              <Eye size={18} />
              <span className="ai-editor-toolbar-tooltip">预览</span>
            </button>
            <button
              type="button"
              className={!showConversationStarterContent && activeView === 'code' ? 'is-active' : ''}
              aria-label="文件"
              onClick={() => openWorkspaceView('code')}
            >
              <Code2 size={18} />
              <span className="ai-editor-toolbar-tooltip">文件</span>
            </button>
            <button
              type="button"
              className={!showConversationStarterContent && activeView === 'logs' ? 'is-active' : ''}
              aria-label="日志"
              onClick={() => openWorkspaceView('logs')}
            >
              <Terminal size={18} />
              <span className="ai-editor-toolbar-tooltip">日志</span>
            </button>
            {canShowWorkspaceTutorial ? (
              <button
                type="button"
                className={!showConversationStarterContent && isSkillUsageWorkspace && activeView === 'tutorial' ? 'is-active' : ''}
                aria-label={isAiAppWorkspace ? 'AI 应用工作台教程' : 'Skills 教程'}
                onClick={openWorkspaceTutorial}
              >
                <BookOpen size={18} />
                <span className="ai-editor-toolbar-tooltip">教程</span>
              </button>
            ) : null}
            <span className="ai-editor-toolbar-divider" />
            <button type="button" aria-label="刷新" onClick={() => void refreshProject()} disabled={loadingProject || !workspaceId}>
              <RefreshCw size={17} />
              <span className="ai-editor-toolbar-tooltip">刷新</span>
            </button>
            <button
              type="button"
              className={`ai-editor-lychee-balance ${lycheeLoading ? 'is-loading' : ''}`}
              aria-label={`剩余灵感 ${lycheeBalanceText}`}
              onClick={openSubscriptionWindow}
            >
              <img src="/inspiration.svg" alt="" aria-hidden="true" />
              <span className="aha-inspiration-number">{lycheeBalanceText}</span>
              <span className="ai-editor-toolbar-tooltip">会员与灵感</span>
            </button>
          </div>

          <div className="ai-editor-toolbar-right">
            <button
              type="button"
              aria-label="全屏"
              onClick={openFullscreen}
            >
              <Maximize2 size={18} />
              <span className="ai-editor-toolbar-tooltip">全屏</span>
            </button>
            {!isSkillUsageWorkspace ? (
              <button
                type="button"
                aria-label="下载工作区"
                onClick={() => void downloadArchive()}
                disabled={!workspaceId}
              >
                <FileArchive size={18} />
                <span className="ai-editor-toolbar-tooltip">下载工作区</span>
              </button>
            ) : null}
            {!isSkillUsageWorkspace ? (
              <button type="button" className="ai-editor-publish" aria-label={isSkillAuthoringWorkspace ? '发布 Skill' : '发布'} onClick={() => void openPublishDialog()} disabled={publishing || running || !workspaceId}>
                {publishing ? <Loader2 className="ai-editor-spinner" size={17} /> : <Upload size={17} />}
                <span className="ai-editor-toolbar-tooltip">{isSkillAuthoringWorkspace ? '发布 Skill' : '发布'}</span>
              </button>
            ) : null}
          </div>
        </header>

        {workspaceFullscreen ? <DraggableFullscreenExit onExit={openFullscreen} /> : null}

        <section className="ai-editor-canvas" aria-label="项目工作区">
          {!authReady ? (
            <section className="ai-editor-loading" role="status">
              <Loader2 className="ai-editor-spinner" size={24} />
              <span>正在确认登录状态</span>
            </section>
          ) : loadingProject ? (
            <section className="ai-editor-loading" role="status">
              <Loader2 className="ai-editor-spinner" size={24} />
              <span>正在读取工作区</span>
            </section>
          ) : activeView === 'preview' ? (
            previewEntryUrl ? (
              <iframe
                ref={previewFrameRef}
                className="ai-editor-preview-frame"
                title="工作区预览"
                src={previewEntryUrl}
                key={`${workspaceId}-${previewEntryUrl}-${previewReloadNonce}`}
                allow="fullscreen; autoplay; clipboard-read; clipboard-write; gamepad; accelerometer; gyroscope; magnetometer; xr-spatial-tracking"
                allowFullScreen
                sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals allow-pointer-lock allow-orientation-lock allow-presentation"
                onLoad={handlePreviewFrameLoad}
              />
            ) : (
              <section className="ai-editor-empty-preview">
                <Code2 size={28} />
                <strong>{previewError || '暂无可预览页面'}</strong>
              </section>
            )
          ) : null}

          {!loadingProject && activeView === 'preview' && (previewSyncRefreshing || previewSyncError) ? (
            <div className={`ai-editor-preview-sync ${previewSyncError ? 'is-error' : ''}`} role="status" aria-live="polite">
              {previewSyncRefreshing ? <Loader2 className="ai-editor-spinner" size={14} /> : null}
              <span>{previewSyncError || '正在更新预览'}</span>
            </div>
          ) : null}

          {!loadingProject && activeView === 'code' ? (
            <section className="ai-editor-code-view" aria-label="文件视图">
              <aside>
                <div className="ai-editor-file-tools">
                  <strong>文件</strong>
                </div>
                <div className="ai-editor-file-list" role="tree" aria-label="工作区文件">
                  {fileTreeRows.length ? fileTreeRows.map((row) => {
                    const { file } = row
                    const isDirectory = file.type === 'dir'
                    const isSelected = selectedFile?.path === file.path
                    const canToggle = isDirectory && row.hasChildren
                    const canFileAction = !isProtectedWorkspacePath(file.path) && canManageFiles
                    return (
                      <div
                        className={[
                          'ai-editor-file-tree-row',
                          fileDraggingPath === file.path ? 'is-dragging' : '',
                        ].filter(Boolean).join(' ')}
                        key={file.path}
                        onContextMenu={(event) => {
                          if (!canFileAction) return
                          event.preventDefault()
                          event.stopPropagation()
                          openFileContextMenu(file.path, event.clientX, event.clientY)
                        }}
                        onDragOver={(event) => {
                          if (!isDirectory || !fileDraggingPath || !canManageFiles) return
                          event.preventDefault()
                          event.dataTransfer.dropEffect = 'move'
                        }}
                        onDrop={(event) => {
                          if (!isDirectory) return
                          handleFileDropOnDirectory(event, file.path)
                        }}
                      >
                        <button
                          type="button"
                          className={[
                            'ai-editor-file-tree-main',
                            isSelected ? 'is-active' : '',
                            isDirectory ? 'is-directory' : 'is-file',
                            row.collapsed ? 'is-collapsed' : '',
                          ].filter(Boolean).join(' ')}
                          style={{ '--file-depth': row.depth } as CSSProperties}
                          draggable={canFileAction}
                          onDragStart={(event) => {
                            if (!canFileAction) return
                            setFileDraggingPath(file.path)
                            event.dataTransfer.effectAllowed = 'move'
                            event.dataTransfer.setData('text/plain', file.path)
                          }}
                          onDragEnd={() => setFileDraggingPath('')}
                          onClick={() => {
                            if (fileContextMenu) setFileContextMenu(null)
                            if (isDirectory) {
                              if (canToggle) toggleFileDir(file.path)
                              return
                            }
                            void loadSelectedFile(workspaceId, file.path)
                          }}
                          role="treeitem"
                          aria-level={row.depth + 1}
                          aria-expanded={canToggle ? !row.collapsed : undefined}
                          aria-selected={!isDirectory && isSelected ? true : undefined}
                        >
                          <span className="ai-editor-file-chevron" aria-hidden="true">
                            {canToggle ? <ChevronDown size={13} /> : null}
                          </span>
                          {isDirectory ? <FolderOpen size={15} /> : <FileText size={15} />}
                          <span className="ai-editor-file-name">{row.label}</span>
                        </button>
                      </div>
                    )
                  }) : (
                    <span className="ai-editor-file-empty">还没有文件</span>
                  )}
                </div>
              </aside>
              <div
                className="ai-editor-file-resizer"
                role="separator"
                aria-label="调整文件列表宽度"
                aria-orientation="vertical"
                onPointerDown={beginFileTreeResize}
              />
              <div className="ai-editor-file-panel">
                <header>
                  <span>{selectedPath || '未选择文件'}</span>
                  <em>{selectedFile?.type === 'file' ? formatFileSize(selectedFile.size) : ''}</em>
                  <span className="ai-editor-file-panel-actions">
                    {selectedFileSaveError ? <em className="ai-editor-file-save-error">{selectedFileSaveError}</em> : null}
                    {selectedFileCanEdit ? (
                      <button
                        type="button"
                        aria-label="保存文件"
                        title="保存文件"
                        disabled={!selectedFileDirty || selectedFileSaving || running}
                        onClick={() => void saveSelectedFile()}
                      >
                        {selectedFileSaving ? <Loader2 className="ai-editor-spinner" size={16} /> : <Check size={16} />}
                        <span>保存</span>
                      </button>
                    ) : null}
                    {selectedPath ? (
                      <button type="button" aria-label="下载文件" title="下载文件" onClick={() => void downloadSelectedFile()}>
                        <Download size={16} />
                      </button>
                    ) : null}
                  </span>
                </header>
                {selectedContent === null ? (
                  selectedImagePreviewUrl ? (
                    <section className="ai-editor-image-preview">
                      <img src={selectedImagePreviewUrl} alt={selectedPath ? `${selectedPath} 预览` : '图片预览'} />
                    </section>
                  ) : selectedImageLoading ? (
                    <section className="ai-editor-code-binary ai-editor-file-loading" role="status">
                      <Loader2 className="ai-editor-spinner" size={24} />
                      <strong>正在打开图片预览</strong>
                    </section>
                  ) : selectedFileLoading ? (
                    <section className="ai-editor-code-binary ai-editor-file-loading" role="status">
                      <Loader2 className="ai-editor-spinner" size={24} />
                      <strong>正在打开文件</strong>
                    </section>
                  ) : (
                    <section className="ai-editor-code-binary">
                      <FileArchive size={24} />
                      <strong>{fileReadError || '这个文件不能直接预览'}</strong>
                      {selectedPath ? <button type="button" onClick={() => void downloadSelectedFile()}>下载文件</button> : null}
                    </section>
                  )
                ) : (
                  selectedFileIsMarkdown ? (
                    <section className="ai-editor-markdown-split" aria-label="Markdown 文件编辑与预览">
                      <textarea
                        value={selectedContent ?? ''}
                        readOnly={!selectedFileCanEdit || selectedFileSaving}
                        spellCheck={false}
                        aria-label="Markdown 文件内容"
                        placeholder="编辑 Markdown 内容"
                        onChange={(event) => {
                          setSelectedContent(event.currentTarget.value)
                          if (selectedFileSaveError) setSelectedFileSaveError('')
                        }}
                      />
                      <div className="ai-editor-markdown-preview" aria-label="Markdown 文件预览">
                        <MarkdownMessage
                          text={selectedContent ?? ''}
                          onOpenFile={(path) => {
                            setActiveView('code')
                            if (workspaceId) void loadSelectedFile(workspaceId, path)
                          }}
                        />
                      </div>
                    </section>
                  ) : (
                    <textarea
                      value={selectedContent ?? ''}
                      readOnly={!selectedFileCanEdit || selectedFileSaving}
                      spellCheck={false}
                      aria-label="文件内容"
                      placeholder="选择文件后会显示内容"
                      onChange={(event) => {
                        setSelectedContent(event.currentTarget.value)
                        if (selectedFileSaveError) setSelectedFileSaveError('')
                      }}
                    />
                  )
                )}
              </div>
              {fileContextMenu ? (
                <div
                  className={`ai-editor-file-context-menu is-${fileContextMenu.mode}`}
                  style={{ left: fileContextMenu.x, top: fileContextMenu.y } as CSSProperties}
                  role={fileContextMenu.mode === 'actions' ? 'menu' : 'dialog'}
                  aria-label={fileContextMenu.mode === 'actions' ? '文件操作' : fileContextMenu.mode === 'rename' ? '重命名文件' : '删除文件'}
                  onContextMenu={(event) => event.preventDefault()}
                  onDoubleClick={(event) => event.stopPropagation()}
                >
                  {fileContextMenu.mode === 'actions' ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={Boolean(fileMovingPath)}
                        onClick={() => setFileContextMenu((current) => current ? {
                          ...current,
                          mode: 'rename',
                          y: Math.min(current.y, window.innerHeight - 168),
                        } : current)}
                      >
                        重命名
                      </button>
                      <button
                        type="button"
                        className="is-danger"
                        role="menuitem"
                        disabled={Boolean(fileDeletingPath)}
                        onClick={() => setFileContextMenu((current) => current ? {
                          ...current,
                          mode: 'delete',
                          y: Math.min(current.y, window.innerHeight - 148),
                        } : current)}
                      >
                        删除
                      </button>
                    </>
                  ) : fileContextMenu.mode === 'rename' ? (
                    <>
                      <strong>重命名</strong>
                      <input
                        value={fileContextMenu.renameValue}
                        maxLength={255}
                        autoFocus
                        aria-label="新名称"
                        onFocus={(event) => event.currentTarget.select()}
                        onChange={(event) => {
                          const renameValue = event.currentTarget.value
                          setFileContextMenu((current) => current ? { ...current, renameValue } : current)
                        }}
                        onKeyDown={(event) => {
                          event.stopPropagation()
                          if (event.key === 'Enter') void submitFileRename()
                          if (event.key === 'Escape') setFileContextMenu(null)
                        }}
                      />
                      <footer>
                        <button type="button" onClick={() => setFileContextMenu(null)}>取消</button>
                        <button type="button" className="is-primary" disabled={Boolean(fileMovingPath) || !fileContextMenu.renameValue.trim()} onClick={() => void submitFileRename()}>
                          {fileMovingPath ? '处理中' : '确定'}
                        </button>
                      </footer>
                    </>
                  ) : (
                    <>
                      <strong>确认删除？</strong>
                      <p>{fileContextTarget?.type === 'dir' ? '目录及其中的文件都会被删除。' : '删除后无法恢复。'}</p>
                      <footer>
                        <button type="button" onClick={() => setFileContextMenu(null)}>取消</button>
                        <button type="button" className="is-danger" disabled={Boolean(fileDeletingPath)} onClick={() => void deleteWorkspaceFile(fileContextMenu.path)}>
                          {fileDeletingPath ? '删除中' : '删除'}
                        </button>
                      </footer>
                    </>
                  )}
                </div>
              ) : null}
            </section>
          ) : null}

          {!loadingProject && activeView === 'logs' ? (
            <LogView
              items={logs}
              showDebug={showDebugLogs}
              hiddenDebugCount={hiddenDebugLogCount}
              onToggleDebug={setShowDebugLogs}
            />
          ) : null}

          {!loadingProject && activeView === 'tutorial' && isSkillUsageWorkspace ? (
            <section className="ai-skill-tutorial-page ai-skill-readme-tutorial-page" aria-label="Skill 使用说明">
              <article className="ai-skill-tutorial-content ai-skill-readme-tutorial-content">
                <header className="ai-skill-readme-tutorial-header">
                  <span>{skillUsageReadmePath}</span>
                  <h1>{skillUsageTutorialTitle}</h1>
                </header>
                {skillUsageReadmeLoading ? (
                  <div className="ai-skill-readme-tutorial-status" role="status">
                    <Loader2 className="ai-editor-spinner" size={22} />
                    <span>正在读取使用说明</span>
                  </div>
                ) : skillUsageReadmeMd ? (
                  <MarkdownMessage text={skillUsageReadmeMd} />
                ) : (
                  <div className="ai-skill-readme-tutorial-status">
                    <strong>暂无使用说明</strong>
                    {skillUsageReadmeError ? <span>{skillUsageReadmeError}</span> : null}
                  </div>
                )}
              </article>
            </section>
          ) : null}
        </section>
      </main>

      {workspaceTutorialSource && workspaceTutorialHtml ? (
        <div className="ai-publish-overlay ai-workspace-tutorial-overlay" role="presentation" onMouseDown={closeWorkspaceTutorial}>
          <section
            className="ai-publish-dialog ai-workspace-tutorial-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={isAiAppWorkspace ? 'AI 应用工作台教程' : 'Skills 工作台教程'}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button type="button" aria-label="关闭教程" onClick={closeWorkspaceTutorial}>
              <X size={18} />
            </button>
            <section className="ai-skill-tutorial-page">
              <article
                className="ai-skill-tutorial-content"
                dangerouslySetInnerHTML={{ __html: workspaceTutorialHtml }}
              />
            </section>
          </section>
        </div>
      ) : null}

      {imageGenerateOpen ? (
        <div className="ai-publish-overlay" role="presentation" onMouseDown={() => !imageGenerating && setImageGenerateOpen(false)}>
          <section
            className="ai-publish-dialog ai-image-generate-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-image-generate-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button type="button" aria-label="关闭" onClick={() => setImageGenerateOpen(false)} disabled={imageGenerating}>
              <X size={18} />
            </button>
            <h2 id="ai-image-generate-title">AI生成图片</h2>
            <label>
              <span>提示词</span>
              <textarea
                value={imageGenerateForm.prompt}
                maxLength={4000}
                rows={5}
                onChange={(event) => updateImageGenerateField('prompt', event.currentTarget.value)}
              />
            </label>
            <label>
              <span>风格</span>
              <input
                value={imageGenerateForm.style}
                maxLength={2000}
                onChange={(event) => updateImageGenerateField('style', event.currentTarget.value)}
              />
            </label>
            <div className="ai-publish-paths">
              <label>
                <span>目录</span>
                <input
                  value={imageGenerateForm.targetPath}
                  maxLength={500}
                  placeholder={defaultImageGenerateTargetPath}
                  onChange={(event) => updateImageGenerateField('targetPath', event.currentTarget.value)}
                />
              </label>
              <label>
                <span>文件名</span>
                <input
                  value={imageGenerateForm.filename}
                  maxLength={200}
                  placeholder="可选"
                  onChange={(event) => updateImageGenerateField('filename', event.currentTarget.value)}
                />
              </label>
            </div>
            <footer>
              <button type="button" onClick={() => setImageGenerateOpen(false)} disabled={imageGenerating}>取消</button>
              <button type="button" onClick={() => void submitImageGenerate()} disabled={imageGenerating || !imageGenerateForm.prompt.trim()}>
                {imageGenerating ? '生成中' : '生成'}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {publishOpen ? (
        <div className="ai-publish-overlay" role="presentation" onMouseDown={closePublishDialog}>
          <section
            className="ai-publish-dialog surface-workspace-create"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-publish-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button type="button" aria-label="关闭" onClick={closePublishDialog} disabled={publishing}>
              <X size={18} />
            </button>
            <h2 id="ai-publish-title">{isSkillAuthoringWorkspace ? '发布 Skill' : '发布'}</h2>
            <label>
              <span>名称</span>
              <input value={publishForm.title} maxLength={120} onChange={(event) => updatePublishTextField('title', event.currentTarget.value)} />
            </label>
            <label>
              <span>简介</span>
              <textarea value={publishForm.description} maxLength={1000} rows={3} onChange={(event) => updatePublishTextField('description', event.currentTarget.value)} />
            </label>
            {isSkillAuthoringWorkspace ? (
              <fieldset className="ai-publish-tags">
                <legend>分类</legend>
                <div>
                  {skillCategoryOptions.map((option) => {
                    const active = publishForm.skillCategory === option.value
                    return (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={active ? 'is-active' : ''}
                        onClick={() => setPublishForm((current) => ({ ...current, skillCategory: option.value }))}
                        key={option.value}
                      >
                        <span>{option.label}</span>
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            ) : (
              <AiToolCategorySelector
                value={publishForm.galleryTag}
                disabled={publishing}
                onChange={(galleryTag) => setPublishForm((current) => ({ ...current, galleryTag }))}
              />
            )}
            <fieldset className="ai-publish-visibility-fieldset">
              <legend>权限</legend>
              <div className="ai-publish-visibility" role="radiogroup" aria-label="权限">
                {visibilityOptions.map((option) => {
                  const Icon = option.icon
                  const active = publishForm.visibility === option.value
                  return (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={active ? 'is-active' : ''}
                      onClick={() => setPublishForm((current) => ({ ...current, visibility: option.value }))}
                      key={option.value}
                    >
                      <Icon size={16} />
                      <span>{option.label}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>
            <label className="ai-publish-remix-setting">
              <span>
                <strong>允许他人创建自己的版本</strong>
                <small>开启后，其他用户可以基于本次发布的源码创建自己的版本。</small>
              </span>
              <input
                type="checkbox"
                checked={publishForm.allowRemix}
                disabled={publishing}
                onChange={(event) => {
                  const allowRemix = event.currentTarget.checked
                  setPublishForm((current) => ({ ...current, allowRemix }))
                }}
              />
              <i aria-hidden="true" />
            </label>
            {!isSkillAuthoringWorkspace ? (
              <label className="ai-publish-remix-setting">
                <span>
                  <strong>允许分享应用状态</strong>
                  <small>开启后，用户可以由应用内的分享按钮生成固定版本链接。</small>
                </span>
                <input
                  type="checkbox"
                  checked={publishForm.allowStateSharing}
                  disabled={publishing}
                  onChange={(event) => {
                    const allowStateSharing = event.currentTarget.checked
                    setPublishForm((current) => ({ ...current, allowStateSharing }))
                  }}
                />
                <i aria-hidden="true" />
              </label>
            ) : null}
            <div className="ai-publish-cover-wrap">
              <label
                className={`ai-publish-cover-upload${coverDragActive ? ' is-drag-active' : ''}`}
                onDragOver={handlePublishCoverDragOver}
                onDragLeave={handlePublishCoverDragLeave}
                onDrop={handlePublishCoverDrop}
              >
                <span>封面图片</span>
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  disabled={publishing}
                  onChange={(event) => handlePublishCoverSelect(event.currentTarget.files)}
                />
                <div className={`ai-publish-cover-box${publishCover ? ' has-cover' : ''}`}>
                  {publishCover ? (
                    <img src={publishCover.previewUrl} alt="封面预览" />
                  ) : (
                    <span className="ai-publish-cover-icon">
                      <ImagePlus size={24} />
                    </span>
                  )}
                  <strong>
                    {publishCover?.source === 'local' && publishCover.file
                      ? publishCover.file.name
                      : publishCover?.source === 'workspace' && publishCover.path
                        ? fileNameFromPath(publishCover.path)
                        : publishCover
                          ? '已使用当前封面'
                          : '拖入图片或选择文件'}
                  </strong>
                  <small>
                    {publishCover?.source === 'local' && publishCover.file
                      ? `${formatFileSize(publishCover.file.size)}，发布时上传到 ${defaultCoverUploadTargetPath}`
                      : publishCover?.source === 'workspace' && publishCover.path
                        ? `已从 ${publishCover.path} 自动读取`
                      : publishCover
                        ? '发布时沿用当前作品封面'
                        : `发布时上传到 ${defaultCoverUploadTargetPath}`}
                  </small>
                </div>
              </label>
              {publishCover ? (
                <button type="button" className="ai-publish-cover-clear" aria-label="移除封面" onClick={clearPublishCover} disabled={publishing}>
                  <X size={17} strokeWidth={3} aria-hidden="true" />
                </button>
              ) : null}
            </div>
            {publishResult ? (
              <section className="ai-publish-result">
                <span>已发布 {publishResult.file_count} 个文件，{formatFileSize(publishResult.total_bytes)}</span>
                <div>
                  <a href={publishedHref} target="_blank" rel="noreferrer">
                    <ExternalLink size={16} />
                    <span>打开</span>
                  </a>
                  <button type="button" onClick={() => void copyPublishedUrl(publishedHref)}>
                    <Copy size={16} />
                    <span>复制链接</span>
                  </button>
                </div>
              </section>
            ) : null}
            <footer>
              <button type="button" onClick={closePublishDialog} disabled={publishing}>取消</button>
              <button type="button" onClick={() => void submitPublish()} disabled={publishing}>
                {publishing ? '发布中' : isSkillAuthoringWorkspace ? '发布 Skill' : '发布'}
              </button>
            </footer>
          </section>
        </div>
      ) : null}
    </section>
  )
}

export default AiProjectEditorPage
