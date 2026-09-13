import { expect, test } from '@playwright/test'
import type { AiWorkspaceEvent } from '../src/lib/aiWorkspaceApi'
import {
  createWorkspaceAgentState,
  reduceWorkspaceAgentEvent,
  selectWorkspaceAgentMobileBubbles,
  selectWorkspaceAgentStatus,
  workspaceAgentReducer,
} from '../src/features/create/aiWorkspaceAgentState'
import {
  shouldAttemptAiWorkspacePreviewRefresh,
  workspacePreviewMutation,
  workspacePreviewSnapshotFiles,
} from '../src/features/create/useAiWorkspacePreviewSync'
import { classifyAiWorkspacePreviewResponse } from '../src/features/create/aiWorkspacePreviewResponse'
import {
  trustedWorkspacePreviewEntryPath,
  workspacePreviewCheckpointFromEvent,
} from '../src/features/create/useWorkspaceProgressivePreview'

const baseAt = '2026-08-19T08:00:00.000Z'

function event(
  type: string,
  options: Partial<AiWorkspaceEvent> & { payload?: unknown } = {},
): AiWorkspaceEvent {
  return {
    id: options.id ?? null,
    workspace_id: options.workspace_id ?? 'workspace-a',
    at: options.at ?? baseAt,
    type,
    label: options.label ?? null,
    text: options.text ?? null,
    raw_type: options.raw_type ?? null,
    payload: options.payload ?? null,
    startedAt: options.startedAt,
    started_at: options.started_at,
  }
}

test('delta is appended by streamId and a complete event replaces it', () => {
  let state = createWorkspaceAgentState(true, baseAt)
  state = reduceWorkspaceAgentEvent(state, event('codex_delta', {
    text: '第一段',
    payload: { streamId: 'answer-a', append: true, delta: true },
  }), 1_000)
  state = reduceWorkspaceAgentEvent(state, event('codex_delta', {
    text: '第二段',
    payload: { streamId: 'answer-a', append: true, delta: true },
  }), 1_010)
  expect(state.streams.get('answer-a')?.text).toBe('第一段第二段')

  state = reduceWorkspaceAgentEvent(state, event('codex', {
    id: 'event-answer-a',
    text: '完整回复',
    payload: { streamId: 'answer-a', replace: true },
  }), 1_020)
  expect(state.streams.get('answer-a')).toMatchObject({ text: '完整回复', completed: true })
})

test('streaming assistant text is rendered as a message instead of a duplicate status', () => {
  let state = createWorkspaceAgentState(true, baseAt)
  state = reduceWorkspaceAgentEvent(state, event('run_progress', {
    text: '正在准备代码修改',
  }), 1_100)
  state = reduceWorkspaceAgentEvent(state, event('codex_delta', {
    text: '我正在修改页面',
    payload: { streamId: 'answer-live', append: true, delta: true },
  }), 1_110)

  expect(selectWorkspaceAgentStatus(state, 1_120)?.label).toBe('正在准备代码修改')
  expect(selectWorkspaceAgentMobileBubbles(state, 'running', 1_120).filter((item) => item.text === '我正在修改页面')).toHaveLength(1)
})

test('an active run without a concrete status uses the thinking fallback', () => {
  const state = createWorkspaceAgentState(true, baseAt)

  expect(selectWorkspaceAgentStatus(state, 1_125)?.label).toBe('正在思考')
})

test('mobile assistant and activity bubbles keep stable semantic slots while text streams', () => {
  let state = createWorkspaceAgentState(true, baseAt)
  state = reduceWorkspaceAgentEvent(state, event('command_start', {
    text: 'npm run build',
    payload: { streamId: 'command-live' },
  }), 1_130)
  state = reduceWorkspaceAgentEvent(state, event('codex_delta', {
    text: '正在修改页面',
    payload: { streamId: 'answer-live', append: true, delta: true },
  }), 1_140)

  const first = selectWorkspaceAgentMobileBubbles(state, 'running', 1_150)
  expect(first.map((item) => item.kind)).toEqual(['assistant', 'command'])

  state = reduceWorkspaceAgentEvent(state, event('codex_delta', {
    text: '，并检查布局',
    payload: { streamId: 'answer-live', append: true, delta: true },
  }), 1_160)
  const second = selectWorkspaceAgentMobileBubbles(state, 'running', 1_170)
  expect(second.map((item) => item.kind)).toEqual(['assistant', 'command'])
  expect(second.map((item) => item.id)).toEqual(first.map((item) => item.id))
})

