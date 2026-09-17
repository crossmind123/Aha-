import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CircleAlert, X } from 'lucide-react'
import { UserErrorMeta } from './UserErrorMeta'
import './error-notice.css'

let hostUsers = 0

export function ErrorNotice({ children, errorId, actions, resetKey }: {
  children: ReactNode
  errorId?: string | null
  actions?: ReactNode
  resetKey: string
}) {
  const [host, setHost] = useState<HTMLElement | null>(null)
  const [dismissed, setDismissed] = useState<string | null>(null)

  useEffect(() => {
    let element = document.getElementById('aha-error-stack')
    if (!element) {
      element = document.createElement('div')
      element.id = 'aha-error-stack'
      element.className = 'aha-error-stack'
      document.body.appendChild(element)
    }
    hostUsers += 1
    setHost(element)
    return () => {
      hostUsers -= 1
      if (hostUsers === 0) element.remove()
    }
  }, [])

  if (!host || dismissed === resetKey) return null
  return createPortal(
    <div className="aha-error-pill" role="alert" aria-live="assertive" aria-atomic="true" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}>
      <CircleAlert className="aha-error-pill-icon" size={20} aria-hidden="true" />
      <div className="aha-error-pill-content">
        <span className="aha-error-pill-message">{children}</span>
        <UserErrorMeta errorId={errorId} />
      </div>
      {actions ? <div className="aha-error-pill-actions">{actions}</div> : null}
      <button className="aha-error-pill-close" type="button" aria-label="关闭错误提示" onClick={() => setDismissed(resetKey)}>
        <X size={17} aria-hidden="true" />
      </button>
    </div>, host,
  )
}
