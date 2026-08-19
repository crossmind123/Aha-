import type { AiWorkspaceEvent } from '../../lib/aiWorkspaceApi'

export type WorkspaceAgentTerminal = 'completed' | 'failed' | 'stopped' | null
export type WorkspaceAgentStreamKind = 'assistant' | 'reasoning' | 'command' | 'progress'
export type WorkspaceFileActivityPhase = 'started' | 'updated' | 'completed' | 'failed' | 'observed'
export type WorkspaceFileActivitySource = 'APP_SERVER' | 'FILESYSTEM'

export type WorkspaceAgentStream = {
  streamId: string
  kind: WorkspaceAgentStreamKind
  text: string
  at: string
  turnId: string
  completed: boolean
  failed: boolean
  updatedAt: number
}

export type WorkspaceAgentCommand = {
  key: string
  streamId: string
  text: string
  output: string
  status: 'running' | 'completed' | 'failed'
  at: string
  updatedAt: number
}

export type WorkspaceAgentFileActivity = {
  key: string
  streamId: string
  source: WorkspaceFileActivitySource
  phase: WorkspaceFileActivityPhase
  action: string
  paths: string[]
  total: number
  text: string
  at: string
  updatedAt: number
}

export type WorkspaceAgentImageActivity = {
  key: string
  status: 'viewing' | 'generating' | 'completed' | 'failed'
  text: string
  path: string
  at: string
  updatedAt: number
}

export type WorkspaceAgentToolActivity = {
  key: string
  status: 'running' | 'completed' | 'failed'
  text: string
  updatedAt: number
}

export type WorkspaceAgentState = {
  running: boolean
  terminal: WorkspaceAgentTerminal
  startedAt: string | null
  fallbackProgress: string | null
  fallbackUpdatedAt: number
  streams: Map<string, WorkspaceAgentStream>
  commands: Map<string, WorkspaceAgentCommand>
  fileActivities: Map<string, WorkspaceAgentFileActivity>
  imageActivities: Map<string, WorkspaceAgentImageActivity>
  toolActivities: Map<string, WorkspaceAgentToolActivity>
  recentCompletedPaths: Map<string, number>
  latestError: { text: string; updatedAt: number } | null
}

export type WorkspaceAgentStatus = {
  id: string
  mode: 'thinking' | 'image' | 'file' | 'progress' | 'error'
  label: string
  paths?: string[]
  active: boolean
  imageState?: 'generating' | 'failed'
}

export type WorkspaceAgentMobileBubble = {
  id: string
  kind: 'assistant' | 'command' | 'status'
  text: string
  active?: boolean
  statusMode?: WorkspaceAgentStatus['mode']
}

export type WorkspaceAgentAction =
  | { type: 'event'; event: AiWorkspaceEvent; now?: number }
  | { type: 'hydrate'; events: AiWorkspaceEvent[]; running: boolean; startedAt?: string | null; now?: number }
  | { type: 'begin-local-run'; startedAt?: string; now?: number }
  | { type: 'connection-lost' }
  | { type: 'reset'; running?: boolean; startedAt?: string | null }

const deltaKinds: Record<string, WorkspaceAgentStreamKind | undefined> = {
  codex_delta: 'assistant',
  reasoning_delta: 'reasoning',
  command_delta: 'command',
  run_progress_delta: 'progress',
}

const completeKinds: Record<string, WorkspaceAgentStreamKind | undefined> = {
  codex: 'assistant',
  reasoning_complete: 'reasoning',
  command_complete: 'command',
  command_failed: 'command',
}

const terminalTypes = new Set(['run_complete', 'run_failed', 'stopped'])
const streamTextLimits: Record<WorkspaceAgentStreamKind, number> = {
  assistant: 60_000,
  reasoning: 60_000,
  command: 12_000,
  progress: 4_000,
}

const appServerCompletionMs = 5_000
const filesystemCompletionMs = 4_000
const failedActivityMs = 8_000
const duplicateFilesystemWindowMs = 3_000

function recordPayload(event: AiWorkspaceEvent): Record<string, unknown> {
  return event.payload && typeof event.payload === 'object' && !Array.isArray(event.payload)
    ? event.payload as Record<string, unknown>
    : {}
}

function cleanPath(value: string) {
  return value.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+/g, '/').trim()
}

