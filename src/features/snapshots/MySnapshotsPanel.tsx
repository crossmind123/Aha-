import { useCallback, useEffect, useState } from 'react'
import { Copy, ExternalLink, Loader2, Trash2 } from 'lucide-react'
import { deleteToolSnapshot, fetchMyToolSnapshots, type ToolSnapshot } from '../../lib/toolSnapshotApi'
import './snapshots.css'

const statusLabels: Record<string, string> = {
  ACTIVE: '分享中',
  EXPIRED: '已过期',
  DISABLED: '已停用',
  DELETED: '已删除',
}

function displayDate(value: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('zh-CN')
}

function shareLink(snapshot: ToolSnapshot) {
  return new URL(snapshot.shareUrl || `/snapshots/${encodeURIComponent(snapshot.snapshotId)}`, window.location.origin).toString()
}

export function MySnapshotsPanel() {
  const [items, setItems] = useState<ToolSnapshot[]>([])
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [nextPage, setNextPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [busyId, setBusyId] = useState('')
  const [message, setMessage] = useState('')

  const loadFirstPage = useCallback(() => {
    let alive = true
    setLoading(true)
    setMessage('')
    fetchMyToolSnapshots({ status: status || undefined, page: 0, size: 20 })
      .then((page) => {
        if (!alive) return
        setItems(page.items)
        setHasMore(page.has_next)
        setNextPage(1)
      })
      .catch(() => {
        if (alive) setMessage('分享记录加载失败，请稍后重试。')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [status])

  useEffect(() => loadFirstPage(), [loadFirstPage])

  async function loadMore() {
    if (!hasMore || loadingMore) return
    setLoadingMore(true)
    try {
      const page = await fetchMyToolSnapshots({ status: status || undefined, page: nextPage, size: 20 })
      setItems((current) => [...current, ...page.items.filter((item) => !current.some((existing) => existing.snapshotId === item.snapshotId))])
      setHasMore(page.has_next)
      setNextPage((current) => current + 1)
    } catch {
      setMessage('更多记录加载失败，请稍后重试。')
    } finally {
      setLoadingMore(false)
    }
  }

  async function copySnapshot(snapshot: ToolSnapshot) {
    await navigator.clipboard.writeText(shareLink(snapshot))
    setMessage('分享链接已复制。')
  }

  async function removeSnapshot(snapshot: ToolSnapshot) {
    if (busyId || !window.confirm('删除后分享链接会立即失效，确定删除吗？')) return
    setBusyId(snapshot.snapshotId)
    setMessage('')
    try {
      await deleteToolSnapshot(snapshot.snapshotId)
      setItems((current) => current.map((item) => item.snapshotId === snapshot.snapshotId ? { ...item, status: 'DELETED' } : item))
    } catch {
      setMessage('删除失败，请稍后重试。')
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="my-snapshots-panel">
      <header>
        <div>
          <h1>我的分享</h1>
          <p>管理你保存的应用体验结果。分享页始终只读。</p>
        </div>
        <label>
          <span>状态</span>
          <select value={status} onChange={(event) => setStatus(event.currentTarget.value)}>
            <option value="">全部</option>
            <option value="ACTIVE">分享中</option>
            <option value="EXPIRED">已过期</option>
            <option value="DISABLED">已停用</option>
            <option value="DELETED">已删除</option>
          </select>
        </label>
      </header>
      {message ? <p className="my-snapshots-message">{message}</p> : null}
      {loading ? <div className="my-snapshots-empty"><Loader2 className="snapshot-spin" />正在同步分享记录</div> : null}
      {!loading && !items.length ? <div className="my-snapshots-empty">还没有符合条件的分享记录</div> : null}
      <div className="my-snapshots-grid">
        {items.map((snapshot) => {
          const active = snapshot.status === 'ACTIVE'
          return (
            <article key={snapshot.snapshotId}>
              <a className="my-snapshot-cover" href={`/snapshots/${encodeURIComponent(snapshot.snapshotId)}`} aria-disabled={!active}>
                {snapshot.coverUrl ? <img src={snapshot.coverUrl} alt="" loading="lazy" /> : <span>页面快照</span>}
              </a>
              <div className="my-snapshot-content">
                <div><strong>{snapshot.title}</strong><em className={`is-${snapshot.status.toLowerCase()}`}>{statusLabels[snapshot.status] || snapshot.status}</em></div>
                <small>创建于 {displayDate(snapshot.createdAt)} · 到期于 {displayDate(snapshot.expiresAt)}</small>
                <footer>
                  <button type="button" disabled={!active} onClick={() => void copySnapshot(snapshot)}><Copy size={15} />复制</button>
                  <a href={`/snapshots/${encodeURIComponent(snapshot.snapshotId)}`}><ExternalLink size={15} />查看</a>
                  <button type="button" disabled={busyId === snapshot.snapshotId || snapshot.status === 'DELETED'} onClick={() => void removeSnapshot(snapshot)}>
                    {busyId === snapshot.snapshotId ? <Loader2 size={15} className="snapshot-spin" /> : <Trash2 size={15} />}删除
                  </button>
                </footer>
              </div>
            </article>
          )
        })}
      </div>
      {hasMore ? <button className="my-snapshots-load-more" type="button" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? '正在加载' : '加载更多'}</button> : null}
    </section>
  )
}
