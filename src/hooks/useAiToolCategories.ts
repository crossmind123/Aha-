import { useCallback, useEffect, useState } from 'react'
import { fetchAiToolCategories, type AiToolCategoryOption } from '../lib/aiToolCategoriesApi'
import { toUserError, type UserError } from '../lib/userError'

export function useAiToolCategories() {
  const [categories, setCategories] = useState<AiToolCategoryOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | UserError>('')
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    fetchAiToolCategories({ fresh: retryKey > 0 })
      .then((items) => {
        if (alive) setCategories(items)
      })
      .catch((reason) => {
        if (alive) setError(toUserError(reason, '分类目录读取失败，请稍后重试'))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [retryKey])

  const retry = useCallback(() => setRetryKey((current) => current + 1), [])
  return { categories, loading, error, retry }
}
