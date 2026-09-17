import { useCallback, useState } from 'react'
import type { AhaToastKind } from '../AhaToast'
import type { UserError } from '../lib/userError'

export function useFeedbackMessage<T extends string | UserError = string>(initial: T | (() => T) | '' = '') {
  const [state, setState] = useState<{ message: T | ''; kind: AhaToastKind }>(() => ({ message: typeof initial === 'function' ? initial() : initial, kind: 'error' }))
  const setMessage = useCallback((message: T | '', kind: AhaToastKind = 'error') => {
    setState({ message, kind })
  }, [])
  return [state, setMessage] as const
}
