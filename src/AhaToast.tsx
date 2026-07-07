import type { ReactNode } from 'react'

export type AhaToastKind = 'status' | 'error'
export type AhaToastTone = AhaToastKind
export type AhaToastVariant = 'fixed' | 'inline'

export function AhaToast({
  children,
  kind = 'status',
  variant = 'fixed',
}: {
  children: ReactNode
  kind?: AhaToastKind
  variant?: AhaToastVariant
}) {
  return (
    <div
      className={`aha-toast is-${kind} is-${variant}`}
      role={kind === 'error' ? 'alert' : 'status'}
      aria-live="polite"
    >
      {children}
    </div>
  )
}
