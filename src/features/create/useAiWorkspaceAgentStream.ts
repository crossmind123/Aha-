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
  const runningRef = useRef(running)
  const callbacksRef = useRef({ onEvent, onReset, onFallbackPoll, onConnectionLost })
  const waitersRef = useRef<ConnectionWaiter[]>([])

  runningRef.current = running
  callbacksRef.current = { onEvent, onReset, onFallbackPoll, onConnectionLost }

  const settleWaiters = useCallback((value: boolean) => {
    waitersRef.current.splice(0).forEach((waiter) => {
      window.clearTimeout(waiter.timer)
      waiter.resolve(value)
    })
  }, [])

  const updateConnection = useCallback((nextConnected: boolean) => {
    connectedRef.current = nextConnected
    setConnected(nextConnected)
    if (nextConnected) {
      setDisconnectedAt(null)
      settleWaiters(true)
      return
    }
    setDisconnectedAt((current) => current ?? Date.now())
  }, [settleWaiters])

  const waitUntilConnected = useCallback((timeoutMs = 5_000) => {
    if (connectedRef.current) return Promise.resolve(true)
    return new Promise<boolean>((resolve) => {
      const waiter: ConnectionWaiter = {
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
      setConnected(false)
      setDisconnectedAt(null)
      settleWaiters(false)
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
            if (status === 'connected') updateConnection(true)
            else {
              updateConnection(false)
              callbacksRef.current.onConnectionLost?.()
            }
          },
          onSpecialEvent: (event) => {
            if (disposed) return
            if (event === 'heartbeat') {
              updateConnection(true)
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
          updateConnection(false)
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
      settleWaiters(false)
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
