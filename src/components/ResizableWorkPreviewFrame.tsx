import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react'

import type { WorkPreviewViewport } from './WorkPreviewViewportControls'

type ResizeDirection = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw'

type FrameSize = {
  width: number
  height: number
}

type ResizableWorkPreviewFrameProps = {
  viewport: WorkPreviewViewport
  className?: string
  children: ReactNode
}

const RESIZE_DIRECTIONS: ResizeDirection[] = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(Math.max(value, minimum), maximum)
}

export function ResizableWorkPreviewFrame({
  viewport,
  className = '',
  children,
}: ResizableWorkPreviewFrameProps) {
  const frameRef = useRef<HTMLDivElement | null>(null)
  const cleanupDragRef = useRef<(() => void) | null>(null)
  const [size, setSize] = useState<FrameSize | null>(null)
  const [resizing, setResizing] = useState(false)
  const resizable = viewport !== 'desktop'

  useEffect(() => {
    cleanupDragRef.current?.()
    cleanupDragRef.current = null
    setSize(null)
    setResizing(false)
  }, [viewport])

  useEffect(() => () => cleanupDragRef.current?.(), [])

  function beginResize(direction: ResizeDirection, event: ReactPointerEvent<HTMLSpanElement>) {
    if (!resizable || event.button !== 0) return

    const frame = frameRef.current
    const preview = frame?.parentElement
    if (!frame || !preview) return

    event.preventDefault()
    const handle = event.currentTarget
    const frameRect = frame.getBoundingClientRect()
    const previewRect = preview.getBoundingClientRect()
    const maximumWidth = Math.max(220, previewRect.width - 48)
    const maximumHeight = Math.max(180, previewRect.height - 48)
    const minimumWidth = Math.min(260, maximumWidth)
    const minimumHeight = Math.min(220, maximumHeight)
    const startX = event.clientX
    const startY = event.clientY
    const startWidth = frameRect.width
    const startHeight = frameRect.height
    const previousCursor = document.body.style.cursor
    const previousUserSelect = document.body.style.userSelect
    const cursor = getComputedStyle(handle).cursor

    setSize({ width: startWidth, height: startHeight })
    setResizing(true)
    document.body.style.cursor = cursor
    document.body.style.userSelect = 'none'
    handle.setPointerCapture(event.pointerId)

    const handlePointerMove = (pointerEvent: PointerEvent) => {
      const horizontalDelta = direction.includes('e')
        ? (pointerEvent.clientX - startX) * 2
        : direction.includes('w')
          ? (startX - pointerEvent.clientX) * 2
          : 0
      const verticalDelta = direction.includes('s')
        ? (pointerEvent.clientY - startY) * 2
        : direction.includes('n')
          ? (startY - pointerEvent.clientY) * 2
          : 0

      setSize({
        width: clamp(startWidth + horizontalDelta, minimumWidth, maximumWidth),
        height: clamp(startHeight + verticalDelta, minimumHeight, maximumHeight),
      })
    }

    const cleanup = () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', cleanup)
      window.removeEventListener('pointercancel', cleanup)
      document.body.style.cursor = previousCursor
      document.body.style.userSelect = previousUserSelect
      setResizing(false)
      cleanupDragRef.current = null
    }

    cleanupDragRef.current?.()
    cleanupDragRef.current = cleanup
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', cleanup, { once: true })
    window.addEventListener('pointercancel', cleanup, { once: true })
  }

  const frameStyle: CSSProperties | undefined = size
    ? { width: `${size.width}px`, height: `${size.height}px` }
    : undefined

  return (
    <div
      ref={frameRef}
      className={`${className}${resizable ? ' is-resizable-preview' : ''}${resizing ? ' is-resizing-preview' : ''}`}
      style={frameStyle}
    >
      {children}
      {resizable
        ? RESIZE_DIRECTIONS.map((direction) => (
            <span
              key={direction}
              className={`aha-work-preview-resize-handle is-${direction}`}
              aria-hidden="true"
              onPointerDown={(event) => beginResize(direction, event)}
            />
          ))
        : null}
    </div>
  )
}
