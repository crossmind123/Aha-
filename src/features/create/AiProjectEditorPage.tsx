import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent as ReactDragEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  FileText,
  FolderOpen,
  Globe,
  GlobeLock,
  ImagePlus,
  Loader2,
  Lock,
  Maximize2,
  Plus,
  RefreshCw,
  Sparkles,
  Terminal,
  Upload,
  X,
} from 'lucide-react'
import {
  fetchMe,
  type UserMe,
} from '../../lib/api'
import {
  aiWorkspacePreviewPath,
  createAiWorkspacePreviewToken,
  createAiWorkspace,
  fetchAiWorkspace,
  fetchAiWorkspaceArchive,
  fetchAiWorkspaceDownload,
  fetchAiWorkspaceFile,
  fetchAiWorkspaceFiles,
  fetchAiWorkspaceModelOptions,
  generateAiWorkspaceImage,
  publishAiWorkspace,
  sendAiWorkspaceMessage,
  stopAiWorkspace,
  streamAiWorkspace,
  uploadAiWorkspaceFiles,
  updateAiWorkspaceDescription,
  updateAiWorkspaceTitle,
  type AiToolGalleryTag,
  type AiToolVisibility,
  type AiWorkspaceModelOption,
  type AiWorkspaceModelTier,
  type AiWorkspaceEvent,
  type AiWorkspaceFile,
  type AiWorkspaceProject,
  type PublishAiWorkspaceResponse,
} from '../../lib/aiWorkspaceApi'

type EditorView = 'preview' | 'code' | 'logs'
type MessageRole = 'user' | 'assistant' | 'system'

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

