import { useCallback, useEffect, useRef, useState } from 'react'
import type { AiWorkspaceEvent, AiWorkspaceFile } from '../../lib/aiWorkspaceApi'
import { toUserError } from '../../lib/userError'
import { workspaceAgentStreamId, workspaceFileActivityFromEvent } from './aiWorkspaceAgentState'

const incrementalDebounceMs = 300
const terminalSnapshotWaitMs = 1_500
const duplicatePathWindowMs = 3_000

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function cleanPath(value: string) {
  return value.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+/g, '/').trim()
}

export function workspacePreviewSnapshotFiles(payload: unknown): AiWorkspaceFile[] | null {
  if (!Array.isArray(payload)) return null
  return payload.flatMap((item) => {
    if (!isRecord(item) || typeof item.path !== 'string') return []
    const path = cleanPath(item.path)
    if (!path) return []
    return [{
      path,
      type: typeof item.type === 'string' ? item.type : 'file',
      size: typeof item.size === 'number' && Number.isFinite(item.size) ? item.size : 0,
      updated_at: typeof item.updated_at === 'string'
        ? item.updated_at
        : typeof item.updatedAt === 'string'
          ? item.updatedAt
          : '',
    } satisfies AiWorkspaceFile]
  })
}

export function shouldAttemptAiWorkspacePreviewRefresh(
  files: AiWorkspaceFile[],
  changedPaths: string[],
) {
  const hasEntry = files.some((file) => file.type === 'file' && cleanPath(file.path) === 'index.html')
  if (hasEntry) return true
  return changedPaths.some((path) => cleanPath(path) === 'index.html')
}

export function workspacePreviewMutation(event: AiWorkspaceEvent) {
  const fileActivity = workspaceFileActivityFromEvent(event)
  if (fileActivity) {
    const completed = fileActivity.source === 'APP_SERVER' && fileActivity.phase === 'completed'
    const observed = fileActivity.source === 'FILESYSTEM' && fileActivity.phase === 'observed'
    if (!completed && !observed) return null
    return {
      key: fileActivity.streamId ? `file-stream:${fileActivity.streamId}` : `file-paths:${fileActivity.paths.join('|')}`,
      source: fileActivity.source,
      paths: fileActivity.paths,
    }
  }
  if (event.type !== 'image_complete') return null
  const payload = isRecord(event.payload) ? event.payload : {}
  const file = isRecord(payload.file) ? payload.file : {}
  const path = cleanPath(typeof file.path === 'string' ? file.path : '')
  return {
    key: workspaceAgentStreamId(event) ? `image-stream:${workspaceAgentStreamId(event)}` : `image-path:${path || event.id || event.at}`,
    source: 'IMAGE' as const,
    paths: path ? [path] : [],
  }
}