function stringValue(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function eventTime(event: AiWorkspaceEvent, fallback: number) {
  const parsed = new Date(event.at).getTime()
  return Number.isFinite(parsed) ? parsed : fallback
}

export function workspaceAgentStreamId(event: AiWorkspaceEvent) {
  return stringValue(recordPayload(event).streamId)
}

function workspaceAgentTurnId(event: AiWorkspaceEvent) {
  return stringValue(recordPayload(event).turnId)
}

function streamKey(event: AiWorkspaceEvent, kind: WorkspaceAgentStreamKind) {
  return workspaceAgentStreamId(event) || (event.id ? `event:${event.id}` : `${kind}:${event.at}`)
}

function appendText(current: string, next: string, kind: WorkspaceAgentStreamKind, append: boolean) {
  const combined = append ? `${current}${next}` : next
  const limit = streamTextLimits[kind]
  return combined.length > limit ? combined.slice(-limit) : combined
}

function filePaths(payload: Record<string, unknown>) {
  const changePaths = Array.isArray(payload.changes)
    ? payload.changes.flatMap((change) => {
      if (!change || typeof change !== 'object' || Array.isArray(change)) return []
      const item = change as Record<string, unknown>
      return [item.path, item.movePath]
    })
    : []
  const values = Array.isArray(payload.paths) && payload.paths.length ? payload.paths : changePaths
  return Array.from(new Set(values
    .filter((path): path is string => typeof path === 'string' && Boolean(path.trim()))
    .map(cleanPath)
    .filter(Boolean)))
    .slice(0, 5)
}

function filePhase(event: AiWorkspaceEvent, payload: Record<string, unknown>, source: WorkspaceFileActivitySource): WorkspaceFileActivityPhase {
  const value = stringValue(payload.phase)
  if (value === 'started' || value === 'updated' || value === 'completed' || value === 'failed' || value === 'observed') return value
  if (event.type === 'tool_start') return 'started'
  if (event.type === 'tool_complete') return 'completed'
  if (event.type === 'tool_failed') return 'failed'
  return source === 'FILESYSTEM' ? 'observed' : 'updated'
}

export function workspaceFileActivityFromEvent(event: AiWorkspaceEvent): WorkspaceAgentFileActivity | null {
  const isFileActivity = event.type === 'file_activity'
  const isToolLifecycle = event.type === 'tool_start' || event.type === 'tool_complete' || event.type === 'tool_failed'
  if (!isFileActivity && !isToolLifecycle) return null
  const payload = recordPayload(event)
  if (isToolLifecycle && payload.itemType !== 'fileChange') return null
  const paths = filePaths(payload)
  const streamId = workspaceAgentStreamId(event)
  const source: WorkspaceFileActivitySource = payload.source === 'APP_SERVER' || isToolLifecycle ? 'APP_SERVER' : 'FILESYSTEM'
  const phase = filePhase(event, payload, source)
  const rawTotal = typeof payload.total === 'number' && Number.isFinite(payload.total) ? Math.trunc(payload.total) : paths.length
  const total = Math.max(paths.length, rawTotal)
  const target = total > 1 ? `${total} 个文件` : paths[0] || '工作区文件'
  const fallback = phase === 'completed' || phase === 'observed'
    ? `已更新 ${target}`
    : phase === 'failed'
      ? `更新 ${target} 失败`
      : total > 1
        ? `正在更新 ${target}`
        : `正在编辑 ${target}`
  const rawText = event.text?.trim() || ''
  const text = phase === 'observed' && /^正在/.test(rawText) ? fallback : rawText || fallback
  const key = streamId ? `stream:${streamId}` : `filesystem:${paths.join('|') || event.id || event.at}`
  return {
    key,
    streamId,
    source,
    phase,
    action: stringValue(payload.action) || 'mixed',
    paths,
    total,
    text,
    at: event.at,
    updatedAt: 0,
  }
}

function imageActivityFromEvent(event: AiWorkspaceEvent, now: number): WorkspaceAgentImageActivity | null {
  if (!['image_view', 'image_start', 'image_complete', 'image_failed'].includes(event.type)) return null
  const payload = recordPayload(event)
  const file = payload.file && typeof payload.file === 'object' && !Array.isArray(payload.file)
    ? payload.file as Record<string, unknown>
    : {}
  const targetPath = cleanPath(stringValue(payload.targetPath))
  const filename = cleanPath(stringValue(payload.filename))
  const finalPath = cleanPath(stringValue(file.path))
  const path = finalPath || cleanPath([targetPath, filename].filter(Boolean).join('/'))
  const streamId = workspaceAgentStreamId(event)
  const key = streamId ? `stream:${streamId}` : `image:${path || event.id || event.at}`
  const status = event.type === 'image_view'
    ? 'viewing'
    : event.type === 'image_start'
      ? 'generating'
      : event.type === 'image_complete'
        ? 'completed'
        : 'failed'
  const fallback = status === 'viewing'
    ? path ? `已查看图片 ${path}` : '已查看图片'
    : status === 'generating'
      ? path ? `正在生成图片 ${path}` : '正在生成图片'
      : status === 'completed'
        ? path ? `图片已生成：${path}` : '图片已生成'
        : '图片生成失败'
  return { key, status, text: event.text?.trim() || fallback, path, at: event.at, updatedAt: now }
}

function commandTextParts(text: string) {
  const match = text.match(/\r?\n\r?\n/)
  if (!match || match.index === undefined) return { command: text.trim(), output: '' }
  return {
    command: text.slice(0, match.index).trim(),
    output: text.slice(match.index + match[0].length).trimEnd(),
  }
}

function cloneState(state: WorkspaceAgentState): WorkspaceAgentState {
  return {
    ...state,
    streams: new Map(state.streams),
    commands: new Map(state.commands),
    fileActivities: new Map(state.fileActivities),
    imageActivities: new Map(state.imageActivities),
    toolActivities: new Map(state.toolActivities),
    recentCompletedPaths: new Map(state.recentCompletedPaths),
  }
}

export function createWorkspaceAgentState(running = false, startedAt: string | null = null): WorkspaceAgentState {
  return {
    running,
    terminal: null,
    startedAt,
    fallbackProgress: null,
    fallbackUpdatedAt: 0,
    streams: new Map(),
    commands: new Map(),
    fileActivities: new Map(),
    imageActivities: new Map(),
    toolActivities: new Map(),
    recentCompletedPaths: new Map(),
    latestError: null,
  }
}

function beginRun(state: WorkspaceAgentState, startedAt: string | null) {
  const next = createWorkspaceAgentState(true, startedAt)
  return { ...next, recentCompletedPaths: new Map(state.recentCompletedPaths) }
}

function finishRunningActivities(state: WorkspaceAgentState, successful: boolean, now: number) {
  state.streams.forEach((item, key) => {
    if (!item.completed) state.streams.set(key, { ...item, completed: true, failed: !successful, updatedAt: now })
  })
  state.commands.forEach((item, key) => {
    if (item.status === 'running') state.commands.set(key, { ...item, status: successful ? 'completed' : 'failed', updatedAt: now })
  })
  state.fileActivities.forEach((item, key) => {
    if (item.phase === 'started' || item.phase === 'updated') {
      state.fileActivities.set(key, { ...item, phase: successful ? 'completed' : 'failed', updatedAt: now })
    }
  })
  state.imageActivities.forEach((item, key) => {
    if (item.status === 'generating') {
      state.imageActivities.set(key, { ...item, status: successful ? 'completed' : 'failed', updatedAt: now })
    }
  })
  state.toolActivities.forEach((item, key) => {
    if (item.status === 'running') state.toolActivities.set(key, { ...item, status: successful ? 'completed' : 'failed', updatedAt: now })
  })
}

export function reduceWorkspaceAgentEvent(current: WorkspaceAgentState, event: AiWorkspaceEvent, now = Date.now()): WorkspaceAgentState {
  if (event.type === 'run_start') {
    const payload = recordPayload(event)
    const startedAt = stringValue(payload.startedAt) || event.startedAt || event.started_at || event.at
    return beginRun(current, startedAt)
  }

  const state = cloneState(current)
  const payload = recordPayload(event)
  const streamId = workspaceAgentStreamId(event)
  const deltaKind = deltaKinds[event.type]
  const completeKind = completeKinds[event.type]

  if (deltaKind && streamId) {
    const previous = state.streams.get(streamId)
    state.streams.set(streamId, {
      streamId,
      kind: deltaKind,
      text: appendText(previous?.kind === deltaKind ? previous.text : '', event.text ?? '', deltaKind, payload.append !== false),
      at: previous?.kind === deltaKind ? previous.at : event.at,
      turnId: previous?.kind === deltaKind ? previous.turnId : workspaceAgentTurnId(event),
      completed: false,
      failed: false,
      updatedAt: now,
    })
    if (event.type === 'command_delta') {
      const previousCommand = state.commands.get(streamId)
      state.commands.set(streamId, {
        key: streamId,
        streamId,
        text: previousCommand?.text || '',
        output: appendText(previousCommand?.output || '', event.text ?? '', 'command', payload.append !== false),
        status: 'running',
        at: previousCommand?.at || event.at,
        updatedAt: now,
      })
    }
  }

  if (completeKind) {
    const key = streamKey(event, completeKind)
    state.streams.set(key, {
      streamId: key,
      kind: completeKind,
      text: event.text ?? '',
      at: event.at,
      turnId: workspaceAgentTurnId(event),
      completed: true,
      failed: event.type === 'command_failed',
      updatedAt: now,
    })
  }

  if (event.type === 'command_start' || event.type === 'command_complete' || event.type === 'command_failed') {
    const parts = commandTextParts(event.text ?? '')
    const key = streamId || `command:${event.id || parts.command || event.at}`
    const previous = state.commands.get(key)
    state.commands.set(key, {
      key,
      streamId,
      text: parts.command || previous?.text || event.label || '命令',
      output: parts.output || previous?.output || '',
      status: event.type === 'command_start' ? 'running' : event.type === 'command_complete' ? 'completed' : 'failed',
      at: previous?.at || event.at,
      updatedAt: now,
    })
  }

  const fileActivity = workspaceFileActivityFromEvent(event)
  if (fileActivity) {
    fileActivity.updatedAt = now
    state.recentCompletedPaths.forEach((completedAt, path) => {
      if (now - completedAt > duplicateFilesystemWindowMs) state.recentCompletedPaths.delete(path)
    })
    const suppressedFilesystem = fileActivity.source === 'FILESYSTEM'
      && fileActivity.paths.length > 0
      && fileActivity.paths.every((path) => state.recentCompletedPaths.has(path))
    if (!suppressedFilesystem) state.fileActivities.set(fileActivity.key, fileActivity)
    if (fileActivity.source === 'APP_SERVER' && fileActivity.phase === 'completed') {
      fileActivity.paths.forEach((path) => state.recentCompletedPaths.set(path, now))
    }
  } else if (event.type === 'tool_start' || event.type === 'tool_complete' || event.type === 'tool_failed') {
    const key = streamId || `tool:${event.id || event.at}`
    state.toolActivities.set(key, {
      key,
      status: event.type === 'tool_start' ? 'running' : event.type === 'tool_complete' ? 'completed' : 'failed',
      text: event.text?.trim() || event.label || '正在使用工具',
      updatedAt: now,
    })
  }

  const imageActivity = imageActivityFromEvent(event, now)
  if (imageActivity) state.imageActivities.set(imageActivity.key, imageActivity)

  if (event.type === 'run_progress') {
    state.fallbackProgress = event.text?.trim() || '任务仍在运行'
    state.fallbackUpdatedAt = now
  }

  if (event.type === 'error') {
    state.latestError = { text: event.text?.trim() || event.label || '运行出现错误', updatedAt: now }
  }

  if (terminalTypes.has(event.type)) {
    state.running = false
    state.terminal = event.type === 'run_complete' ? 'completed' : event.type === 'run_failed' ? 'failed' : 'stopped'
    if (event.type === 'run_failed') {
      state.latestError = { text: event.text?.trim() || event.label || '任务运行失败', updatedAt: now }
    }
    state.fallbackProgress = null
    state.fallbackUpdatedAt = 0
    finishRunningActivities(state, event.type !== 'run_failed', now)
  } else if (
    deltaKind
    || event.type === 'run_progress'
    || event.type === 'command_start'
    || event.type === 'tool_start'
    || event.type === 'file_activity'
    || event.type === 'image_start'
  ) {
    state.running = true
    state.terminal = null
  }

  return state
}

export function workspaceAgentReducer(state: WorkspaceAgentState, action: WorkspaceAgentAction): WorkspaceAgentState {
  if (action.type === 'reset') return createWorkspaceAgentState(Boolean(action.running), action.startedAt ?? null)
  if (action.type === 'begin-local-run') return beginRun(state, action.startedAt ?? new Date(action.now ?? Date.now()).toISOString())
  if (action.type === 'connection-lost') {
    const next = cloneState(state)
    next.streams.forEach((item, key) => {
      if (!item.completed) next.streams.delete(key)
    })
    return next
  }
  if (action.type === 'hydrate') {
    const now = action.now ?? Date.now()
    let hydrated = createWorkspaceAgentState(false, action.startedAt ?? null)
    action.events.forEach((event) => {
      hydrated = reduceWorkspaceAgentEvent(hydrated, event, eventTime(event, now))
    })
    hydrated.running = action.running
    if (action.running) hydrated.terminal = null
    if (!action.running) finishRunningActivities(hydrated, hydrated.terminal !== 'failed', now)
    return hydrated
  }
  return reduceWorkspaceAgentEvent(state, action.event, action.now)
}

function freshFileActivities(state: WorkspaceAgentState, now: number) {
  return [...state.fileActivities.values()].filter((item) => {
    if (item.phase === 'started' || item.phase === 'updated') return state.running
    const maxAge = item.phase === 'observed' ? filesystemCompletionMs : item.phase === 'failed' ? failedActivityMs : appServerCompletionMs
    return now - item.updatedAt <= maxAge
  })
}

function freshImageActivities(state: WorkspaceAgentState, now: number) {
  return [...state.imageActivities.values()].filter((item) => {
    if (item.status === 'generating') return state.running
    return now - item.updatedAt <= (item.status === 'failed' ? failedActivityMs : appServerCompletionMs)
  })
}

function latestByUpdatedAt<T extends { updatedAt: number }>(items: T[]) {
  return items.reduce<T | null>((latest, item) => (!latest || item.updatedAt > latest.updatedAt ? item : latest), null)
}

export function selectWorkspaceAgentStatus(state: WorkspaceAgentState, now = Date.now()): WorkspaceAgentStatus | null {
  const failedImage = latestByUpdatedAt(freshImageActivities(state, now).filter((item) => item.status === 'failed'))
  const failedFile = latestByUpdatedAt(freshFileActivities(state, now).filter((item) => item.phase === 'failed'))
  const failedCommand = latestByUpdatedAt([...state.commands.values()].filter((item) => item.status === 'failed' && now - item.updatedAt <= failedActivityMs))
  const failedTool = latestByUpdatedAt([...state.toolActivities.values()].filter((item) => item.status === 'failed' && now - item.updatedAt <= failedActivityMs))
  const failure = latestByUpdatedAt([
    ...(failedImage ? [{ id: failedImage.key, text: failedImage.text, updatedAt: failedImage.updatedAt }] : []),
    ...(failedFile ? [{ id: failedFile.key, text: failedFile.text, updatedAt: failedFile.updatedAt }] : []),
    ...(failedCommand ? [{ id: failedCommand.key, text: failedCommand.text || '命令执行失败', updatedAt: failedCommand.updatedAt }] : []),
    ...(failedTool ? [{ id: failedTool.key, text: failedTool.text, updatedAt: failedTool.updatedAt }] : []),
    ...(state.latestError && now - state.latestError.updatedAt <= failedActivityMs
      ? [{ id: 'error', text: state.latestError.text, updatedAt: state.latestError.updatedAt }]
      : []),
  ])
  if (failure) return { id: `agent-error-${failure.id}`, mode: 'error', label: failure.text, active: false }
  if (!state.running) return null

  const generatingImage = latestByUpdatedAt(freshImageActivities(state, now).filter((item) => item.status === 'generating'))
  if (generatingImage) {
    return { id: `agent-image-${generatingImage.key}`, mode: 'image', label: generatingImage.text, active: true, imageState: 'generating' }
  }
  const activeFile = latestByUpdatedAt(freshFileActivities(state, now).filter((item) => item.phase === 'started' || item.phase === 'updated'))
  if (activeFile) {
    return { id: `agent-file-${activeFile.key}`, mode: 'file', label: activeFile.text, paths: activeFile.paths, active: true }
  }
  const activeTool = latestByUpdatedAt([...state.toolActivities.values()].filter((item) => item.status === 'running'))
  if (activeTool) return { id: `agent-tool-${activeTool.key}`, mode: 'progress', label: activeTool.text, active: true }
  const activeCommand = latestByUpdatedAt([...state.commands.values()].filter((item) => item.status === 'running'))
  if (activeCommand) return { id: `agent-command-${activeCommand.key}`, mode: 'progress', label: '正在执行命令', active: true }
  const reasoning = latestByUpdatedAt([...state.streams.values()].filter((item) => item.kind === 'reasoning' && !item.completed))
  if (reasoning) return { id: `agent-reasoning-${reasoning.streamId}`, mode: 'thinking', label: reasoning.text || '正在思考', active: true }
  const completedFile = latestByUpdatedAt(freshFileActivities(state, now).filter((item) => item.phase === 'completed' || item.phase === 'observed'))
  if (completedFile) return { id: `agent-file-${completedFile.key}`, mode: 'file', label: completedFile.text, paths: completedFile.paths, active: false }
  const completedTool = latestByUpdatedAt([...state.toolActivities.values()].filter((item) => (
    item.status === 'completed' && now - item.updatedAt <= appServerCompletionMs
  )))
  if (completedTool) return { id: `agent-tool-${completedTool.key}`, mode: 'progress', label: completedTool.text, active: false }
  const progress = latestByUpdatedAt([...state.streams.values()].filter((item) => item.kind === 'progress' && !item.completed))
  if (progress) return { id: `agent-progress-${progress.streamId}`, mode: 'progress', label: progress.text || '任务仍在运行', active: true }
  return {
    id: 'agent-fallback-progress',
    mode: 'progress',
    label: state.fallbackProgress || '任务仍在运行',
    active: true,
  }
}

export function workspaceAgentStreamingEvents(state: WorkspaceAgentState, workspaceId: string): AiWorkspaceEvent[] {
  return [...state.streams.values()]
    .filter((item) => !item.completed)
    .map((item) => ({
      id: null,
      workspace_id: workspaceId,
      at: item.at,
      type: item.kind === 'assistant'
        ? 'codex_delta'
        : item.kind === 'reasoning'
          ? 'reasoning_delta'
          : item.kind === 'command'
            ? 'command_delta'
            : 'run_progress_delta',
      label: null,
      text: item.text,
      raw_type: null,
      payload: { streamId: item.streamId, turnId: item.turnId, append: true, delta: true },
    }))
}

export function selectWorkspaceAgentMobileBubbles(
  state: WorkspaceAgentState,
  phase: 'idle' | 'running' | 'waiting-preview' | 'settling' | 'fading' | 'holding',
  now = Date.now(),
): WorkspaceAgentMobileBubble[] {
  if (phase === 'idle') return []
  const latestAssistant = latestByUpdatedAt([...state.streams.values()].filter((item) => item.kind === 'assistant' && Boolean(item.text.trim())))
  const assistantBubble = latestAssistant
    ? { id: `mobile-assistant-${latestAssistant.streamId}`, kind: 'assistant' as const, text: latestAssistant.text, active: !latestAssistant.completed }
    : null
  if (phase === 'settling' || phase === 'fading') return assistantBubble ? [{ ...assistantBubble, active: false }] : []

  let commandBubble: WorkspaceAgentMobileBubble | null = null
  if (state.commands.size) {
    const commands = [...state.commands.values()]
    const latest = latestByUpdatedAt(commands)
    const running = commands.some((item) => item.status === 'running')
    const failed = commands.some((item) => item.status === 'failed')
    if (latest) {
      commandBubble = {
        id: `mobile-command-${latest.key}`,
        kind: 'command',
        text: running ? '正在执行命令' : failed ? '命令执行失败' : commands.length === 1 ? '已运行了命令' : `已运行 ${commands.length} 个命令`,
        active: running,
        statusMode: failed ? 'error' : 'progress',
      }
    }
  }
  const status = selectWorkspaceAgentStatus(state, now)
  const duplicatesCommand = Boolean(status?.id.startsWith('agent-command-') && state.commands.size)
  const statusBubble: WorkspaceAgentMobileBubble | null = status && !duplicatesCommand
    ? {
      id: `mobile-status-${status.id}`,
      kind: 'status',
      text: status.label,
      active: status.active,
      statusMode: status.mode,
    }
    : null

  const statusIsGenericProgress = Boolean(status?.id === 'agent-fallback-progress' || status?.id.startsWith('agent-progress-'))
  const activityBubble = commandBubble && (!statusBubble || statusIsGenericProgress)
    ? commandBubble
    : statusBubble || commandBubble

  if (assistantBubble) return activityBubble ? [assistantBubble, activityBubble] : [assistantBubble]
  return [commandBubble, statusBubble].filter((item): item is WorkspaceAgentMobileBubble => Boolean(item)).slice(0, 2)
}

export function workspaceAgentRenderKey(event: AiWorkspaceEvent, index = 0) {
  return event.id || `${event.type}:${workspaceAgentStreamId(event) || event.at}:${index}`
}
