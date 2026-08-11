import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'

const VIEWPORT_GAP = 12

type Position = {
  x: number
  y: number
}

type DragState = Position & {
  pointerId: number
}

function viewportBounds() {
  const viewport = window.visualViewport
  return {
    left: viewport?.offsetLeft ?? 0,
    top: viewport?.offsetTop ?? 0,
    width: viewport?.width ?? window.innerWidth,
    height: viewport?.height ?? window.innerHeight,
  }
}

function keepInsideViewport(position: Position, element: HTMLElement): Position {
  const viewport = viewportBounds()
  const rect = element.getBoundingClientRect()
  const minX = viewport.left + VIEWPORT_GAP
  const minY = viewport.top + VIEWPORT_GAP
  const maxX = Math.max(minX, viewport.left + viewport.width - rect.width - VIEWPORT_GAP)
  const maxY = Math.max(minY, viewport.top + viewport.height - rect.height - VIEWPORT_GAP)

  return {
    x: Math.min(Math.max(position.x, minX), maxX),
    y: Math.min(Math.max(position.y, minY), maxY),
  }
}

export function DraggableFullscreenExit({ onExit }: { onExit: () => void }) {
  const controlRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | null>(null)
  const [position, setPosition] = useState<Position | null>(null)

  useEffect(() => {
    const element = controlRef.current
    if (!element) return undefined

    const placeInsideViewport = () => {
      const rect = element.getBoundingClientRect()
      const viewport = viewportBounds()
      const defaultPosition = {
        x: viewport.left + viewport.width - rect.width - VIEWPORT_GAP,
        y: Math.max(rect.top, viewport.top + VIEWPORT_GAP),
      }
      setPosition((current) => keepInsideViewport(current ?? defaultPosition, element))
    }

    const frame = window.requestAnimationFrame(placeInsideViewport)
    window.addEventListener('resize', placeInsideViewport)
    window.visualViewport?.addEventListener('resize', placeInsideViewport)
    window.visualViewport?.addEventListener('scroll', placeInsideViewport)

    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', placeInsideViewport)
      window.visualViewport?.removeEventListener('resize', placeInsideViewport)
      window.visualViewport?.removeEventListener('scroll', placeInsideViewport)
    }
  }, [])

  function startDragging(event: PointerEvent<HTMLButtonElement>) {
    const element = controlRef.current
    if (!element || event.button !== 0) return

    const rect = element.getBoundingClientRect()
    dragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    event.preventDefault()
  }

  function drag(event: PointerEvent<HTMLButtonElement>) {
    const activeDrag = dragRef.current
    if (!activeDrag || activeDrag.pointerId !== event.pointerId) return

    setPosition({
      x: event.clientX - activeDrag.x,
      y: event.clientY - activeDrag.y,
    })
  }

  function finishDragging(event: PointerEvent<HTMLButtonElement>) {
    const activeDrag = dragRef.current
    const element = controlRef.current
    if (!activeDrag || activeDrag.pointerId !== event.pointerId || !element) return

    dragRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    const rect = element.getBoundingClientRect()
    setPosition(keepInsideViewport({ x: rect.left, y: rect.top }, element))
  }

  const style: CSSProperties | undefined = position
    ? { left: position.x, right: 'auto', top: position.y }
    : undefined

  return (
    <div ref={controlRef} className="aha-work-fullscreen-floating-control" style={style}>
      <button
        className="aha-work-fullscreen-drag-handle"
        type="button"
        aria-label="拖动退出全屏按钮"
        onPointerDown={startDragging}
        onPointerMove={drag}
        onPointerUp={finishDragging}
        onPointerCancel={finishDragging}
      >
        <span className="aha-nine-dot-grid" aria-hidden="true">
          {Array.from({ length: 9 }, (_, index) => <i key={index} />)}
        </span>
      </button>
      <span className="aha-work-fullscreen-control-divider" aria-hidden="true" />
      <button className="aha-work-fullscreen-exit-action" type="button" onClick={onExit}>
        退出全屏
      </button>
    </div>
  )
}