test('a completed file remains visible while the next assistant reply streams', () => {
  let state = createWorkspaceAgentState(true, baseAt)
  state = reduceWorkspaceAgentEvent(state, event('tool_start', {
    text: '正在编辑 index.html',
    payload: {
      streamId: 'file-live',
      itemType: 'fileChange',
      source: 'APP_SERVER',
      phase: 'started',
      paths: ['index.html'],
    },
  }), 1_200)
  expect(selectWorkspaceAgentStatus(state, 1_201)).toMatchObject({ mode: 'file', label: '正在编辑 index.html' })

  state = reduceWorkspaceAgentEvent(state, event('tool_complete', {
    text: '已修改 index.html',
    payload: {
      streamId: 'file-live',
      itemType: 'fileChange',
      source: 'APP_SERVER',
      phase: 'completed',
      paths: ['index.html'],
      replace: true,
    },
  }), 1_202)
  state = reduceWorkspaceAgentEvent(state, event('codex_delta', {
    text: '第一步已经保存。',
    payload: { streamId: 'answer-after-file', append: true, delta: true },
  }), 1_210)

  expect(selectWorkspaceAgentStatus(state, 1_220)).toMatchObject({ mode: 'file', label: '已修改 index.html' })
})

test('error is visible without ending the run and only lifecycle terminals stop it', () => {
  let state = createWorkspaceAgentState(true, baseAt)
  state = reduceWorkspaceAgentEvent(state, event('error', { id: 'error-a', text: '暂时失败' }), 2_000)
  expect(state.running).toBe(true)
  expect(selectWorkspaceAgentStatus(state, 2_100)?.label).toBe('暂时失败')

  state = reduceWorkspaceAgentEvent(state, event('run_complete', { id: 'run-done' }), 2_200)
  expect(state.running).toBe(false)
  expect(state.terminal).toBe('completed')
})

test('workspace detail running state overrides a stale historical terminal', () => {
  const state = workspaceAgentReducer(createWorkspaceAgentState(), {
    type: 'hydrate',
    events: [
      event('run_start', { id: 'old-start' }),
      event('run_complete', { id: 'old-complete' }),
    ],
    running: true,
    startedAt: '2026-08-19T08:01:00.000Z',
    now: 2_500,
  })

  expect(state.running).toBe(true)
  expect(state.terminal).toBeNull()
})

test('run progress remains the fallback while concrete file state temporarily has priority', () => {
  let state = createWorkspaceAgentState(true, baseAt)
  state = reduceWorkspaceAgentEvent(state, event('run_progress', {
    id: 'progress-a',
    text: '正在分析页面结构',
  }), 3_000)
  expect(selectWorkspaceAgentStatus(state, 3_010)?.label).toBe('正在分析页面结构')

  state = reduceWorkspaceAgentEvent(state, event('tool_start', {
    id: 'file-start',
    text: '正在修改 styles.css',
    payload: {
      streamId: 'patch-a',
      itemType: 'fileChange',
      source: 'APP_SERVER',
      phase: 'started',
      paths: ['styles.css'],
    },
  }), 3_100)
  expect(selectWorkspaceAgentStatus(state, 3_110)).toMatchObject({ mode: 'file', label: '正在修改 styles.css' })

  state = reduceWorkspaceAgentEvent(state, event('tool_complete', {
    id: 'file-complete',
    text: '已更新 styles.css',
    payload: {
      streamId: 'patch-a',
      itemType: 'fileChange',
      source: 'APP_SERVER',
      phase: 'completed',
      paths: ['styles.css'],
    },
  }), 3_200)
  expect(selectWorkspaceAgentStatus(state, 3_210)?.label).toBe('已更新 styles.css')
  expect(selectWorkspaceAgentStatus(state, 8_300)?.label).toBe('正在分析页面结构')
})

