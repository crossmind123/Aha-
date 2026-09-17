import type { ReactNode } from 'react'

import { UserErrorMeta } from './components/UserErrorMeta'
import { ErrorNotice } from './components/ErrorNotice'
import { normalizeErrorId, toUserError } from './lib/userError'

export type AhaToastKind = 'status' | 'error'
export type AhaToastTone = AhaToastKind
export type AhaToastVariant = 'fixed' | 'inline'

export function AhaToast({
  children,
  error,
  errorId,
  kind = 'status',
  variant = 'fixed',
  actions,
}: {
  children?: ReactNode
  error?: unknown
  errorId?: string | null
  kind?: AhaToastKind
  variant?: AhaToastVariant
  actions?: ReactNode
}) {
  const normalizedError = error === undefined || error === null ? null : toUserError(error)
  const safeErrorId = normalizeErrorId(normalizedError?.errorId ?? errorId)
  const content = normalizedError?.message ?? (
    kind === 'error' && typeof children === 'string'
      ? toUserError(children).message
      : children
  )

  if (kind === 'error') {
    return <ErrorNotice errorId={safeErrorId} actions={actions} resetKey={`${String(content)}:${safeErrorId ?? ''}`}>{content}</ErrorNotice>
  }

  return (
    <div
      className={`aha-toast is-${kind} is-${variant}${safeErrorId ? ' has-error-id' : ''}`}
      role="status"
      aria-live="polite"
    >
      <span className="aha-toast-message">{content}</span>
      <UserErrorMeta errorId={safeErrorId} className="aha-toast-error-meta" />
    </div>
  )
}
