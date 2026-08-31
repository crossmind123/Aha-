import { useEffect, useState } from 'react'
import { AlertCircle, ArrowLeft, Copy, ExternalLink, Flag, Loader2, Trash2 } from 'lucide-react'
import { prepareAuthRedirect } from '../../lib/authRedirect'
import {
  createAiToolAccessSession,
  deleteToolSnapshot,
  fetchToolSnapshot,
  toolSnapshotRenderUrl,
  type ToolSnapshot,
} from '../../lib/toolSnapshotApi'
import './snapshots.css'

function displayDate(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('zh-CN')
}

export function ToolSnapshotPage({ snapshotId }: { snapshotId: string }) {
  const [snapshot, setSnapshot] = useState<ToolSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [openingOriginal, setOpeningOriginal] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const previousTitle = document.title
    const existingRobots = document.querySelector<HTMLMetaElement>('meta[name="robots"]')
    const previousRobots = existingRobots?.content
    const robots = existingRobots ?? document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex,nofollow'
    if (!existingRobots) document.head.appendChild(robots)
    return () => {
      document.title = previousTitle
      if (!existingRobots) robots.remove()
      else robots.content = previousRobots ?? ''
    }
  }, [])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    fetchToolSnapshot(snapshotId)
      .then((value) => {
        if (!alive) return
        setSnapshot(value)
        document.title = `${value.title} - Aha！分享`
      })
      .catch(() => {
        if (alive) setError('这份页面快照已失效或不存在。')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [snapshotId])

  const active = snapshot?.status === 'ACTIVE'

  async function copyLink() {
    await navigator.clipboard.writeText(window.location.href)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  async function openOriginal() {
    if (!snapshot?.toolId || openingOriginal) return
    const targetWindow = window.open('', '_blank')
    if (!targetWindow) {
      setActionError('浏览器阻止了新窗口，请允许弹出窗口后重试。')
      return
    }
    targetWindow.opener = null
    setOpeningOriginal(true)
    setActionError('')
    try {
      const session = await createAiToolAccessSession(snapshot.toolId)
      targetWindow.location.replace(session.renderUrl)
    } catch (reason) {
      targetWindow.close()
      const raw = reason instanceof Error ? reason.message : String(reason)
      if (raw.includes('401') || raw.includes('UNAUTHORIZED')) {
        prepareAuthRedirect(window.location.pathname, '登录后才能查看原应用')
        window.location.href = '/login'
      } else {
        setActionError('原应用暂时无法打开，请稍后重试。')
      }
    } finally {
      setOpeningOriginal(false)
    }
  }

  async function removeSnapshot() {
    if (!snapshot || deleting || !window.confirm('删除后分享链接会立即失效，确定删除吗？')) return
    setDeleting(true)
    setActionError('')
    try {
      await deleteToolSnapshot(snapshot.snapshotId)
      setSnapshot({ ...snapshot, status: 'DELETED' })
    } catch {
      setActionError('删除失败，请稍后重试。')
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <main className="snapshot-page-state"><Loader2 className="snapshot-spin" /><span>正在打开分享页面</span></main>
  if (error || !snapshot || !active) {
    return (
      <main className="snapshot-page-state is-invalid">
        <AlertCircle size={34} />
        <h1>分享内容已失效</h1>
        <p>{error || '这份内容可能已过期、停用或被创建者删除。'}</p>
        <a href="/"><ArrowLeft size={16} />返回广场</a>
      </main>
    )
  }

  return (
    <main className="tool-snapshot-page">
      <header className="tool-snapshot-toolbar">
        <div>
          <a href="/" aria-label="返回广场"><ArrowLeft size={18} /></a>
          <span>
            <strong>{snapshot.title}</strong>
            <small>只读页面快照{snapshot.expiresAt ? ` · ${displayDate(snapshot.expiresAt)} 到期` : ''}</small>
          </span>
        </div>
        <nav aria-label="快照操作">
          <button type="button" onClick={() => void copyLink()}><Copy size={16} />{copied ? '已复制' : '复制链接'}</button>
          {snapshot.toolId ? (
            <button type="button" disabled={openingOriginal} onClick={() => void openOriginal()}>
              {openingOriginal ? <Loader2 size={16} className="snapshot-spin" /> : <ExternalLink size={16} />}
              查看原应用
            </button>
          ) : null}
          <a href={`/feedback?targetType=AI_TOOL_SNAPSHOT&targetId=${encodeURIComponent(snapshot.snapshotId)}`}><Flag size={16} />举报</a>
          {snapshot.viewerRole === 'OWNER' ? (
            <button className="is-danger" type="button" disabled={deleting} onClick={() => void removeSnapshot()}>
              <Trash2 size={16} />{deleting ? '删除中' : '删除'}
            </button>
          ) : null}
        </nav>
      </header>
      {actionError ? <p className="tool-snapshot-error">{actionError}</p> : null}
      <section className="tool-snapshot-frame-shell">
        <iframe
          src={toolSnapshotRenderUrl(snapshot.snapshotId)}
          title={snapshot.title}
          sandbox="allow-same-origin"
          allow="autoplay; fullscreen"
          allowFullScreen
        />
      </section>
    </main>
  )
}