test('non-file tools stay out of file activities and filesystem duplicate is suppressed', () => {
  let state = createWorkspaceAgentState(true, baseAt)
  state = reduceWorkspaceAgentEvent(state, event('tool_start', {
    id: 'search-start',
    text: '正在搜索',
    payload: { streamId: 'search-a', itemType: 'webSearch' },
  }), 4_000)
  expect(state.fileActivities.size).toBe(0)
  expect(state.toolActivities.size).toBe(1)

  state = reduceWorkspaceAgentEvent(state, event('tool_complete', {
    id: 'patch-complete',
    payload: {
      streamId: 'patch-b',
      itemType: 'fileChange',
      source: 'APP_SERVER',
      phase: 'completed',
      paths: ['index.html'],
    },
  }), 4_100)
  const beforeFilesystem = state.fileActivities.size
  state = reduceWorkspaceAgentEvent(state, event('file_activity', {
    id: 'filesystem-observed',
    payload: {
      source: 'FILESYSTEM',
      phase: 'observed',
      paths: ['index.html'],
    },
  }), 4_200)
  expect(state.fileActivities.size).toBe(beforeFilesystem)
})

test('command bubbles use the agreed single and plural labels', () => {
  let state = createWorkspaceAgentState(true, baseAt)
  state = reduceWorkspaceAgentEvent(state, event('command_start', {
    id: 'command-a-start',
    text: 'npm run build',
    payload: { streamId: 'command-a' },
  }), 5_000)
  state = reduceWorkspaceAgentEvent(state, event('command_complete', {
    id: 'command-a-complete',
    text: 'npm run build',
    payload: { streamId: 'command-a', replace: true },
  }), 5_100)
  expect(selectWorkspaceAgentMobileBubbles(state, 'running', 5_110).some((item) => item.text === '已运行了命令')).toBe(true)

  state = reduceWorkspaceAgentEvent(state, event('command_complete', {
    id: 'command-b-complete',
    text: 'git diff --check',
    payload: { streamId: 'command-b', replace: true },
  }), 5_200)
  expect(selectWorkspaceAgentMobileBubbles(state, 'running', 5_210).some((item) => item.text === '已运行 2 个命令')).toBe(true)
})

test('stopped clears active work without turning it into a failure', () => {
  let state = createWorkspaceAgentState(true, baseAt)
  state = reduceWorkspaceAgentEvent(state, event('command_start', {
    id: 'command-start',
    text: 'long task',
    payload: { streamId: 'command-a' },
  }), 6_000)
  state = reduceWorkspaceAgentEvent(state, event('stopped', { id: 'stopped-a' }), 6_100)
  expect(state.running).toBe(false)
  expect(state.commands.get('command-a')?.status).toBe('completed')
  expect(selectWorkspaceAgentStatus(state, 6_110)).toBeNull()
})

test('run failure ends the task and keeps its backend reason visible', () => {
  let state = createWorkspaceAgentState(true, baseAt)
  state = reduceWorkspaceAgentEvent(state, event('run_failed', {
    id: 'failed-a',
    text: '工作区容量不足',
  }), 6_500)

  expect(state.running).toBe(false)
  expect(state.terminal).toBe('failed')
  expect(selectWorkspaceAgentStatus(state, 6_510)).toMatchObject({ mode: 'error', label: '工作区容量不足' })
})

