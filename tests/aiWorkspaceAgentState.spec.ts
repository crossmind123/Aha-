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
