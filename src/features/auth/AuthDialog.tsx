import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { AuthPage, type AuthView } from '../../AccountPages'
import './AuthDialog.css'

export function AuthDialog({
  open,
  initialView = 'login',
  successFallback,
  onClose,
  onSuccess,
}: {
  open: boolean
  initialView?: AuthView
  successFallback: string
  onClose: () => void
  onSuccess: (returnTo: string) => void | Promise<void>
}) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!open) return undefined
    const previousOverflow = document.body.style.overflow
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      onClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus()
    }
  }, [onClose, open])

  if (!open) return null

  return createPortal(
    <div
      className="auth-dialog-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="auth-dialog-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          ref={closeButtonRef}
          className="auth-dialog-close"
          type="button"
          aria-label="关闭登录弹窗"
          onClick={onClose}
        >
          <X size={19} />
        </button>
        <AuthPage
          initialView={initialView}
          modal
          successFallback={successFallback}
          onSuccess={onSuccess}
        />
      </section>
    </div>,
    document.body,
  )
}