test('preview mutations only use completed file batches, filesystem observations and completed images', () => {
  const started = event('tool_start', {
    payload: { streamId: 'patch-a', itemType: 'fileChange', source: 'APP_SERVER', phase: 'started', paths: ['index.html'] },
  })
  const completed = event('tool_complete', {
    payload: { streamId: 'patch-a', itemType: 'fileChange', source: 'APP_SERVER', phase: 'completed', paths: ['index.html'] },
  })
  const observed = event('file_activity', {
    payload: { source: 'FILESYSTEM', phase: 'observed', paths: ['script.js'] },
  })
  const nonFileTool = event('tool_complete', {
    payload: { streamId: 'search-a', itemType: 'webSearch' },
  })
  const image = event('image_complete', {
    payload: { streamId: 'image-a', file: { path: 'assets/generated/result.png' } },
  })

  expect(workspacePreviewMutation(started)).toBeNull()
  expect(workspacePreviewMutation(nonFileTool)).toBeNull()
  expect(workspacePreviewMutation(completed)).toMatchObject({ source: 'APP_SERVER', paths: ['index.html'] })
  expect(workspacePreviewMutation(observed)).toMatchObject({ source: 'FILESYSTEM', paths: ['script.js'] })
  expect(workspacePreviewMutation(image)).toMatchObject({ source: 'IMAGE', paths: ['assets/generated/result.png'] })
})

test('preview refresh waits for the public entry file', () => {
  const vendorOnly = [{
    path: 'assets/vendor/lucide.min.js',
    type: 'file',
    size: 1,
    updated_at: '',
  }]
  const existingEntry = [{
    path: 'index.html',
    type: 'file',
    size: 1,
    updated_at: '',
  }]

  expect(shouldAttemptAiWorkspacePreviewRefresh(vendorOnly, ['assets/vendor/lucide.min.js'])).toBe(false)
  expect(shouldAttemptAiWorkspacePreviewRefresh(vendorOnly, ['index.html'])).toBe(true)
  expect(shouldAttemptAiWorkspacePreviewRefresh(existingEntry, ['styles.css'])).toBe(true)
})

test('preview availability rejects missing or empty entry responses', async () => {
  const missing = JSON.stringify({
    code: 'AI_WORKSPACE_FILE_NOT_FOUND',
    message: '文件不存在',
  })

  expect(classifyAiWorkspacePreviewResponse(200, 'text/plain', missing)).toBe('missing')
  expect(classifyAiWorkspacePreviewResponse(200, 'text/html', '   ')).toBe('missing')
  expect(classifyAiWorkspacePreviewResponse(200, 'text/html', '   ', true)).toBe('ready')
  expect(classifyAiWorkspacePreviewResponse(
    200,
    'text/html',
    '<!doctype html><html><body>ready</body></html>',
  )).toBe('ready')
})

test('file snapshots use array payloads directly and reserve null for an API reload', () => {
  expect(workspacePreviewSnapshotFiles([
    { path: '/index.html', type: 'file', size: 120, updated_at: baseAt },
    { path: 'assets\\logo.png', type: 'file', size: 80, updatedAt: baseAt },
  ])).toEqual([
    { path: 'index.html', type: 'file', size: 120, updated_at: baseAt },
    { path: 'assets/logo.png', type: 'file', size: 80, updated_at: baseAt },
  ])
  expect(workspacePreviewSnapshotFiles([])).toEqual([])
  expect(workspacePreviewSnapshotFiles(null)).toBeNull()
})

test('progressive operations reject stale sequences and distinguish generated code from written files', () => {
  let state = createWorkspaceAgentState(true, baseAt)
  state = reduceWorkspaceAgentEvent(state, event('activity_update', {
    payload: {
      runId: 'run-new',
      runStartedAt: baseAt,
      operationId: 'code-a',
      stage: 'GENERATING_CODE',
      status: 'RUNNING',
      paths: ['index.html'],
      text: '已经修改 index.html',
      sequence: 2,
    },
  }), 7_000)
  expect(selectWorkspaceAgentStatus(state, 7_010)?.label).toBe('正在生成 index.html 的修改内容')

  state = reduceWorkspaceAgentEvent(state, event('activity_update', {
    payload: {
      runId: 'run-new',
      operationId: 'code-a',
      stage: 'EDITING_FILES',
      status: 'RUNNING',
      paths: ['stale.css'],
      sequence: 1,
    },
  }), 7_020)
  expect(selectWorkspaceAgentStatus(state, 7_030)?.label).toBe('正在生成 index.html 的修改内容')

  state = reduceWorkspaceAgentEvent(state, event('activity_update', {
    payload: {
      runId: 'run-new',
      operationId: 'code-a',
      stage: 'EDITING_FILES',
      status: 'RUNNING',
      paths: ['index.html'],
      text: '正在写入 index.html',
      sequence: 3,
    },
  }), 7_040)
  expect(selectWorkspaceAgentStatus(state, 7_050)?.label).toBe('正在写入 index.html')
})