type MessageThreadItem = {
  kind: 'message'
  id: string
  role: MessageRole
  body: string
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

type ProcessThreadItem = MessageThreadItem | CommandThreadItem | FileThreadItem

type SummaryThreadItem = {
  kind: 'summary'
  id: string
  title: string
  children: ProcessThreadItem[]
  commandCount: number
  fileCount: number
}

type ThreadItem = ProcessThreadItem | SummaryThreadItem

type LogMessageItem = {
  kind: 'message'
  id: string
  title: string
  body: string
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
  galleryTag: AiToolGalleryTag
  visibility: AiToolVisibility
  sourceDir: string
  entryPath: string
}

type ImageGenerateForm = {
  prompt: string
  style: string
  targetPath: string
  filename: string
}

type PublishCoverDraft = {
  file: File
  previewUrl: string
}

type WorkspaceDownloadCacheEntry = {
  blob: Blob
  filename: string
  previewUrl?: string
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

type PreviewRefreshMode = 'immediate' | 'queued'

const terminalEventTypes = new Set(['run_complete', 'run_failed', 'stopped', 'error'])
const visibleMessageTypes = new Set(['system', 'user', 'codex', 'run_start', 'run_complete', 'run_failed', 'image_start', 'image_complete', 'error', 'stopped'])
const textFilePattern = /\.(html?|css|m?js|json|txt|csv|svg|md|xml|yml|yaml)$/i
const imageFilePattern = /\.(png|jpe?g|webp|gif|avif|svg)$/i
const staticToolMode = 'static-tool'
const staticToolConstraints = '只生成静态前端文件，不要创建后端服务。'
const defaultImageUploadTargetPath = 'assets/uploads'
const defaultImageGenerateTargetPath = 'assets/generated'
const defaultCoverUploadTargetPath = 'assets/covers'

const modelTierHints: Record<string, string> = {
  FAST: '适合简单任务',
  MEDIUM: '日常任务推荐',
  HIGH: '适合中等任务的智能',
  ULTRA: '最智能，最昂贵',
}

const visibilityOptions: Array<{ value: AiToolVisibility; label: string; icon: typeof Lock }> = [
  { value: 'PRIVATE', label: '私有', icon: Lock },
  { value: 'UNLISTED', label: '不进广场', icon: GlobeLock },
  { value: 'PUBLIC', label: '公开', icon: Globe },
]

const publishTagOptions: Array<{ value: AiToolGalleryTag; label: string }> = [
  { value: 'AI_TOOL', label: 'AI工具' },
  { value: 'PROFILE', label: '个人主页' },
  { value: 'WEB_GAME', label: '网页游戏' },
  { value: 'ARTWORK', label: '艺术作品' },
  { value: 'EXPERIMENT', label: '实验项目' },
]

function projectEditorHref(workspaceId: string) {
  return `/create/projects/${encodeURIComponent(workspaceId)}/editor`
}

function publishFormSignature(workspaceId: string, form: PublishForm, coverFile?: File | null) {
  return JSON.stringify({
    workspaceId,
    title: form.title.trim(),
    description: form.description.trim(),
    galleryTag: form.galleryTag,
    visibility: form.visibility,
    sourceDir: form.sourceDir.trim(),
    entryPath: form.entryPath.trim(),
    coverFile: coverFile ? `${coverFile.name}:${coverFile.size}:${coverFile.lastModified}` : '',
  })
}

function titleFromProjectId(projectId: string) {
  if (projectId === 'new') return '未命名工作区'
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

function statusLabel(status: string | null | undefined) {
  const normalized = (status ?? '').trim().toUpperCase()
  if (normalized === 'IDLE') return '待开始'
  if (normalized === 'RUNNING') return '运行中'
  if (normalized === 'COMPLETED') return '已完成'
  if (normalized === 'FAILED') return '失败'
  if (normalized === 'STOPPED') return '已停止'
  return status || '未知'
}

function isRunningStatus(status: string | null | undefined) {
  return (status ?? '').trim().toUpperCase() === 'RUNNING'
}

function terminalStatus(type: string) {
  if (type === 'run_complete') return 'COMPLETED'
  if (type === 'stopped') return 'STOPPED'
  if (type === 'run_failed' || type === 'error') return 'FAILED'
  return null
}

function formatFileSize(size: number | null | undefined) {
  const value = size ?? 0
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / 1024 / 1024).toFixed(1)} MB`
}

function isImageFile(file: File) {
  return file.type.startsWith('image/') || imageFilePattern.test(file.name)
}

function isLikelyImagePath(path: string) {
  return imageFilePattern.test(cleanProjectPath(path))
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
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `web-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function dateTimeLabel(value: string | null | undefined) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function cleanProjectPath(value: string | null | undefined) {
  return (value ?? '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .split('/')
    .filter((part) => part && part !== '.' && part !== '..')
    .join('/')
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

function parentPathFromPath(path: string) {
  const parts = cleanProjectPath(path).split('/').filter(Boolean)
  if (parts.length <= 1) return ''
  return parts.slice(0, -1).join('/')
}

function hiddenDirectoryCollapseSet(files: AiWorkspaceFile[]) {
  const collapsed = new Set<string>()
  files.forEach((file) => {
    const cleanPath = cleanProjectPath(file.path)
    if (!cleanPath) return
    const parts = cleanPath.split('/')
    parts.forEach((part, index) => {
      if (!isHiddenPathPart(part)) return
      collapsed.add(parts.slice(0, index + 1).join('/'))
    })
  })
  return collapsed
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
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
    id: payloadId || event.id,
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

function displayWorkspacePath(path: string) {
  return cleanProjectPath(path.replace(/^\/workspace\/?/, '')) || path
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

function formatDuration(startedAt: string | null, endedAt: string | null) {
  const started = startedAt ? new Date(startedAt).getTime() : Number.NaN
  const ended = endedAt ? new Date(endedAt).getTime() : Number.NaN
  if (!Number.isFinite(started) || !Number.isFinite(ended) || ended <= started) return '已处理'
  const seconds = Math.max(1, Math.round((ended - started) / 1000))
  const minutes = Math.floor(seconds / 60)
  const restSeconds = seconds % 60
  if (minutes <= 0) return `已处理 ${restSeconds} 秒`
  return `已处理 ${minutes}m ${restSeconds}s`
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
  if (event.type === 'codex') return displayCreditText(preserveText(event.text || event.label || event.type, 6000))
  return eventBody(event)
}

function eventRole(event: AiWorkspaceEvent): MessageRole {
  if (event.type === 'user') return 'user'
  if (event.type === 'codex') return 'assistant'
  return 'system'
}

function messageItemFromEvent(event: AiWorkspaceEvent, events: AiWorkspaceEvent[], index: number): MessageThreadItem | null {
  if (!visibleMessageTypes.has(event.type)) return null
  const body = displayBodyForEvent(event, events, index)
  if (!body) return null
  return { kind: 'message', id: event.id, role: eventRole(event), body }
}

function collapsedProcessItem(item: ProcessThreadItem): ProcessThreadItem {
  if (item.kind === 'commands') return { ...item, collapsed: true }
  if (item.kind === 'files') return { ...item, collapsed: true }
  return item
}

function threadItemsFromEvents(events: AiWorkspaceEvent[]) {
  type RunBuilder = {
    id: string
    startedAt: string | null
    terminal: { event: AiWorkspaceEvent; index: number } | null
    items: ProcessThreadItem[]
    pendingCommands: CommandDisplay[]
    commandIds: Set<string>
    filePaths: Set<string>
    lineEstimates: Map<string, number>
  }

  const result: ThreadItem[] = []
  let currentRun: RunBuilder | null = null
  let previousFiles: Map<string, AiWorkspaceFile> | null = null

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
      result.push(...run.items)
      return
    }

    const terminalEvent = run.terminal.event
    const terminalIndex = run.terminal.index
    const finalIndex = terminalEvent.type === 'run_complete'
      ? [...run.items].map((item, index) => ({ item, index })).reverse().find(({ item }) => item.kind === 'message' && item.role === 'assistant')?.index ?? -1
      : -1
    const finalMessage = finalIndex >= 0 ? run.items[finalIndex] : null
    const processItems = run.items
      .filter((_, index) => index !== finalIndex)
      .map(collapsedProcessItem)
    const summaryTitle = formatDuration(run.startedAt, terminalEvent.at)

    if (processItems.length) {
      result.push({
        kind: 'summary',
        id: `summary-${run.id}-${terminalEvent.id}`,
        title: summaryTitle,
        children: processItems,
        commandCount: run.commandIds.size,
        fileCount: run.filePaths.size,
      })
    }

    if (finalMessage) result.push(finalMessage)
    if (terminalEvent.type !== 'run_complete') {
      const terminalMessage = messageItemFromEvent(terminalEvent, events, terminalIndex)
      if (terminalMessage) result.push(terminalMessage)
    }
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
    if (existingIndex >= 0) {
      const current = run.pendingCommands[existingIndex]
      run.pendingCommands[existingIndex] = {
        ...current,
        ...nextCommand,
        output: nextCommand.output || current.output,
      }
    } else {
      run.pendingCommands.push(nextCommand)
    }
    run.commandIds.add(nextCommand.id)
    const estimate = lineEstimateFromCommand(nextCommand.command)
    if (estimate) run.lineEstimates.set(estimate.path, estimate.lineCount)
  }

  const appendOutput = (run: RunBuilder, event: AiWorkspaceEvent) => {
    if (!event.text || !run.pendingCommands.length) return
    const lastIndex = run.pendingCommands.length - 1
    const current = run.pendingCommands[lastIndex]
    run.pendingCommands[lastIndex] = {
      ...current,
      output: displayCreditText([current.output, event.text].filter(Boolean).join('\n')),
    }
  }

  const appendFileSnapshot = (run: RunBuilder | null, event: AiWorkspaceEvent) => {
    const nextFiles = fileMapFromSnapshot(event.payload)
    if (!nextFiles) return
    const lineEstimates = run?.lineEstimates ?? new Map<string, number>()
    const changedFiles = changedFilesFromSnapshot(previousFiles, nextFiles, lineEstimates)
    previousFiles = nextFiles
    lineEstimates.clear()
    if (!changedFiles.length) return
    const item: FileThreadItem = {
      kind: 'files',
      id: `files-${event.id}`,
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
    if (event.type === 'stdout' || event.type === 'stderr') {
      appendOutput(run, event)
      return
    }
    flushCommands(run)
    if (event.type === 'file_snapshot') {
      appendFileSnapshot(run, event)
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
      const message = messageItemFromEvent(event, events, index)
      if (message) result.push(message)
      return
    }

    if (event.type === 'run_start') {
      flushRun()
      currentRun = {
        id: event.id,
        startedAt: event.at,
        terminal: null,
        items: [],
        pendingCommands: [],
        commandIds: new Set(),
        filePaths: new Set(),
        lineEstimates: new Map(),
      }
      const message = messageItemFromEvent(event, events, index)
      if (message) currentRun.items.push(message)
      return
    }

    if (currentRun) {
      handleRunEvent(currentRun, event, index)
      return
    }

    if (event.type === 'file_snapshot') {
      appendFileSnapshot(null, event)
      return
    }

    const message = messageItemFromEvent(event, events, index)
    if (message) result.push(message)
  })

  flushRun()
  return result.slice(-80)
}

function logLabelFromEvent(event: AiWorkspaceEvent, events: AiWorkspaceEvent[], index: number) {
  const time = dateTimeLabel(event.at) || new Date().toLocaleTimeString('zh-CN', { hour12: false })
  const label = displayCreditText(event.type === 'run_failed' ? '任务失败' : event.label || event.type)
  const content = displayCreditText(event.type === 'run_failed' ? failureReasonFromEvents(events, index) : event.text || '')
  return { title: `[${time}] ${label}`, body: content && content !== label ? content : '' }
}

function logMessageFromEvent(event: AiWorkspaceEvent, events: AiWorkspaceEvent[], index: number): LogMessageItem {
  const { title, body } = logLabelFromEvent(event, events, index)
  return { kind: 'message', id: event.id, title, body }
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
    if (event.type === 'debug' && !options.showDebug) return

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
      if (changedFiles.length) result.push({ kind: 'files', id: `log-files-${event.id}`, files: changedFiles })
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

function renderInlineMarkdown(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const tokenPattern = /(`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|\[[^\]]+\]\([^)]+\)|\*[^*\s][^*]*\*)/g
  let cursor = 0
  let index = 0
  for (const match of text.matchAll(tokenPattern)) {
    const token = match[0]
    const start = match.index ?? 0
    if (start > cursor) nodes.push(text.slice(cursor, start))
    const key = `${keyPrefix}-inline-${index}`
    if (token.startsWith('`')) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>)
    } else if (token.startsWith('**') || token.startsWith('__')) {
      nodes.push(<strong key={key}>{renderInlineMarkdown(token.slice(2, -2), key)}</strong>)
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      const href = linkMatch ? safeMarkdownHref(linkMatch[2]) : ''
      nodes.push(href
        ? <a key={key} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel={href.startsWith('http') ? 'noreferrer' : undefined}>{renderInlineMarkdown(linkMatch?.[1] ?? '', key)}</a>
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

function MarkdownMessage({ text }: { text: string }) {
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
    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/)
    if (heading) {
      const HeadingTag = `h${heading[1].length + 2}` as 'h3' | 'h4' | 'h5'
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
      && !/^(#{1,3})\s+/.test(lines[index].trim())
      && !/^[-*]\s+/.test(lines[index].trim())
      && !/^\d+[.)]\s+/.test(lines[index].trim())
      && !lines[index].trim().startsWith('>')
    ) {
      paragraphLines.push(lines[index].trim())
      index += 1
    }
    blocks.push(<p key={key}>{renderInlineMarkdown(paragraphLines.join(' '), key)}</p>)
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

function ThreadMessage({ item, compact: dense = false }: { item: MessageThreadItem; compact?: boolean }) {
  return (
    <article className={`ai-editor-message is-${item.role} ${dense ? 'is-compact' : ''}`}>
      {item.role === 'assistant' ? <MarkdownMessage text={item.body} /> : <p>{item.body}</p>}
    </article>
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

function CommandProcessBlock({ item, compact: dense = false }: { item: CommandThreadItem; compact?: boolean }) {
  return (
    <ProcessDetails className={`ai-editor-process-block is-command ${dense ? 'is-compact' : ''}`} collapsed={item.collapsed}>
      <summary>
        <Terminal size={15} />
        <span>{commandGroupTitle(item)}</span>
        <span className="ai-editor-process-chevron" aria-hidden="true">›</span>
      </summary>
      <div className="ai-editor-process-detail">
        {item.commands.map((command) => (
          <details className={`ai-editor-command-row is-${command.status}`} key={command.id}>
            <summary>
              <span>{commandVerbLabel(command)}</span>
              <code>{shortCommandLabel(command.command)}</code>
              <em>{commandStatusLabel(command)}</em>
              <span className="ai-editor-process-chevron" aria-hidden="true">›</span>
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
        <span className="ai-editor-process-chevron" aria-hidden="true">›</span>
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

function LogMessageRow({ item }: { item: LogMessageItem }) {
  const compactBody = item.body && !item.body.includes('\n') && item.body.length <= 140
  if (!item.body || compactBody) {
    return (
      <div className="ai-editor-log-line">
        <span>{item.title}</span>
        {item.body ? <em>{item.body}</em> : null}
      </div>
    )
  }

  return (
    <details className="ai-editor-log-entry is-message">
      <summary>
        <span>{item.title}</span>
        <span className="ai-editor-process-chevron" aria-hidden="true">›</span>
      </summary>
      <pre>{item.body}</pre>
    </details>
  )
}

function LogCommandRow({ item }: { item: LogCommandItem }) {
  const command = item.command
  return (
    <details className={`ai-editor-log-entry is-command is-${command.status}`}>
      <summary>
        <span>{commandVerbLabel(command)}</span>
        <code>{shortCommandLabel(command.command)}</code>
        <em>{commandStatusLabel(command)}</em>
        <span className="ai-editor-process-chevron" aria-hidden="true">›</span>
      </summary>
      {command.output ? <pre>{compact(command.output, 1800)}</pre> : <p>没有输出</p>}
    </details>
  )
}

function LogFilesRow({ item }: { item: LogFilesItem }) {
  return (
    <details className="ai-editor-log-entry is-files">
      <summary>
        <span>代码改动</span>
        <code>{item.files.length} 个文件</code>
        <span className="ai-editor-process-chevron" aria-hidden="true">›</span>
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
  const debugToggle = hiddenDebugCount ? (
    <label className="ai-editor-log-toggle">
      <input type="checkbox" checked={showDebug} onChange={(event) => onToggleDebug(event.currentTarget.checked)} />
      <span>调试日志</span>
      {!showDebug ? <em>{hiddenDebugCount}</em> : null}
    </label>
  ) : null
  if (!items.length) {
    return (
      <section className="ai-editor-log-view is-empty">
        {debugToggle}
        <span>暂无运行日志</span>
      </section>
    )
  }
  return (
    <section className="ai-editor-log-view" aria-label="运行日志">
      {debugToggle}
      {items.map((item) => {
        if (item.kind === 'command') return <LogCommandRow item={item} key={`command-${item.id}`} />
        if (item.kind === 'files') return <LogFilesRow item={item} key={`files-${item.id}`} />
        return <LogMessageRow item={item} key={`message-${item.id}`} />
      })}
    </section>
  )
}

function ProcessThreadItemView({ item, compact = false }: { item: ProcessThreadItem; compact?: boolean }) {
  if (item.kind === 'message') return <ThreadMessage item={item} compact={compact} />
  if (item.kind === 'commands') return <CommandProcessBlock item={item} compact={compact} />
  return <FileProcessBlock item={item} compact={compact} />
}

function SummaryThreadItemView({ item }: { item: SummaryThreadItem }) {
  const meta = [
    item.commandCount ? `${item.commandCount} 条命令` : '',
    item.fileCount ? `${item.fileCount} 个文件` : '',
  ].filter(Boolean).join(' · ')
  return (
    <details className="ai-editor-run-summary">
      <summary>
        <span>{item.title}</span>
        {meta ? <em>{meta}</em> : null}
        <span className="ai-editor-process-chevron" aria-hidden="true">›</span>
      </summary>
      <div className="ai-editor-run-summary-detail">
        {item.children.map((child) => (
          <ProcessThreadItemView
            key={`${child.id}-${child.kind === 'message' ? 'message' : child.collapsed ? 'closed' : 'open'}`}
            item={child}
            compact
          />
        ))}
      </div>
    </details>
  )
}

function ThreadItemView({ item }: { item: ThreadItem }) {
  if (item.kind === 'summary') return <SummaryThreadItemView item={item} />
  return <ProcessThreadItemView item={item} />
}

function friendlyError(error: unknown) {
  const raw = error instanceof Error ? error.message : String(error)
  if (raw.includes('AI_WORKSPACE_DISABLED')) return 'AI 工作区暂未开放，后端开关打开后才能使用。'
  if (raw.includes('AI_WORKSPACE_RUNNING')) return '当前工作区已经有任务在运行。'
  if (raw.includes('AI_WORKSPACE_RUNNING_LIMIT')) return '当前账号已经有工作区任务在运行。'
  if (raw.includes('AI_WORKSPACE_BINARY_FILE')) return '这个文件不是文本文件，可以下载后查看。'
  if (raw.includes('AI_WORKSPACE_FILE_TOO_LARGE')) return '这个文件太大，不能直接预览。'
  if (raw.includes('AI_WORKSPACE_PREVIEW_TOKEN_INVALID')) return '预览链接已过期，请刷新预览。'
  if (raw.includes('STATIC_TOOL_POLICY_VIOLATION')) return raw.replace(/^.*STATIC_TOOL_POLICY_VIOLATION:\s*/, '')
  if (raw.includes('UNAUTHORIZED')) return '登录状态已失效，请重新登录。'
  return raw.replace(/^.* 返回 \d+:\s*/, '')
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

function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === 'AbortError'
}

function dedupeEvents(events: AiWorkspaceEvent[]) {
  const map = new Map<string, AiWorkspaceEvent>()
  events.forEach((event) => map.set(event.id, event))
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
  showNotice?: (text: string, kind?: 'status' | 'error') => void
}) {
  const [workspaceId, setWorkspaceId] = useState(projectId === 'new' ? '' : projectId)
  const [project, setProject] = useState<AiWorkspaceProject | null>(null)
  const [activeView, setActiveView] = useState<EditorView>('preview')
  const [chatWidth, setChatWidth] = useState(() => clampChatWidth(400))
  const [input, setInput] = useState('')
  const [events, setEvents] = useState<AiWorkspaceEvent[]>([])
  const [files, setFiles] = useState<AiWorkspaceFile[]>([])
  const [showHiddenFiles, setShowHiddenFiles] = useState(false)
  const [collapsedFileDirs, setCollapsedFileDirs] = useState<Set<string>>(() => new Set())
  const [selectedPath, setSelectedPath] = useState('')
  const [selectedContent, setSelectedContent] = useState<string | null>('')
  const [selectedImagePreviewUrl, setSelectedImagePreviewUrl] = useState('')
  const [selectedImageLoading, setSelectedImageLoading] = useState(false)
  const [fileReadError, setFileReadError] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [previewError, setPreviewError] = useState('')
  const [previewRefreshKey, setPreviewRefreshKey] = useState(0)
  const [loadingProject, setLoadingProject] = useState(false)
  const [running, setRunning] = useState(false)
  const [lycheeBalance, setLycheeBalance] = useState<number | null>(null)
  const [lycheeLoading, setLycheeLoading] = useState(false)
  const [modelOptions, setModelOptions] = useState<AiWorkspaceModelOption[]>([])
  const [selectedModelTier, setSelectedModelTier] = useState<AiWorkspaceModelTier | ''>('')
  const [modelMenuOpen, setModelMenuOpen] = useState(false)
  const [modelOptionsError, setModelOptionsError] = useState('')
  const [showDebugLogs, setShowDebugLogs] = useState(false)
  const [imageMenuOpen, setImageMenuOpen] = useState(false)
  const [fileUploading, setFileUploading] = useState(false)
  const [imageUploading, setImageUploading] = useState(false)
  const [imageGenerateOpen, setImageGenerateOpen] = useState(false)
  const [imageGenerating, setImageGenerating] = useState(false)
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
    galleryTag: 'AI_TOOL',
    visibility: 'PUBLIC',
    sourceDir: '',
    entryPath: 'index.html',
  })
  const [publishCover, setPublishCover] = useState<PublishCoverDraft | null>(null)
  const [coverDragActive, setCoverDragActive] = useState(false)
  const [publishResult, setPublishResult] = useState<PublishAiWorkspaceResponse | null>(null)
  const shellRef = useRef<HTMLElement | null>(null)
  const threadRef = useRef<HTMLDivElement | null>(null)
  const workspaceRef = useRef<HTMLElement | null>(null)
  const createdNewRef = useRef(false)
  const publishLockRef = useRef(false)
  const lastPublishedSignatureRef = useRef('')
  const streamAbortRef = useRef<AbortController | null>(null)
  const workspaceFileInputRef = useRef<HTMLInputElement | null>(null)
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const imageToolsRef = useRef<HTMLDivElement | null>(null)
  const coverInputRef = useRef<HTMLInputElement | null>(null)
  const publishCoverRef = useRef<PublishCoverDraft | null>(null)
  const selectedImagePreviewUrlRef = useRef('')
  const workspaceDownloadCacheRef = useRef(new Map<string, WorkspaceDownloadCacheEntry>())
  const previewRefreshTimerRef = useRef<number | null>(null)
  const previewReloadTimerRef = useRef<number | null>(null)
  const fileSnapshotTimerRef = useRef<number | null>(null)
  const pendingFileSnapshotRef = useRef<{ workspaceId: string } | null>(null)
  const refreshPreviewRef = useRef<(nextWorkspaceId: string) => void>(() => undefined)
  const modelTierRef = useRef<HTMLDivElement | null>(null)
  const filesSignatureRef = useRef('')
  const filesByPathRef = useRef(new Map<string, AiWorkspaceFile>())
  const selectedPathRef = useRef('')
  const selectedFileLoadIdRef = useRef(0)
  const seenEventIdsRef = useRef(new Set<string>())
  const lycheeRequestIdRef = useRef(0)
  const hiddenFilesRefreshReadyRef = useRef(false)
  const resizeDragRef = useRef<{
    pointerId: number
    element: HTMLDivElement
    previousCursor: string
    previousUserSelect: string
    cleanup?: () => void
  } | null>(null)

  const projectTitle = project?.title || titleFromProjectId(projectId)
  const currentStatus = project ? statusLabel(project.status) : workspaceId ? '读取中' : '新项目'
  const sortedFiles = useMemo(() => sortFiles(files), [files])
  const fileTreeRows = useMemo(() => buildFileTreeRows(files, collapsedFileDirs), [collapsedFileDirs, files])
  const selectedFile = sortedFiles.find((file) => file.path === selectedPath) ?? null
  const threadItems = useMemo(() => threadItemsFromEvents(events), [events])
  const logs = useMemo(() => logItemsFromEvents(events, { showDebug: showDebugLogs }), [events, showDebugLogs])
  const hiddenDebugLogCount = useMemo(() => events.filter((event) => event.type === 'debug').length, [events])
  const lycheeBalanceText = formatLycheeCount(lycheeBalance)
  const selectedModelOption = useMemo(() => (
    modelOptions.find((option) => option.tier === selectedModelTier) ?? modelOptions[0] ?? null
  ), [modelOptions, selectedModelTier])

  useEffect(() => {
    setCollapsedFileDirs(showHiddenFiles ? hiddenDirectoryCollapseSet(files) : new Set())
  }, [files, showHiddenFiles])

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

  useEffect(() => {
    if (!authReady || !canUseWorkspace) return
    document.title = `${projectTitle} - AI 工作区 - Aha！灵光一现`
  }, [authReady, canUseWorkspace, projectTitle])

  useEffect(() => {
    if (!authReady || !canUseWorkspace) return
    void refreshLycheeBalance()
  }, [authReady, canUseWorkspace, refreshLycheeBalance])

  useEffect(() => {
    if (!authReady || !canUseWorkspace) return undefined
    let alive = true
    setModelOptionsError('')
    fetchAiWorkspaceModelOptions()
      .then((payload) => {
        if (!alive) return
        setModelOptions(payload.options)
        setSelectedModelTier((current) => {
          if (current && payload.options.some((option) => option.tier === current)) return current
          return payload.default_tier || payload.options.find((option) => option.default)?.tier || ''
        })
      })
      .catch((error) => {
        if (!alive) return
        setModelOptions([])
        setSelectedModelTier('')
        setModelOptionsError(friendlyError(error))
      })
    return () => {
      alive = false
    }
  }, [authReady, canUseWorkspace])

  useEffect(() => {
    if (!modelMenuOpen) return undefined
    function handlePointerDown(event: globalThis.PointerEvent) {
      if (!modelTierRef.current?.contains(event.target as Node)) setModelMenuOpen(false)
    }
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setModelMenuOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [modelMenuOpen])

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
    if (running || !modelOptions.length) setModelMenuOpen(false)
  }, [modelOptions.length, running])

  useEffect(() => {
    if (running) setImageMenuOpen(false)
  }, [running])

  useEffect(() => {
    publishCoverRef.current = publishCover
  }, [publishCover])

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight })
  }, [threadItems.length])

  useEffect(() => {
    selectedPathRef.current = selectedPath
  }, [selectedPath])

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

  function appendLocalUserMessage(text: string) {
    const event: AiWorkspaceEvent = {
      id: `local-user-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      workspace_id: workspaceId,
      at: new Date().toISOString(),
      type: 'user',
      label: '你',
      text,
      raw_type: null,
      payload: null,
    }
    setEvents((current) => dedupeEvents([...current, event]).slice(-400))
  }

  function notifyError(text: string) {
    const cleanText = compact(text, 180)
    if (!cleanText) return
    showNotice?.(cleanText, 'error')
    appendLocalLog(cleanText)
  }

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

  function clearFileSnapshotTimer() {
    if (fileSnapshotTimerRef.current === null) return
    window.clearTimeout(fileSnapshotTimerRef.current)
    fileSnapshotTimerRef.current = null
    pendingFileSnapshotRef.current = null
  }

  function clearPreviewState(message = '') {
    clearPreviewRefreshTimer()
    clearPreviewReloadTimer()
    setPreviewUrl('')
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

  const queuePreviewRefresh = useCallback((nextWorkspaceId: string) => {
    if (!nextWorkspaceId) return
    clearPreviewReloadTimer()
    previewReloadTimerRef.current = window.setTimeout(() => {
      previewReloadTimerRef.current = null
      refreshPreviewRef.current(nextWorkspaceId)
    }, 250)
  }, [])

  const schedulePreviewRefresh = useCallback((nextWorkspaceId: string, expiresInSeconds: number) => {
    clearPreviewRefreshTimer()
    if (!Number.isFinite(expiresInSeconds) || expiresInSeconds <= 45) return
    previewRefreshTimerRef.current = window.setTimeout(() => {
      refreshPreviewRef.current(nextWorkspaceId)
    }, Math.max(15_000, (expiresInSeconds - 30) * 1000))
  }, [])

  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort()
      if (publishCoverRef.current) URL.revokeObjectURL(publishCoverRef.current.previewUrl)
      clearWorkspaceDownloadCache()
      clearPreviewRefreshTimer()
      clearPreviewReloadTimer()
      clearFileSnapshotTimer()
      stopResizeDrag()
    }
  }, [])

  const loadSelectedFile = useCallback(async (nextWorkspaceId: string, path: string) => {
    const loadId = selectedFileLoadIdRef.current + 1
    selectedFileLoadIdRef.current = loadId
    const cleanPath = cleanProjectPath(path)
    if (!nextWorkspaceId || !cleanPath) {
      setSelectedContent('')
      setFileReadError('')
      setSelectedImageLoading(false)
      clearSelectedImagePreview()
      return
    }
    setSelectedPath(cleanPath)
    setFileReadError('')
    setSelectedImageLoading(false)
    clearSelectedImagePreview()
    if (isLikelyImagePath(cleanPath)) {
      setSelectedContent(null)
      const cached = getWorkspaceDownloadCacheEntry(nextWorkspaceId, cleanPath)
      if (cached) {
        const previewUrl = ensureWorkspaceDownloadPreviewUrl(cached)
        selectedImagePreviewUrlRef.current = previewUrl
        setSelectedImagePreviewUrl(previewUrl)
        return
      }
      setSelectedImageLoading(true)
      try {
        const download = await fetchAiWorkspaceDownload(nextWorkspaceId, cleanPath)
        const previewUrl = URL.createObjectURL(download.blob)
        if (selectedFileLoadIdRef.current !== loadId) {
          URL.revokeObjectURL(previewUrl)
          return
        }
        rememberWorkspaceDownload(
          getWorkspaceDownloadCacheKey(nextWorkspaceId, cleanPath),
          workspaceDownloadCachePrefix(nextWorkspaceId, cleanPath),
          { ...download, previewUrl },
        )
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
      return
    }
    try {
      const content = await fetchAiWorkspaceFile(nextWorkspaceId, cleanPath)
      if (selectedFileLoadIdRef.current !== loadId) return
      setSelectedContent(content)
    } catch (error) {
      if (selectedFileLoadIdRef.current !== loadId) return
      setSelectedContent(null)
      setFileReadError(friendlyError(error))
    }
  }, [])

  const refreshPreview = useCallback(async (nextWorkspaceId: string) => {
    if (!nextWorkspaceId) return
    clearPreviewRefreshTimer()
    try {
      const preview = await createAiWorkspacePreviewToken(nextWorkspaceId)
      setPreviewUrl(new URL(preview.preview_url, window.location.origin).href)
      setPreviewError('')
      setPreviewRefreshKey((value) => value + 1)
      schedulePreviewRefresh(nextWorkspaceId, preview.expires_in_seconds)
    } catch (error) {
      const message = friendlyError(error)
      setPreviewUrl('')
      setPreviewError(message)
      appendLocalLog(`预览暂不可用：${message}`)
    }
  }, [schedulePreviewRefresh])

  useEffect(() => {
    refreshPreviewRef.current = (nextWorkspaceId: string) => {
      void refreshPreview(nextWorkspaceId)
    }
  }, [refreshPreview])

  const refreshFiles = useCallback(async (
    nextWorkspaceId: string,
    preferredPath?: string,
    previewMode: PreviewRefreshMode = 'immediate',
  ) => {
    if (!nextWorkspaceId) return
    try {
      const nextFiles = await fetchAiWorkspaceFiles(nextWorkspaceId, { hidden: showHiddenFiles })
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
      if (hasPreviewEntry(sorted)) {
        if (previewMode === 'queued') {
          if (filesChanged) queuePreviewRefresh(nextWorkspaceId)
        }
        else void refreshPreview(nextWorkspaceId)
      }
      else clearPreviewState('')
    } catch (error) {
      notifyError(`文件树读取失败：${friendlyError(error)}`)
    }
  }, [loadSelectedFile, queuePreviewRefresh, refreshPreview, showHiddenFiles])

  useEffect(() => {
    if (!hiddenFilesRefreshReadyRef.current) {
      hiddenFilesRefreshReadyRef.current = true
      return
    }
    if (!workspaceId || loadingProject) return
    void refreshFiles(workspaceId, selectedPathRef.current, 'queued')
  }, [showHiddenFiles, loadingProject, refreshFiles, workspaceId])

  const queueFilesRefresh = useCallback((nextWorkspaceId: string) => {
    if (!nextWorkspaceId) return
    if (fileSnapshotTimerRef.current !== null) {
      window.clearTimeout(fileSnapshotTimerRef.current)
      fileSnapshotTimerRef.current = null
    }
    pendingFileSnapshotRef.current = { workspaceId: nextWorkspaceId }
    fileSnapshotTimerRef.current = window.setTimeout(() => {
      const pending = pendingFileSnapshotRef.current
      fileSnapshotTimerRef.current = null
      pendingFileSnapshotRef.current = null
      if (!pending) return
      void refreshFiles(pending.workspaceId, undefined, 'queued')
    }, 250)
  }, [refreshFiles])

  const applyWorkspaceDetail = useCallback((detail: { project: AiWorkspaceProject; events: AiWorkspaceEvent[]; files: AiWorkspaceFile[]; running: boolean }, options: { refreshPreview: boolean }) => {
    const sorted = sortFiles(detail.files)
    setProject(detail.project)
    setRunning(detail.running || isRunningStatus(detail.project.status))
    const nextEvents = dedupeEvents(detail.events).slice(-400)
    nextEvents.forEach((event) => seenEventIdsRef.current.add(event.id))
    setEvents((current) => dedupeEvents([...current, ...nextEvents]).slice(-400))
    filesSignatureRef.current = fileTreeSignature(sorted)
    filesByPathRef.current = fileMapByPath(sorted)
    setFiles(sorted)
    const currentSelectedPath = selectedPathRef.current
    const nextPath = currentSelectedPath && sorted.some((file) => file.type === 'file' && file.path === currentSelectedPath)
      ? currentSelectedPath
      : defaultFilePath(sorted)
    setSelectedPath(nextPath)
    if (nextPath) void loadSelectedFile(detail.project.workspace_id, nextPath)
    if (options.refreshPreview) {
      if (hasPreviewEntry(sorted)) void refreshPreview(detail.project.workspace_id)
      else clearPreviewState('')
    }
  }, [loadSelectedFile, refreshPreview])

  const loadWorkspace = useCallback(async (nextWorkspaceId: string) => {
    if (!nextWorkspaceId) return
    setLoadingProject(true)
    setWorkspaceId(nextWorkspaceId)
    setFileReadError('')
    try {
      const detail = await fetchAiWorkspace(nextWorkspaceId)
      applyWorkspaceDetail(detail, { refreshPreview: true })
    } catch (error) {
      notifyError(`工作区读取失败：${friendlyError(error)}`)
    } finally {
      setLoadingProject(false)
    }
  }, [applyWorkspaceDetail])

  useEffect(() => {
    if (!authReady) return
    if (!canUseWorkspace) {
      requireAuth('登录后才能使用 AI 工作区')
      return
    }
    setActiveView('preview')
    clearPreviewRefreshTimer()
    clearPreviewReloadTimer()
    clearFileSnapshotTimer()
    setPreviewUrl('')
    setPreviewError('')
    setEvents([])
    seenEventIdsRef.current = new Set()
    filesSignatureRef.current = ''
    filesByPathRef.current = new Map()
    clearWorkspaceDownloadCache()
    setFiles([])
    setSelectedPath('')
    setSelectedContent('')
    setSelectedImageLoading(false)
    clearSelectedImagePreview()
    setProject(null)
    setRunning(false)
    streamAbortRef.current?.abort()

    if (projectId === 'new') {
      if (createdNewRef.current) return
      createdNewRef.current = true
      setLoadingProject(true)
      createAiWorkspace({ title: '未命名工作区' })
        .then((workspace) => {
          window.history.replaceState({}, '', projectEditorHref(workspace.workspace_id))
          void loadWorkspace(workspace.workspace_id)
        })
        .catch((error) => notifyError(friendlyError(error)))
        .finally(() => setLoadingProject(false))
      return
    }
    void loadWorkspace(projectId)
  }, [authReady, canUseWorkspace, loadWorkspace, projectId, requireAuth])

  const applyWorkspaceEvent = useCallback((event: AiWorkspaceEvent) => {
    if (seenEventIdsRef.current.has(event.id)) return
    seenEventIdsRef.current.add(event.id)
    setEvents((current) => {
      const nextEvents = event.type === 'user' && event.text
        ? current.filter((item) => !(item.id.startsWith('local-user-') && item.text === event.text))
        : current
      return dedupeEvents([...nextEvents, event]).slice(-400)
    })
    if (event.type === 'run_start') {
      setRunning(true)
      setProject((current) => current ? { ...current, status: 'RUNNING' } : current)
    }
    if (event.type === 'billing') {
      const nextBalance = lycheeCountFromBillingPayload(event.payload)
      if (nextBalance !== null) setLycheeBalance(nextBalance)
    }
    if (terminalEventTypes.has(event.type)) {
      setRunning(false)
      const nextStatus = terminalStatus(event.type)
      if (nextStatus) setProject((current) => current ? { ...current, status: nextStatus } : current)
      void refreshLycheeBalance()
    }
    if (event.type === 'file_snapshot') {
      queueFilesRefresh(event.workspace_id || workspaceId)
    }
  }, [queueFilesRefresh, refreshLycheeBalance, workspaceId])

  useEffect(() => {
    if (!workspaceId || !canUseWorkspace) return undefined
    const controller = new AbortController()
    streamAbortRef.current?.abort()
    streamAbortRef.current = controller
    streamAiWorkspace(workspaceId, applyWorkspaceEvent, controller.signal)
      .catch((error) => {
        if (isAbortError(error) || controller.signal.aborted) return
        appendLocalLog(`事件流已断开：${friendlyError(error)}`)
      })
    return () => controller.abort()
  }, [applyWorkspaceEvent, canUseWorkspace, workspaceId])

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

  async function refreshProject() {
    if (!workspaceId) return
    await Promise.all([
      loadWorkspace(workspaceId),
      refreshLycheeBalance(),
    ])
  }

  async function uploadWorkspaceImages(files: FileList | null) {
    if (!workspaceId || imageUploading || imageGenerating) return
    if (running) {
      showNotice?.('任务运行中，暂不能上传图片', 'error')
      return
    }
    const selected = Array.from(files ?? []).filter(isImageFile)
    if (!selected.length) {
      showNotice?.('请选择图片文件', 'error')
      return
    }
    setImageUploading(true)
    setImageMenuOpen(false)
    try {
      const result = await uploadAiWorkspaceFiles(workspaceId, {
        files: selected,
        target_path: defaultImageUploadTargetPath,
        extract_zip: false,
      })
      const firstPath = result.files.find((file) => file.type === 'file')?.path
      showNotice?.(`已上传 ${result.file_count} 张图片`)
      appendLocalLog(`图片已上传到 ${defaultImageUploadTargetPath}`)
      await refreshFiles(workspaceId, firstPath, 'queued')
    } catch (error) {
      notifyError(`图片上传失败：${friendlyError(error)}`)
    } finally {
      setImageUploading(false)
      if (imageInputRef.current) imageInputRef.current.value = ''
    }
  }

  function workspaceUploadTargetPath() {
    if (!selectedFile) return ''
    if (selectedFile.type === 'dir') return cleanProjectPath(selectedFile.path)
    return parentPathFromPath(selectedFile.path)
  }

  async function uploadWorkspaceFiles(files: FileList | null) {
    if (!workspaceId || fileUploading) return
    if (running) {
      showNotice?.('任务运行中，暂不能上传文件', 'error')
      return
    }
    const selected = Array.from(files ?? [])
    if (!selected.length) {
      showNotice?.('请选择文件', 'error')
      return
    }
    const targetPath = workspaceUploadTargetPath()
    setFileUploading(true)
    setImageMenuOpen(false)
    try {
      const result = await uploadAiWorkspaceFiles(workspaceId, {
        files: selected,
        target_path: targetPath || undefined,
        extract_zip: false,
      })
      const firstPath = result.files.find((file) => file.type === 'file')?.path
      showNotice?.(`已上传 ${result.file_count} 个文件`)
      appendLocalLog(`文件已上传${targetPath ? `到 ${targetPath}` : '到根目录'}`)
      await refreshFiles(workspaceId, firstPath, 'queued')
    } catch (error) {
      notifyError(`文件上传失败：${friendlyError(error)}`)
    } finally {
      setFileUploading(false)
      if (workspaceFileInputRef.current) workspaceFileInputRef.current.value = ''
    }
  }

  function openImageGenerateDialog() {
    if (!workspaceId || imageGenerating) return
    if (running) {
      showNotice?.('任务运行中，暂不能生成图片', 'error')
      return
    }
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
    if (running) {
      showNotice?.('任务运行中，暂不能生成图片', 'error')
      return
    }
    const prompt = imageGenerateForm.prompt.trim()
    if (!prompt) {
      showNotice?.('先写图片提示词', 'error')
      return
    }
    setImageGenerating(true)
    appendLocalLog('正在生成图片素材。')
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
      notifyError(`图片生成失败：${friendlyError(error)}`)
    } finally {
      setImageGenerating(false)
    }
  }

  function clearPublishCover() {
    setCoverDragActive(false)
    setPublishCover((current) => {
      if (current) URL.revokeObjectURL(current.previewUrl)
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
    const nextCover = {
      file,
      previewUrl: URL.createObjectURL(file),
    }
    setPublishCover((current) => {
      if (current) URL.revokeObjectURL(current.previewUrl)
      publishCoverRef.current = nextCover
      return nextCover
    })
    setPublishResult(null)
    if (coverInputRef.current) coverInputRef.current.value = ''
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

  async function sendPrompt() {
    const prompt = input.trim()
    if (!prompt || running || !workspaceId) return
    setInput('')
    setRunning(true)
    appendLocalUserMessage(prompt)
    try {
      const result = await sendAiWorkspaceMessage(workspaceId, {
        prompt,
        model_tier: selectedModelTier || undefined,
        mode: staticToolMode,
        constraints: staticToolConstraints,
      })
      if (typeof result.remaining_lychee_count === 'number' && Number.isFinite(result.remaining_lychee_count)) {
        setLycheeBalance(result.remaining_lychee_count)
      }
    } catch (error) {
      setRunning(false)
      notifyError(`发送失败：${friendlyError(error)}`)
    }
  }

  async function stopRun() {
    if (!workspaceId || !running) return
    try {
      const result = await stopAiWorkspace(workspaceId)
      setRunning(false)
      appendLocalLog(result.stopped ? '已停止当前任务。' : '当前没有正在运行的任务。')
      void loadWorkspace(workspaceId)
      void refreshLycheeBalance()
    } catch (error) {
      notifyError(`停止失败：${friendlyError(error)}`)
    }
  }

  function openPublishDialog() {
    clearPublishCover()
    setPublishResult(null)
    setPublishForm({
      title: '',
      description: '',
      galleryTag: 'AI_TOOL',
      visibility: 'PUBLIC',
      sourceDir: '',
      entryPath: 'index.html',
    })
    setPublishOpen(true)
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
    if (updatedProject) setProject(updatedProject)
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
    if (!selectedCover) {
      showNotice?.('请上传封面图片', 'error')
      return
    }
    const publishSignature = publishFormSignature(workspaceId, publishForm, selectedCover?.file)
    if (lastPublishedSignatureRef.current === publishSignature) {
      showNotice?.('当前内容已经发布')
      return
    }
    publishLockRef.current = true
    setPublishing(true)
    try {
      await syncPublishWorkspaceMeta(workspaceId, publishForm)
      let coverPath = ''
      if (selectedCover) {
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
      }
      const result = await publishAiWorkspace(workspaceId, {
        title: publishForm.title,
        description: publishForm.description,
        gallery_tag: publishForm.galleryTag,
        visibility: publishForm.visibility,
        source_dir: publishForm.sourceDir,
        entry_path: publishForm.entryPath,
        cover_path: coverPath,
      })
      setPublishResult(result)
      lastPublishedSignatureRef.current = publishSignature
      clearPublishCover()
      setPublishOpen(false)
      showNotice?.('工具已发布')
      if (result.post_id !== undefined && result.post_id !== null) {
        window.location.href = `/works/${encodeURIComponent(String(result.post_id))}`
        return
      }
      void loadWorkspace(workspaceId)
    } catch (error) {
      notifyError(`发布失败：${friendlyError(error)}`)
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
      notifyError(`下载失败：${friendlyError(error)}`)
    }
  }

  async function downloadArchive() {
    if (!workspaceId) return
    try {
      const download = await fetchAiWorkspaceArchive(workspaceId)
      triggerBlobDownload(download.blob, download.filename)
    } catch (error) {
      notifyError(`打包下载失败：${friendlyError(error)}`)
    }
  }

  async function copyPublishedUrl(url: string) {
    const href = new URL(url, window.location.origin).href
    try {
      await navigator.clipboard.writeText(href)
      showNotice?.('链接已复制')
    } catch {
      notifyError(`复制失败：${href}`)
    }
  }

  function openFullscreen() {
    void workspaceRef.current?.requestFullscreen?.()
  }

  const sendDisabled = !workspaceId || (!running && !input.trim())
  const publishedHref = publishResult?.render_url ? new URL(publishResult.render_url, window.location.origin).href : ''

  return (
    <section
      ref={shellRef}
      className="ai-project-editor"
      style={{ '--ai-chat-width': `${chatWidth}px` } as CSSProperties}
      aria-label="AI 工作区编辑器"
    >
      <aside className="ai-editor-chat" aria-label="AI 对话">
        <header className="ai-editor-chat-head">
          <a href="/create" aria-label="返回创作中心">
            <ArrowLeft size={18} />
          </a>
          <div>
            <strong>{projectTitle}</strong>
            <span>
              {workspaceId ? `工作区 · ${currentStatus}` : '新项目'}
              {project?.codex_resume_mode ? ` · ${project.codex_resume_mode}` : ''}
            </span>
          </div>
        </header>

        <div className="ai-editor-thread" aria-live="polite" ref={threadRef}>
          {threadItems.length ? threadItems.map((item) => (
            <ThreadItemView
              key={`${item.id}-${item.kind === 'summary' ? 'summary' : item.kind === 'message' ? 'message' : item.collapsed ? 'closed' : 'open'}`}
              item={item}
            />
          )) : (
            <article className="ai-editor-message is-system">
              <p>描述你想做的工具，AI 会在工作区里生成文件。</p>
            </article>
          )}
        </div>

        <form
          className="ai-editor-compose"
          onSubmit={(event) => {
            event.preventDefault()
            void sendPrompt()
          }}
        >
          <textarea
            aria-label="输入需求"
            value={input}
            onChange={(event) => setInput(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
              event.preventDefault()
              void sendPrompt()
            }}
            placeholder="脑洞、创意、想法..."
            rows={3}
          />
          <footer>
            <span className="ai-editor-run-meta">
              <div className="ai-editor-image-tools" ref={imageToolsRef}>
                <button
                  type="button"
                  className="ai-editor-image-trigger"
                  aria-label="添加图片素材"
                  aria-haspopup="menu"
                  aria-expanded={imageMenuOpen}
                  disabled={!workspaceId || running || fileUploading || imageUploading || imageGenerating}
                  onClick={() => setImageMenuOpen((open) => !open)}
                >
                  {fileUploading || imageUploading || imageGenerating ? <Loader2 size={16} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
                </button>
                {imageMenuOpen ? (
                  <div className="ai-editor-image-menu" role="menu" aria-label="图片素材">
                    <label role="menuitem">
                      <ImagePlus size={15} aria-hidden="true" />
                      <span>上传图片</span>
                      <input
                        ref={imageInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(event) => void uploadWorkspaceImages(event.currentTarget.files)}
                      />
                    </label>
                    <label role="menuitem">
                      <Upload size={15} aria-hidden="true" />
                      <span>上传文件</span>
                      <input
                        ref={workspaceFileInputRef}
                        type="file"
                        multiple
                        onChange={(event) => void uploadWorkspaceFiles(event.currentTarget.files)}
                      />
                    </label>
                    <button type="button" role="menuitem" onClick={openImageGenerateDialog}>
                      <Sparkles size={15} aria-hidden="true" />
                      <span>AI生成图片</span>
                    </button>
                  </div>
                ) : null}
              </div>
              {modelOptions.length ? (
                <div className="ai-editor-model-tier" ref={modelTierRef}>
                  <button
                    type="button"
                    className="ai-editor-model-tier-button"
                    aria-haspopup="listbox"
                    aria-expanded={modelMenuOpen}
                    aria-label="选择推理强度"
                    disabled={running}
                    onClick={() => setModelMenuOpen((open) => !open)}
                  >
                    <span>{selectedModelOption?.label ?? '推理强度'}</span>
                    <ChevronDown size={14} aria-hidden="true" />
                  </button>
                  {modelMenuOpen ? (
                    <div className="ai-editor-model-tier-menu" role="listbox" aria-label="选择推理强度">
                      {modelOptions.map((option) => {
                        const active = option.tier === selectedModelTier
                        const hint = modelTierHints[option.tier]
                        return (
                          <button
                            type="button"
                            className={active ? 'is-active' : ''}
                            role="option"
                            aria-selected={active}
                            data-hint={hint}
                            key={option.tier}
                            onClick={() => {
                              if (option.tier !== selectedModelTier) {
                                showNotice?.('在对话中途切换推理强度会降低性能表现')
                              }
                              setSelectedModelTier(option.tier)
                              setModelMenuOpen(false)
                            }}
                          >
                            <span>{option.label}</span>
                            {active ? <Check size={14} aria-hidden="true" /> : null}
                          </button>
                        )
                      })}
                    </div>
                  ) : null}
                </div>
              ) : modelOptionsError ? (
                <span className="ai-editor-model-error" title={modelOptionsError}>模型档位读取失败</span>
              ) : null}
            </span>
            <span className="ai-editor-compose-actions">
              <button
                type={running ? 'button' : 'submit'}
                className={`ai-editor-send ${running ? 'is-stopping' : ''}`}
                aria-label={running ? '停止' : '发送'}
                disabled={sendDisabled}
                onClick={running ? () => void stopRun() : undefined}
              >
                {running ? <span className="ai-editor-stop-square" aria-hidden="true" /> : <ArrowUp size={19} />}
              </button>
            </span>
          </footer>
        </form>
      </aside>

      <div
        className="ai-editor-resizer"
        role="separator"
        aria-label="调整对话区宽度"
        aria-orientation="vertical"
        onPointerDown={beginResize}
      />

      <main ref={workspaceRef} className="ai-editor-workspace">
        <header className="ai-editor-toolbar">
          <div className="ai-editor-toolbar-left">
            <button
              type="button"
              className={activeView === 'preview' ? 'is-active' : ''}
              aria-label="预览"
              onClick={() => setActiveView('preview')}
            >
              <Eye size={18} />
              <span className="ai-editor-toolbar-tooltip">预览</span>
            </button>
            <button
              type="button"
              className={activeView === 'code' ? 'is-active' : ''}
              aria-label="文件"
              onClick={() => setActiveView('code')}
            >
              <Code2 size={18} />
              <span className="ai-editor-toolbar-tooltip">文件</span>
            </button>
            <button
              type="button"
              className={activeView === 'logs' ? 'is-active' : ''}
              aria-label="日志"
              onClick={() => setActiveView('logs')}
            >
              <Terminal size={18} />
              <span className="ai-editor-toolbar-tooltip">日志</span>
            </button>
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
              <span>{lycheeBalanceText}</span>
              <span className="ai-editor-toolbar-tooltip">订阅与灵感</span>
            </button>
          </div>

          <div className="ai-editor-toolbar-right">
            <button type="button" aria-label="全屏" onClick={openFullscreen}>
              <Maximize2 size={18} />
              <span className="ai-editor-toolbar-tooltip">全屏</span>
            </button>
            <button type="button" aria-label="下载工作区" onClick={() => void downloadArchive()} disabled={!workspaceId}>
              <FileArchive size={18} />
              <span className="ai-editor-toolbar-tooltip">下载工作区</span>
            </button>
            <button type="button" className="ai-editor-publish" aria-label="发布" onClick={openPublishDialog} disabled={publishing || running || !workspaceId}>
              {publishing ? <Loader2 size={17} /> : <Upload size={17} />}
              <span className="ai-editor-toolbar-tooltip">发布</span>
            </button>
          </div>
        </header>

        <section className="ai-editor-canvas" aria-label="项目工作区">
          {!authReady ? (
            <section className="ai-editor-loading" role="status">
              <Loader2 size={24} />
              <span>正在确认登录状态</span>
            </section>
          ) : loadingProject ? (
            <section className="ai-editor-loading" role="status">
              <Loader2 size={24} />
              <span>正在读取工作区</span>
            </section>
          ) : activeView === 'preview' ? (
            previewUrl ? (
              <iframe
                className="ai-editor-preview-frame"
                title="工作区预览"
                src={previewUrl}
                key={`${workspaceId}-${previewRefreshKey}-${previewUrl}`}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              />
            ) : (
              <section className="ai-editor-empty-preview">
                <Code2 size={28} />
                <strong>{previewError || '暂无可预览页面'}</strong>
                {workspaceId ? <span>{aiWorkspacePreviewPath(workspaceId)}</span> : null}
              </section>
            )
          ) : null}

          {!loadingProject && activeView === 'code' ? (
            <section className="ai-editor-code-view" aria-label="文件视图">
              <aside>
                <div className="ai-editor-file-tools">
                  <strong>文件</strong>
                  <label>
                    <input
                      type="checkbox"
                      checked={showHiddenFiles}
                      onChange={(event) => setShowHiddenFiles(event.currentTarget.checked)}
                    />
                    <span>隐藏文件</span>
                  </label>
                </div>
                <div className="ai-editor-file-list" role="tree" aria-label="工作区文件">
                  {fileTreeRows.length ? fileTreeRows.map((row) => {
                    const { file } = row
                    const isDirectory = file.type === 'dir'
                    const isSelected = selectedFile?.path === file.path
                    const canToggle = isDirectory && row.hasChildren
                  return (
                    <button
                      type="button"
                      className={[
                        isSelected ? 'is-active' : '',
                        isDirectory ? 'is-directory' : 'is-file',
                        row.collapsed ? 'is-collapsed' : '',
                      ].filter(Boolean).join(' ')}
                      style={{ '--file-depth': row.depth } as CSSProperties}
                      onClick={() => {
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
                      key={file.path}
                    >
                      <span className="ai-editor-file-chevron" aria-hidden="true">
                        {canToggle ? <ChevronDown size={13} /> : null}
                      </span>
                      {isDirectory ? <FolderOpen size={15} /> : <FileText size={15} />}
                      <span className="ai-editor-file-name">{row.label}</span>
                    </button>
                  )
                }) : (
                  <span className="ai-editor-file-empty">还没有文件</span>
                )}
                </div>
              </aside>
              <div className="ai-editor-file-panel">
                <header>
                  <span>{selectedPath || '未选择文件'}</span>
                  <em>{selectedFile?.type === 'file' ? formatFileSize(selectedFile.size) : ''}</em>
                  {selectedPath ? (
                    <button type="button" aria-label="下载文件" title="下载文件" onClick={() => void downloadSelectedFile()}>
                      <Download size={16} />
                    </button>
                  ) : null}
                </header>
                {selectedContent === null ? (
                  selectedImagePreviewUrl ? (
                    <section className="ai-editor-image-preview">
                      <img src={selectedImagePreviewUrl} alt={selectedPath ? `${selectedPath} 预览` : '图片预览'} />
                    </section>
                  ) : selectedImageLoading ? (
                    <section className="ai-editor-code-binary ai-editor-file-loading" role="status">
                      <Loader2 size={24} />
                      <strong>正在打开图片预览</strong>
                    </section>
                  ) : (
                    <section className="ai-editor-code-binary">
                      <FileArchive size={24} />
                      <strong>{fileReadError || '这个文件不能直接预览'}</strong>
                      {selectedPath ? <button type="button" onClick={() => void downloadSelectedFile()}>下载文件</button> : null}
                    </section>
                  )
                ) : (
                  <textarea
                    value={selectedContent ?? ''}
                    readOnly
                    spellCheck={false}
                    aria-label="文件内容"
                    placeholder="选择文件后会显示内容"
                  />
                )}
              </div>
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
        </section>
      </main>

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
            className="ai-publish-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-publish-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button type="button" aria-label="关闭" onClick={closePublishDialog} disabled={publishing}>
              <X size={18} />
            </button>
            <h2 id="ai-publish-title">发布</h2>
            <label>
              <span>名称</span>
              <input value={publishForm.title} maxLength={120} onChange={(event) => updatePublishTextField('title', event.currentTarget.value)} />
            </label>
            <label>
              <span>简介</span>
              <textarea value={publishForm.description} maxLength={1000} rows={3} onChange={(event) => updatePublishTextField('description', event.currentTarget.value)} />
            </label>
            <fieldset className="ai-publish-tags">
              <legend>标签</legend>
              <div>
                {publishTagOptions.map((option) => {
                  const active = publishForm.galleryTag === option.value
                  return (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={active ? 'is-active' : ''}
                      onClick={() => setPublishForm((current) => ({ ...current, galleryTag: option.value }))}
                      key={option.value}
                    >
                      <span>{option.label}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>
            <div className="ai-publish-visibility" role="radiogroup" aria-label="可见性">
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
                    {active ? <Check size={15} /> : null}
                  </button>
                )
              })}
            </div>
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
                <strong>{publishCover ? publishCover.file.name : '拖入图片或选择文件'}</strong>
                <small>{publishCover ? `${formatFileSize(publishCover.file.size)}，发布时上传到 ${defaultCoverUploadTargetPath}` : `发布时上传到 ${defaultCoverUploadTargetPath}`}</small>
              </div>
            </label>
            {publishCover ? (
              <button type="button" className="ai-publish-cover-clear" onClick={clearPublishCover} disabled={publishing}>
                移除封面
              </button>
            ) : null}
            {publishResult ? (
              <section className="ai-publish-result">
                <span>已发布 {publishResult.file_count} 个文件，{formatFileSize(publishResult.total_bytes)}</span>
                <div>
                  <a href={publishedHref} target="_blank" rel="noreferrer">
                    <ExternalLink size={16} />
                    <span>打开</span>
                  </a>
                  <button type="button" onClick={() => void copyPublishedUrl(publishResult.render_url)}>
                    <Copy size={16} />
                    <span>复制链接</span>
                  </button>
                </div>
              </section>
            ) : null}
            <footer>
              <button type="button" onClick={closePublishDialog} disabled={publishing}>取消</button>
              <button type="button" onClick={() => void submitPublish()} disabled={publishing || !publishForm.title.trim() || !publishForm.description.trim() || !publishCover}>
                {publishing ? '发布中' : '发布'}
              </button>
            </footer>
          </section>
        </div>
      ) : null}
    </section>
  )
}

export default AiProjectEditorPage
