import { useEffect, useState } from 'react'

import { normalizeErrorId } from '../lib/userError'

export function UserErrorMeta({ errorId, className = '' }: { errorId?: string | null; className?: string }) {
  const [copied, setCopied] = useState(false)
  const safeErrorId = normalizeErrorId(errorId)

  useEffect(() => {
    setCopied(false)
  }, [safeErrorId])

  if (!safeErrorId) return null
  const copyValue = safeErrorId

  async function copyErrorId() {
    try {
      await navigator.clipboard.writeText(copyValue)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = copyValue
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      textarea.remove()
    }
    setCopied(true)
  }

  return (
    <span className={`user-error-meta ${className}`.trim()}>
      <span>错误 ID：{safeErrorId}</span>
      <button type="button" onClick={() => void copyErrorId()}>{copied ? '已复制' : '复制'}</button>
    </span>
  )
}