test('a completed activity update after run_complete does not restart the finished task', () => {
  let state = createWorkspaceAgentState(false)
  state = reduceWorkspaceAgentEvent(state, event('run_start', {
    payload: { runId: 'run-completed' },
  }), 7_100)
  state = reduceWorkspaceAgentEvent(state, event('activity_update', {
    payload: {
      runId: 'run-completed',
      operationId: 'response-a',
      stage: 'RESPONDING',
      status: 'RUNNING',
      sequence: 29,
    },
  }), 7_110)
  state = reduceWorkspaceAgentEvent(state, event('run_complete', {
    payload: { runId: 'run-completed' },
  }), 7_120)
  state = reduceWorkspaceAgentEvent(state, event('activity_update', {
    payload: {
      runId: 'run-completed',
      operationId: 'response-a',
      stage: 'RESPONDING',
      status: 'COMPLETED',
      sequence: 30,
    },
  }), 7_130)

  expect(state.running).toBe(false)
  expect(state.terminal).toBe('completed')
  expect(selectWorkspaceAgentStatus(state, 7_140)).toBeNull()
})

test('workspace hydration restores queued image counts beside the current concrete operation', () => {
  const state = workspaceAgentReducer(createWorkspaceAgentState(), {
    type: 'hydrate',
    events: [],
    running: true,
    activity: {
      runId: 'run-a',
      runStartedAt: baseAt,
      sequence: 4,
      operations: [{
        operationId: 'validate-a',
        stage: 'VALIDATING',
        status: 'RUNNING',
        paths: ['index.html'],
        text: '正在检查首屏',
        startedAt: baseAt,
        lastActivityAt: baseAt,
        sequence: 4,
      }],
    },
    imageJobs: [
      { jobId: 'image-a', runId: 'run-a', requestId: 'request-a', status: 'RUNNING', targetPath: 'hero.png', path: '', createdAt: baseAt, updatedAt: baseAt },
      { jobId: 'image-b', runId: 'run-a', requestId: 'request-b', status: 'QUEUED', targetPath: 'card.png', path: '', createdAt: baseAt, updatedAt: baseAt },
    ],
  })

  expect(selectWorkspaceAgentStatus(state, 7_100)).toMatchObject({
    label: '正在检查首屏 · 1 张图片生成中 · 1 张图片排队中',
    imageJobs: [
      { id: 'image-a', state: 'generating', label: 'hero.png' },
      { id: 'image-b', state: 'queued', label: 'card.png' },
    ],
  })
})

test('a concrete command start replaces an older preparing-tool status immediately', () => {
  const startedAtMs = new Date(baseAt).getTime()
  let state = createWorkspaceAgentState(true, baseAt)
  state = reduceWorkspaceAgentEvent(state, event('activity_update', {
    payload: {
      runId: 'run-command',
      runStartedAt: baseAt,
      operationId: 'tool-input-a',
      stage: 'GENERATING_TOOL_INPUT',
      status: 'RUNNING',
      lastActivityAt: baseAt,
      sequence: 1,
    },
  }), startedAtMs)
  expect(selectWorkspaceAgentStatus(state, startedAtMs)?.label).toBe('正在准备工具操作')

  state = reduceWorkspaceAgentEvent(state, event('command_start', {
    at: '2026-08-19T08:00:01.000Z',
    text: 'npm run build',
    payload: { streamId: 'command-live' },
  }), startedAtMs + 1_000)

  expect(selectWorkspaceAgentStatus(state, startedAtMs + 1_010)?.label).toBe('正在执行命令')
})

