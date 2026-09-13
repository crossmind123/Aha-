import { useCallback, useEffect, useRef } from 'react'
import {
  normalizeAiWorkspacePreviewCheckpoint,
  type AiWorkspacePreviewCheckpoint,
} from '../../lib/workspaceGenerationContracts'
import type { AiWorkspaceEvent } from '../../lib/aiWorkspaceApi'

const previewMergeDelayMs = 500

export function trustedWorkspacePreviewEntryPath(value: string) {
  const normalized = value.replace(/\\/g, '/').replace(/^\.\//, '').trim()
  if (!normalized || normalized.startsWith('/') || normalized.includes('\0') || /[?#]/.test(normalized)) return ''
  const segments = normalized.split('/')
  if (segments.some((segment) => !segment || segment === '.' || segment === '..' || segment.includes(':'))) return ''
  return segments.join('/')
}

export function workspacePreviewCheckpointFromEvent(event: AiWorkspaceEvent) {
  if (event.type !== 'preview_ready' && event.type !== 'preview_updated') return null
  const checkpoint = normalizeAiWorkspacePreviewCheckpoint(event.payload)
  if (!checkpoint) return null
  const entryPath = trustedWorkspacePreviewEntryPath(checkpoint.entryPath)
  return entryPath ? { ...checkpoint, entryPath } : null
}

export function useWorkspaceProgressivePreview({
  workspaceId,
  onRefresh,
}: {
  workspaceId: string
  onRefresh: (checkpoint: AiWorkspacePreviewCheckpoint, canApply: () => boolean) => Promise<boolean>
}) {
  const latestRef = useRef<AiWorkspacePreviewCheckpoint | null>(null)
  const appliedRevisionRef = useRef(0)
  const timerRef = useRef<number | null>(null)
  const generationRef = useRef(0)
  const refreshRef = useRef(onRefresh)
  refreshRef.current = onRefresh

  const clearTimer = useCallback(() => {
    if (timerRef.current === null) return
    window.clearTimeout(timerRef.current)
    timerRef.current = null
  }, [])

  const refreshCheckpoint = useCallback(async (checkpoint: AiWorkspacePreviewCheckpoint) => {
    clearTimer()
    const generation = generationRef.current
    const canApply = () => generation === generationRef.current
      && latestRef.current?.revision === checkpoint.revision
    if (!canApply()) return false
    const applied = await refreshRef.current(checkpoint, canApply)
    if (generation !== generationRef.current) return false
    if (applied && canApply()) {
      appliedRevisionRef.current = Math.max(appliedRevisionRef.current, checkpoint.revision)
      return true
    }
    return false
  }, [clearTimer])

  const scheduleCheckpoint = useCallback((checkpoint: AiWorkspacePreviewCheckpoint, immediate = false) => {
    if (checkpoint.revision <= appliedRevisionRef.current) return
    latestRef.current = checkpoint
    clearTimer()
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      void refreshCheckpoint(checkpoint)
    }, immediate ? 0 : previewMergeDelayMs)
  }, [clearTimer, refreshCheckpoint])

  const hydrate = useCallback((value: unknown) => {
    const checkpoint = normalizeAiWorkspacePreviewCheckpoint(value)
    if (!checkpoint) return
    const entryPath = trustedWorkspacePreviewEntryPath(checkpoint.entryPath)
    if (!entryPath) return
    const normalized = { ...checkpoint, entryPath }
    const latest = latestRef.current
    if (latest && normalized.revision <= latest.revision) return
    scheduleCheckpoint(normalized, true)
  }, [scheduleCheckpoint])

  const handleEvent = useCallback((event: AiWorkspaceEvent) => {
    const checkpoint = workspacePreviewCheckpointFromEvent(event)
    if (!checkpoint) return false
    const latest = latestRef.current
    if (latest && checkpoint.revision <= latest.revision) return true
    scheduleCheckpoint(checkpoint)
    return true
  }, [scheduleCheckpoint])

  useEffect(() => {
    generationRef.current += 1
    clearTimer()
    latestRef.current = null
    appliedRevisionRef.current = 0
  }, [clearTimer, workspaceId])

  useEffect(() => () => clearTimer(), [clearTimer])

  return {
    hydrate,
    handleEvent,
    isControlled: () => Boolean(latestRef.current),
  }
}
