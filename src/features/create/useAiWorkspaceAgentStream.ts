import { useCallback, useEffect, useRef, useState } from 'react'
import { streamAiWorkspace, type AiWorkspaceEvent } from '../../lib/aiWorkspaceApi'

const storagePrefix = 'aha:ai-workspace-last-event-id:'

function storageKey(workspaceId: string) {
  return `${storagePrefix}${encodeURIComponent(workspaceId)}`
}

function readLastEventId(workspaceId: string) {
  if (!workspaceId || typeof window === 'undefined') return ''
  try {
    return window.localStorage.getItem(storageKey(workspaceId)) || ''
  } catch {
    return ''
  }
}

export function rememberAiWorkspaceLastEventId(workspaceId: string, eventId: string) {
  if (!workspaceId || !eventId || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(storageKey(workspaceId), eventId)
  } catch {
    // Resume storage is best-effort; the stream remains usable without it.
  }
}

function clearLastEventId(workspaceId: string) {
  if (!workspaceId || typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(storageKey(workspaceId))
  } catch {
    // The following detail refresh still restores the current workspace state.
  }
}

function runSafely(callback: () => Promise<void> | void) {
  void Promise.resolve(callback()).catch(() => undefined)
}

function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === 'AbortError'
}

type ConnectionWaiter = {
  workspaceId: string
  resolve: (connected: boolean) => void
  timer: number
}

export function useAiWorkspaceAgentStream({
  workspaceId,
  enabled,
  running,
  onEvent,
  onReset,
  onFallbackPoll,
  onConnectionLost,
}: {
  workspaceId: string
  enabled: boolean
  running: boolean
  onEvent: (event: AiWorkspaceEvent) => void
  onReset: () => Promise<void> | void
  onFallbackPoll: () => Promise<void> | void
  onConnectionLost?: () => void
}) {
  const [connected, setConnected] = useState(false)
  const [disconnectedAt, setDisconnectedAt] = useState<number | null>(null)
  const connectedRef = useRef(false)
  const connectedWorkspaceIdRef = useRef('')
  const workspaceIdRef = useRef(workspaceId)
  const runningRef = useRef(running)
  const callbacksRef = useRef({ onEvent, onReset, onFallbackPoll, onConnectionLost })
  const waitersRef = useRef<ConnectionWaiter[]>([])

  runningRef.current = running
  workspaceIdRef.current = workspaceId
  callbacksRef.current = { onEvent, onReset, onFallbackPoll, onConnectionLost }

  const settleWaiters = useCallback((value: boolean, targetWorkspaceId = '') => {
    const settled = targetWorkspaceId
      ? waitersRef.current.filter((waiter) => waiter.workspaceId === targetWorkspaceId)
      : waitersRef.current
    waitersRef.current = targetWorkspaceId
      ? waitersRef.current.filter((waiter) => waiter.workspaceId !== targetWorkspaceId)
      : []
    settled.forEach((waiter) => {
      window.clearTimeout(waiter.timer)
      waiter.resolve(value)
    })
  }, [])

  const updateConnection = useCallback((nextConnected: boolean, targetWorkspaceId = workspaceIdRef.current) => {
    connectedRef.current = nextConnected
    connectedWorkspaceIdRef.current = nextConnected ? targetWorkspaceId : ''
    setConnected(nextConnected)
    if (nextConnected) {
      setDisconnectedAt(null)
      settleWaiters(true, targetWorkspaceId)
      return
    }
    setDisconnectedAt((current) => current ?? Date.now())
  }, [settleWaiters])

  const waitUntilConnected = useCallback((timeoutMs = 5_000, targetWorkspaceId = workspaceIdRef.current) => {
    if (!targetWorkspaceId) return Promise.resolve(false)
    if (connectedRef.current && connectedWorkspaceIdRef.current === targetWorkspaceId) return Promise.resolve(true)
    return new Promise<boolean>((resolve) => {
      const waiter: ConnectionWaiter = {
        workspaceId: targetWorkspaceId,
        resolve,
        timer: window.setTimeout(() => {
          waitersRef.current = waitersRef.current.filter((item) => item !== waiter)
          resolve(false)
        }, timeoutMs),
      }
      waitersRef.current.push(waiter)
    })
  }, [])

  useEffect(() => {
    if (!workspaceId || !enabled) {
      connectedRef.current = false
      connectedWorkspaceIdRef.current = ''
      setConnected(false)
      setDisconnectedAt(null)
      if (workspaceId) settleWaiters(false, workspaceId)
      return undefined
    }

    let disposed = false
    let reconnectTimer: number | null = null
    let controller: AbortController | null = null

    const connect = () => {
      if (disposed) return
      controller?.abort()
      controller = new AbortController()
      const signal = controller.signal
      streamAiWorkspace(
        workspaceId,
        (event) => callbacksRef.current.onEvent(event),
        {
          lastEventId: readLastEventId(workspaceId),
          onEventId: (eventId) => rememberAiWorkspaceLastEventId(workspaceId, eventId),
          onStatus: (status) => {
            if (disposed) return
            if (status === 'connected') updateConnection(true, workspaceId)
            else {
              updateConnection(false, workspaceId)
              callbacksRef.current.onConnectionLost?.()
            }
          },
          onSpecialEvent: (event) => {
            if (disposed) return
            if (event === 'heartbeat') {
              updateConnection(true, workspaceId)
              return
            }
            clearLastEventId(workspaceId)
            runSafely(callbacksRef.current.onReset)
          },
        },
        signal,
      )
        .catch((error) => {
          if (disposed || signal.aborted || isAbortError(error)) return
          updateConnection(false, workspaceId)
        })
        .finally(() => {
          if (disposed || signal.aborted) return
          reconnectTimer = window.setTimeout(connect, 1_500)
        })
    }

    connect()
    return () => {
      disposed = true
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer)
      controller?.abort()
      connectedRef.current = false
      if (connectedWorkspaceIdRef.current === workspaceId) connectedWorkspaceIdRef.current = ''
      settleWaiters(false, workspaceId)
    }
  }, [enabled, settleWaiters, updateConnection, workspaceId])

  useEffect(() => {
    if (!workspaceId || !enabled || connected || !running || !disconnectedAt) return undefined
    const delay = Math.max(0, 5_000 - (Date.now() - disconnectedAt))
    let pollTimer: number | null = null
    const startTimer = window.setTimeout(() => {
      if (connectedRef.current || !runningRef.current) return
      runSafely(callbacksRef.current.onFallbackPoll)
      pollTimer = window.setInterval(() => {
        if (connectedRef.current || !runningRef.current) return
        runSafely(callbacksRef.current.onFallbackPoll)
      }, 4_000)
    }, delay)
    return () => {
      window.clearTimeout(startTimer)
      if (pollTimer !== null) window.clearInterval(pollTimer)
    }
  }, [connected, disconnectedAt, enabled, running, workspaceId])

  useEffect(() => () => settleWaiters(false), [settleWaiters])

  return { connected, disconnectedAt, waitUntilConnected }
}