test('newer queued image jobs replace an older preparing-tool status and remain individually visible', () => {
  const imageQueuedAt = '2026-08-19T08:00:02.000Z'
  const state = workspaceAgentReducer(createWorkspaceAgentState(), {
    type: 'hydrate',
    events: [],
    running: true,
    activity: {
      runId: 'run-images',
      runStartedAt: baseAt,
      sequence: 1,
      operations: [{
        operationId: 'tool-input-a',
        stage: 'GENERATING_TOOL_INPUT',
        status: 'RUNNING',
        paths: [],
        text: '',
        startedAt: baseAt,
        lastActivityAt: baseAt,
        sequence: 1,
      }],
    },
    imageJobs: [
      { jobId: 'image-a', runId: 'run-images', requestId: 'request-a', status: 'QUEUED', targetPath: 'first.png', path: '', createdAt: imageQueuedAt, updatedAt: imageQueuedAt },
      { jobId: 'image-b', runId: 'run-images', requestId: 'request-b', status: 'QUEUED', targetPath: 'second.png', path: '', createdAt: imageQueuedAt, updatedAt: imageQueuedAt },
    ],
  })

  expect(selectWorkspaceAgentStatus(state, new Date(imageQueuedAt).getTime() + 10)).toMatchObject({
    label: '2 张图片排队中',
    imageJobs: [
      { id: 'image-a', state: 'queued', label: 'first.png' },
      { id: 'image-b', state: 'queued', label: 'second.png' },
    ],
  })
})

test('per-image queue states remain authoritative over a broader generating-image stage', () => {
  const state = workspaceAgentReducer(createWorkspaceAgentState(), {
    type: 'hydrate',
    events: [],
    running: true,
    activity: {
      run_id: 'run-images',
      status: 'RUNNING',
      sequence: 12,
      last_activity_at: '2026-08-19T08:00:12.000Z',
      operations: [{
        operation_id: 'image-operation',
        type: 'IMAGE',
        status: 'RUNNING',
        stage: 'GENERATING_IMAGE',
        text: '正在生成图片：assets/generated/first.png',
        paths: ['assets/generated/first.png'],
        sequence: 12,
        started_at: '2026-08-19T08:00:11.000Z',
        last_activity_at: '2026-08-19T08:00:12.000Z',
      }],
    },
    imageJobs: [
      {
        jobId: 'job-first',
        requestId: 'request-first',
        runId: 'run-images',
        status: 'QUEUED',
        targetPath: 'assets/generated/first.png',
        updatedAt: '2026-08-19T08:00:11.000Z',
      },
      {
        jobId: 'job-second',
        requestId: 'request-second',
        runId: 'run-images',
        status: 'QUEUED',
        targetPath: 'assets/generated/second.png',
        updatedAt: '2026-08-19T08:00:11.000Z',
      },
    ],
    now: Date.parse('2026-08-19T08:00:12.500Z'),
  })

  expect(selectWorkspaceAgentStatus(state, Date.parse('2026-08-19T08:00:12.600Z'))).toMatchObject({
    label: '2 张图片排队中',
    imageJobs: [
      { id: 'job-first', state: 'queued' },
      { id: 'job-second', state: 'queued' },
    ],
  })
})

test('progressive preview accepts only relative workspace entries and named preview events', () => {
  expect(trustedWorkspacePreviewEntryPath('index.html')).toBe('index.html')
  expect(trustedWorkspacePreviewEntryPath('pages/home.html')).toBe('pages/home.html')
  expect(trustedWorkspacePreviewEntryPath('../outside.html')).toBe('')
  expect(trustedWorkspacePreviewEntryPath('https://evil.example/index.html')).toBe('')

  expect(workspacePreviewCheckpointFromEvent(event('preview_ready', {
    payload: { runId: 'run-a', entryPath: 'index.html', revision: 1, readyAt: baseAt, fingerprint: 'abc' },
  }))).toMatchObject({ runId: 'run-a', entryPath: 'index.html', revision: 1 })
  expect(workspacePreviewCheckpointFromEvent(event('run_progress', {
    payload: { runId: 'run-a', entryPath: 'index.html', revision: 2 },
  }))).toBeNull()
})
