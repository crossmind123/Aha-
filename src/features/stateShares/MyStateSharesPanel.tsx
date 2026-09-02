import { useCallback, useEffect, useState } from 'react'
import { Copy, ExternalLink, Loader2, Share2, Trash2 } from 'lucide-react'
import { deleteToolStateShare, fetchMyToolStateShares, type ToolStateShare } from '../../lib/toolStateShareApi'
import { toUserError } from '../../lib/userError'
import { UserErrorMeta } from '../../components/UserErrorMeta'

const PAGE_SIZE = 20

function dateLabel(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function MyStateSharesPanel() {
  const [items, setItems] = useState<ToolStateShare[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [nextPage, setNextPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState<unknown>('')
  const [busyId, setBusyId] = useState('')
  const [copiedId, setCopiedId] = useState('')

  const load = useCallback((page = 0, append = false) => {
    if (append) setLoadingMore(true)
    else setLoading(true)
    setError('')
    fetchMyToolStateShares({ page, size: PAGE_SIZE })
      .then((result) => {
        setItems((current) => append
          ? [...current, ...result.items.filter((item) => !current.some((existing) => existing.shareId === item.shareId))]
          : result.items)
        setHasMore(result.has_next)
        setNextPage(page + 1)
      })
      .catch(setError)
      .finally(() => {
        setLoading(false)
        setLoadingMore(false)
      })
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function copyShare(item: ToolStateShare) {
    const link = item.shareUrl || item.workUrl || item.directUrl
    if (!link || busyId) return
    setBusyId(item.shareId)
    try {
      await navigator.clipboard.writeText(new URL(link, window.location.origin).href)
      setCopiedId(item.shareId)
      window.setTimeout(() => setCopiedId((current) => current === item.shareId ? '' : current), 1800)
    } catch (reason) {
      setError(reason)
    } finally {
      setBusyId('')
    }
  }

  async function removeShare(item: ToolStateShare) {
    if (busyId || !window.confirm('删除后，已有分享链接将无法继续访问。确定删除吗？')) return
    setBusyId(item.shareId)
    try {
      await deleteToolStateShare(item.shareId)
      setItems((current) => current.filter((share) => share.shareId !== item.shareId))
    } catch (reason) {
      setError(reason)
    } finally {
      setBusyId('')
    }
  }

  const normalizedError = error ? toUserError(error, '我的分享读取失败，请稍后重试') : null

  return (
    <section className="my-state-shares" aria-label="我的分享">
      <header>
        <div><Share2 size={20} /><span><strong>我的分享</strong><small>应用内导出的固定版本</small></span></div>
      </header>
      {normalizedError ? (
        <div className="my-state-shares-error">
          <span>{normalizedError.message}</span>
          <UserErrorMeta errorId={normalizedError.errorId} />
          <button type="button" onClick={() => load()}>重试</button>
        </div>
      ) : null}
      {loading ? <p className="my-state-shares-state"><Loader2 size={18} /> 正在读取分享</p> : null}
      {!loading && !items.length ? <p className="my-state-shares-state">还没有创建过应用状态分享。</p> : null}
      <div className="my-state-shares-grid">
        {items.map((item) => {
          const primaryUrl = item.shareUrl || item.workUrl
          return (
            <article key={item.shareId}>
              <div className="my-state-share-cover">
                {item.coverUrl ? <img src={item.coverUrl} alt="" loading="lazy" /> : <Share2 size={28} />}
              </div>
              <div className="my-state-share-copy">
                <strong>{item.title}</strong>
                <time dateTime={item.createdAt ?? undefined}>{dateLabel(item.createdAt)}</time>
              </div>
              <footer>
                <button type="button" disabled={!primaryUrl || Boolean(busyId)} onClick={() => void copyShare(item)}>
                  <Copy size={15} /> {copiedId === item.shareId ? '已复制' : '复制链接'}
                </button>
                {item.directUrl ? (
                  <a href={item.directUrl} target="_blank" rel="noreferrer"><ExternalLink size={15} /> 直达</a>
                ) : null}
                <button className="is-danger" type="button" disabled={Boolean(busyId)} onClick={() => void removeShare(item)}>
                  <Trash2 size={15} /> 删除
                </button>
              </footer>
            </article>
          )
        })}
      </div>
      {hasMore ? (
        <button className="my-state-shares-more" type="button" disabled={loadingMore} onClick={() => load(nextPage, true)}>
          {loadingMore ? '正在加载' : '加载更多'}
        </button>
      ) : null}
    </section>
  )
}