export function useAiWorkspacePreviewSync({
  workspaceId,
  onIncrementalRefresh,
  onFinalRefresh,
  onFileSnapshot,
  onError,
}: {
  workspaceId: string
  onIncrementalRefresh: (changedPaths: string[]) => Promise<void>
  onFinalRefresh: (snapshotApplied: boolean) => Promise<void>
  onFileSnapshot: (files: AiWorkspaceFile[] | null) => Promise<void> | void
  onError?: (message: string) => void
}) {
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const callbacksRef = useRef({ onIncrementalRefresh, onFinalRefresh, onFileSnapshot, onError })
  const debounceTimerRef = useRef<number | null>(null)
  const terminalTimerRef = useRef<number | null>(null)
  const refreshInFlightRef = useRef(false)
  const pendingRefreshRef = useRef<{
    mode: 'incremental' | 'final'
    snapshotApplied: boolean
    changedPaths: string[]
  } | null>(null)
  const queuedIncrementalPathsRef = useRef(new Set<string>())
  const seenMutationsRef = useRef(new Map<string, number>())
  const appCompletedPathsRef = useRef(new Map<string, number>())
  const workspaceGenerationRef = useRef(0)

  callbacksRef.current = { onIncrementalRefresh, onFinalRefresh, onFileSnapshot, onError }

  const clearTimer = (timerRef: { current: number | null }) => {
    if (timerRef.current === null) return
    window.clearTimeout(timerRef.current)
    timerRef.current = null
  }

  const reportError = useCallback((reason: unknown) => {
    const message = toUserError(reason, '预览更新失败，请稍后重试').message
    setError('预览更新失败')
    callbacksRef.current.onError?.(message)
  }, [])

  const runRefresh = useCallback(async (
    mode: 'incremental' | 'final',
    snapshotApplied = false,
    changedPaths: string[] = [],
  ) => {
    if (refreshInFlightRef.current) {
      const pending = pendingRefreshRef.current
      if (mode === 'final' || pending?.mode !== 'final') {
        pendingRefreshRef.current = {
          mode,
          snapshotApplied: snapshotApplied || Boolean(pending?.snapshotApplied),
          changedPaths: mode === 'incremental'
            ? [...new Set([...(pending?.changedPaths ?? []), ...changedPaths])]
            : [],
        }
      }
      return
    }
    const generation = workspaceGenerationRef.current
    refreshInFlightRef.current = true
    setRefreshing(true)
    setError('')
    try {
      if (mode === 'final') await callbacksRef.current.onFinalRefresh(snapshotApplied)
      else await callbacksRef.current.onIncrementalRefresh(changedPaths)
    } catch (reason) {
      if (generation === workspaceGenerationRef.current) reportError(reason)
    } finally {
      if (generation !== workspaceGenerationRef.current) return
      refreshInFlightRef.current = false
      setRefreshing(false)
      const pending = pendingRefreshRef.current
      pendingRefreshRef.current = null
      if (pending) void runRefresh(pending.mode, pending.snapshotApplied, pending.changedPaths)
    }
  }, [reportError])

  const queueIncrementalRefresh = useCallback((changedPaths: string[]) => {
    changedPaths.map(cleanPath).filter(Boolean).forEach((path) => queuedIncrementalPathsRef.current.add(path))
    clearTimer(debounceTimerRef)
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null
      const queuedPaths = [...queuedIncrementalPathsRef.current]
      queuedIncrementalPathsRef.current.clear()
      void runRefresh('incremental', false, queuedPaths)
    }, incrementalDebounceMs)
  }, [runRefresh])

  const handleEvent = useCallback((event: AiWorkspaceEvent) => {
    const now = Date.now()
    const generation = workspaceGenerationRef.current
    const mutation = workspacePreviewMutation(event)
    if (mutation) {
      seenMutationsRef.current.forEach((seenAt, key) => {
        if (now - seenAt > 60_000) seenMutationsRef.current.delete(key)
      })
      appCompletedPathsRef.current.forEach((seenAt, path) => {
        if (now - seenAt > duplicatePathWindowMs) appCompletedPathsRef.current.delete(path)
      })
      const duplicateFilesystem = mutation.source === 'FILESYSTEM'
        && mutation.paths.length > 0
        && mutation.paths.every((path) => appCompletedPathsRef.current.has(path))
      const mutationSeenAt = seenMutationsRef.current.get(mutation.key)
      const mutationWindowMs = mutation.key.includes('-stream:') ? 60_000 : duplicatePathWindowMs
      const duplicateMutation = mutationSeenAt !== undefined && now - mutationSeenAt <= mutationWindowMs
      if (!duplicateFilesystem && !duplicateMutation) {
        seenMutationsRef.current.set(mutation.key, now)
        if (mutation.source === 'APP_SERVER') mutation.paths.forEach((path) => appCompletedPathsRef.current.set(path, now))
        queueIncrementalRefresh(mutation.paths)
      }
    }

    if (event.type === 'file_snapshot') {
      clearTimer(terminalTimerRef)
      clearTimer(debounceTimerRef)
      const files = workspacePreviewSnapshotFiles(event.payload)
      void Promise.resolve(callbacksRef.current.onFileSnapshot(files))
        .then(() => {
          if (generation === workspaceGenerationRef.current) return runRefresh('final', true)
          return undefined
        })
        .catch((reason) => {
          if (generation === workspaceGenerationRef.current) reportError(reason)
        })
      return
    }

    if (event.type === 'run_complete' || event.type === 'run_failed' || event.type === 'stopped') {
      clearTimer(terminalTimerRef)
      terminalTimerRef.current = window.setTimeout(() => {
        terminalTimerRef.current = null
        void runRefresh('final')
      }, terminalSnapshotWaitMs)
    }
  }, [queueIncrementalRefresh, reportError, runRefresh])

  useEffect(() => {
    workspaceGenerationRef.current += 1
    clearTimer(debounceTimerRef)
    clearTimer(terminalTimerRef)
    refreshInFlightRef.current = false
    pendingRefreshRef.current = null
    queuedIncrementalPathsRef.current.clear()
    seenMutationsRef.current.clear()
    appCompletedPathsRef.current.clear()
    setRefreshing(false)
    setError('')
  }, [workspaceId])

  useEffect(() => () => {
    clearTimer(debounceTimerRef)
    clearTimer(terminalTimerRef)
    queuedIncrementalPathsRef.current.clear()
  }, [])

  return { handleEvent, refreshing, error }
}
