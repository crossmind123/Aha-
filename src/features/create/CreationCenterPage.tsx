import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import {
  Code2,
  FileText,
  FolderOpen,
  Loader2,
  Ellipsis,
  Copy,
  Pencil,
  Plus,
  Search,
  X,
} from 'lucide-react'
import {
  deleteAiWorkspace,
  fetchAiWorkspace,
  fetchAiWorkspaces,
  updateAiWorkspaceTitle,
  type AiWorkspaceKind,
  type AiWorkspaceProject,
  type AiWorkspaceStatus,
} from '../../lib/aiWorkspaceApi'
import { normalizeBackendDocumentUrl } from '../../lib/api'
import { takeWorkspacePublicationOffline } from '../../lib/workspacePublicationApi'
import { CreatorCenterPage } from '../creator/CreatorCenterPage'
import { useInfiniteSentinel } from '../../hooks/useInfiniteSentinel'
import { getApiErrorCode, getApiErrorStatus, toUserError } from '../../lib/userError'
import { AhaToast } from '../../AhaToast'
import { useWorkspaceAppShare, workspaceSharePostId } from './useWorkspaceAppShare'
import './workspace-launch.css'

type CreateCenterUser = {
  name: string
  avatarUrl?: string | null
  isCreator?: boolean
} | null

const WORKSPACE_PAGE_SIZE = 30
const WORKSPACE_LIST_CACHE_TTL_MS = 60 * 1000
const defaultWorkspaceKinds: AiWorkspaceKind[] = ['CREATION']

function projectEditorHref(workspaceId: string) {
  return `/create/projects/${encodeURIComponent(workspaceId)}/editor`
}

function compact(value: string | null | undefined, max: number) {
  const text = (value ?? '').replace(/\s+/g, ' ').trim()
  return text.length > max ? `${text.slice(0, max)}...` : text
}

function dateLabel(value: string | null | undefined) {
  if (!value) return '刚刚'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '刚刚'
  return date.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })
}

function dateSortValue(value: string | null | undefined) {
  if (!value) return 0
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? 0 : time
}

function statusLabel(status: AiWorkspaceStatus) {
  const normalized = status.trim().toUpperCase()
  if (normalized === 'IDLE') return '待开始'
  if (normalized === 'RUNNING') return '运行中'
  if (normalized === 'COMPLETED') return '已完成'
  if (normalized === 'FAILED') return '失败'
  if (normalized === 'STOPPED') return '已停止'
  if (normalized === 'DELETED') return '已删除'
  return status || '未知'
}

function statusGroup(status: AiWorkspaceStatus) {
  const normalized = status.trim().toUpperCase()
  if (normalized === 'RUNNING') return 'running'
  if (normalized === 'COMPLETED') return 'completed'
  if (normalized === 'FAILED') return 'failed'
  if (normalized === 'STOPPED') return 'stopped'
  if (normalized === 'DELETED') return 'deleted'
  return 'idle'
}

type WorkspaceListCacheEntry = {
  at: number
  items: AiWorkspaceProject[]
  hasMore: boolean
  nextPage: number
}

function workspaceListCacheKey(keyword: string, pageIndex: number) {
  return `${keyword.trim().toLowerCase()}::${pageIndex}`
}

function friendlyError(error: unknown) {
  const code = getApiErrorCode(error)
  const status = getApiErrorStatus(error)
  const raw = error instanceof Error ? error.message : String(error)
  if (code === 'AI_WORKSPACE_DISABLED' || raw.includes('AI_WORKSPACE_DISABLED')) return 'AI 工作区暂未开放，后端开关打开后才能使用。'
  if (status === 401 || code === 'UNAUTHORIZED') return '登录状态已失效，请重新登录。'
  if (code === 'AI_WORKSPACE_PUBLICATION_NOT_FOUND' || raw.includes('AI_WORKSPACE_PUBLICATION_NOT_FOUND')) return '这个工作区没有可下线的已发布作品。'
  return toUserError(error, '操作失败，请稍后重试').message
}

function redirectToLogin() {
  sessionStorage.setItem('aha:auth-return-to', `${window.location.pathname}${window.location.search}`)
  window.location.href = '/login'
}

async function fetchWorkspaceDetailsInBatches(items: AiWorkspaceProject[], batchSize = 6) {
  const details: AiWorkspaceProject[] = []
  for (let index = 0; index < items.length; index += batchSize) {
    const batch = items.slice(index, index + batchSize)
    const results = await Promise.allSettled(batch.map((item) => fetchAiWorkspace(item.workspace_id)))
    results.forEach((result) => {
      if (result.status === 'fulfilled') details.push(result.value.project)
    })
  }
  return details
}

function WorkspaceCard({
  project,
  opening,
  copyingLink,
  appSharePending,
  onOpen,
  onCopyLink,
  onTakeOffline,
  onRename,
  onDelete,
}: {
  project: AiWorkspaceProject
  opening: boolean
  copyingLink: boolean
  appSharePending: boolean
  onOpen: (project: AiWorkspaceProject) => void
  onCopyLink: (project: AiWorkspaceProject) => void
  onTakeOffline: (project: AiWorkspaceProject) => void
  onRename: (project: AiWorkspaceProject) => void
  onDelete: (project: AiWorkspaceProject) => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLSpanElement>(null)
  const group = statusGroup(project.status)
  const coverUrl = normalizeBackendDocumentUrl(project.cover_url) ?? project.cover_url
  const menuId = `workspace-actions-${project.workspace_id}`
  const handleOpenKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (opening || (event.key !== 'Enter' && event.key !== ' ')) return
    event.preventDefault()
    onOpen(project)
  }

  useEffect(() => {
    if (!menuOpen) return undefined
    function closeOnOutsidePointer(event: PointerEvent) {
      const target = event.target
      if (target instanceof Node && menuRef.current?.contains(target)) return
      setMenuOpen(false)
    }
    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [menuOpen])

  function runMenuAction(action: (item: AiWorkspaceProject) => void) {
    setMenuOpen(false)
    action(project)
  }

  return (
    <article className={`create-work-card is-${group}`} aria-busy={opening}>
      <div
        className="create-work-open"
        role="button"
        tabIndex={opening ? -1 : 0}
        aria-disabled={opening}
        onClick={() => {
          if (!opening) onOpen(project)
        }}
        onKeyDown={handleOpenKeyDown}
      >
        <div className="aha-work-cover">
          {coverUrl ? (
            <img src={coverUrl} alt="" loading="lazy" />
          ) : (
            <div className="aha-work-cover-fallback">
              {group === 'running' ? <Code2 size={34} /> : <FileText size={34} />}
            </div>
          )}
          <div
            className={`create-work-cover-actions${opening || copyingLink ? ' is-loading' : ''}`}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="create-work-edit"
              disabled={opening}
              onClick={() => onOpen(project)}
            >
              <Pencil size={14} aria-hidden="true" />
              <span>继续创作</span>
            </button>
            {workspaceSharePostId(project) ? (
              <button
                type="button"
                className="create-work-edit"
                aria-disabled={opening || appSharePending}
                aria-busy={copyingLink}
                onClick={() => {
                  if (!opening && !appSharePending) onCopyLink(project)
                }}
              >
                {copyingLink ? <Loader2 className="create-work-launch-spinner" size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                <span>{copyingLink ? '复制中' : '复制链接'}</span>
              </button>
            ) : null}
          </div>
        </div>
        <div className="create-work-summary">
          <h2 title={project.title || '未命名工作区'}>{compact(project.title, 34) || '未命名工作区'}</h2>
          <time dateTime={project.updated_at}>{dateLabel(project.updated_at)}</time>
        </div>
      </div>
      <span className="create-work-actions">
        <span className="create-work-menu" ref={menuRef}>
          <button
            className="create-work-menu-trigger"
            type="button"
            aria-label="工作区操作"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            title="更多操作"
            onClick={() => setMenuOpen((current) => !current)}
          >
            <Ellipsis size={18} />
          </button>
          {menuOpen ? (
            <span className="create-work-menu-popover" id={menuId} role="menu" aria-label={`${project.title || '工作区'}操作`}>
              <button type="button" role="menuitem" disabled={copyingLink} onClick={() => runMenuAction(onTakeOffline)}>下线</button>
              <button className="is-danger" type="button" role="menuitem" disabled={copyingLink} onClick={() => runMenuAction(onDelete)}>删除</button>
              <button type="button" role="menuitem" disabled={copyingLink} onClick={() => runMenuAction(onRename)}>重命名</button>
            </span>
          ) : null}
        </span>
      </span>
    </article>
  )
}

export function CreationCenterPage({
  authReady = true,
  currentUser,
  initialView = 'workspace',
}: {
  authReady?: boolean
  currentUser: CreateCenterUser
  initialView?: 'workspace' | 'earnings'
}) {
  const [activeView, setActiveView] = useState<'workspace' | 'earnings'>(initialView)
  const [query, setQuery] = useState('')
  const [creatorQuery, setCreatorQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [workspaces, setWorkspaces] = useState<AiWorkspaceProject[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMoreWorkspaces, setHasMoreWorkspaces] = useState(false)
  const [nextWorkspacePage, setNextWorkspacePage] = useState(1)
  const [error, setError] = useState('')
  const [openingWorkspaceId, setOpeningWorkspaceId] = useState('')
  const [offlineTarget, setOfflineTarget] = useState<AiWorkspaceProject | null>(null)
  const [offlining, setOfflining] = useState(false)
  const [renameTarget, setRenameTarget] = useState<AiWorkspaceProject | null>(null)
  const [renameTitle, setRenameTitle] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<AiWorkspaceProject | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [notice, setNotice] = useState('')
  const workspaceDetailCacheRef = useRef(new Map<string, AiWorkspaceProject>())
  const workspaceListCacheRef = useRef(new Map<string, WorkspaceListCacheEntry>())
  const loadRequestRef = useRef(0)
  const workspaceLoadMoreRef = useRef<HTMLDivElement>(null)

  function mergeWorkspaceProject(base: AiWorkspaceProject, detail: AiWorkspaceProject) {
    return {
      ...base,
      ...detail,
      description: detail.description ?? base.description,
      last_message: detail.last_message ?? base.last_message,
    }
  }

  function applyWorkspacePage(items: AiWorkspaceProject[], hasMore: boolean, nextPage: number, append: boolean) {
    setWorkspaces((current) => append
      ? [...current, ...items.filter((item) => !current.some((existing) => existing.workspace_id === item.workspace_id))]
      : items)
    setHasMoreWorkspaces(hasMore)
    setNextWorkspacePage(nextPage)
  }

  function clearWorkspaceListCache() {
    workspaceListCacheRef.current.clear()
  }

  const loadProjects = useCallback((pageIndex = 0, append = false) => {
    const requestId = loadRequestRef.current + 1
    loadRequestRef.current = requestId
    if (!authReady) {
      setLoading(true)
      return
    }
    if (!currentUser) {
      setWorkspaces([])
      setLoading(false)
      return
    }
    if (append) setLoadingMore(true)
    else {
      setLoading(true)
      setLoadingMore(false)
    }
    setError('')
    const cacheKey = workspaceListCacheKey(debouncedQuery, pageIndex)
    const cached = workspaceListCacheRef.current.get(cacheKey)
    if (cached && Date.now() - cached.at < WORKSPACE_LIST_CACHE_TTL_MS) {
      applyWorkspacePage(cached.items, cached.hasMore, cached.nextPage, append)
      if (append) setLoadingMore(false)
      else setLoading(false)
      return
    }
    Promise.all(defaultWorkspaceKinds.map((workspaceKind) => fetchAiWorkspaces({
      keyword: debouncedQuery,
      sort: 'updated_desc',
      workspace_kind: workspaceKind,
      page: pageIndex,
      size: WORKSPACE_PAGE_SIZE,
    })))
      .then((pages) => {
        if (loadRequestRef.current !== requestId) return
        const itemMap = new Map<string, AiWorkspaceProject>()
        pages.forEach((page) => {
          page.items.forEach((item) => {
            if (statusGroup(item.status) === 'deleted') return
            itemMap.set(item.workspace_id, item)
          })
        })
        const items = Array.from(itemMap.values())
          .sort((left, right) => dateSortValue(right.updated_at) - dateSortValue(left.updated_at))
        const mappedItems = items.map((item) => {
          const cached = workspaceDetailCacheRef.current.get(item.workspace_id)
          return cached ? { ...mergeWorkspaceProject(item, cached), publication: item.publication } : item
        })
        const hasMore = pages.some((page) => page.has_next)
        const nextPage = pageIndex + 1
        workspaceListCacheRef.current.set(cacheKey, {
          at: Date.now(),
          items: mappedItems,
          hasMore,
          nextPage,
        })
        applyWorkspacePage(mappedItems, hasMore, nextPage, append)
        const missingDescriptionItems = items.filter((item) => !compact(item.description, 1) && !workspaceDetailCacheRef.current.has(item.workspace_id))
        if (!missingDescriptionItems.length) return
        void fetchWorkspaceDetailsInBatches(missingDescriptionItems)
          .then((details) => {
            if (loadRequestRef.current !== requestId) return
            const detailMap = new Map<string, AiWorkspaceProject>()
            details.forEach((detailProject) => {
              workspaceDetailCacheRef.current.set(detailProject.workspace_id, detailProject)
              detailMap.set(detailProject.workspace_id, detailProject)
            })
            if (!detailMap.size) return
            setWorkspaces((current) => current.map((item) => {
              const detailProject = detailMap.get(item.workspace_id)
              return detailProject ? mergeWorkspaceProject(item, detailProject) : item
            }))
          })
      })
      .catch((err) => {
        if (loadRequestRef.current !== requestId) return
        if (!append) setWorkspaces([])
        setError(friendlyError(err))
      })
      .finally(() => {
        if (loadRequestRef.current !== requestId) return
        if (append) setLoadingMore(false)
        else setLoading(false)
      })
  }, [authReady, currentUser, debouncedQuery])

  useEffect(() => {
    loadProjects(0, false)
    return () => { loadRequestRef.current += 1 }
  }, [loadProjects])

  const showCreatorView = Boolean(currentUser)
  const selectedView = showCreatorView ? activeView : 'workspace'
  const appShare = useWorkspaceAppShare(authReady && Boolean(currentUser) && selectedView === 'workspace')
  const showWorkspaceActions = selectedView === 'workspace'

  useEffect(() => {
    if (appShare.copied) setNotice('应用链接已复制')
  }, [appShare.copied])

  useEffect(() => {
    if (!authReady || !currentUser || selectedView !== 'workspace') return
    // 编辑器在新标签页发布后，返回创作页时重新读取发布状态。
    const refreshPublications = () => {
      workspaceListCacheRef.current.clear()
      workspaceDetailCacheRef.current.clear()
      loadProjects(0, false)
    }
    window.addEventListener('focus', refreshPublications)
    return () => window.removeEventListener('focus', refreshPublications)
  }, [authReady, currentUser, selectedView, loadProjects])

  const loadMoreProjects = useCallback(() => {
    if (loading || loadingMore || !hasMoreWorkspaces) return
    loadProjects(nextWorkspacePage, true)
  }, [hasMoreWorkspaces, loadProjects, loading, loadingMore, nextWorkspacePage])

  useInfiniteSentinel(workspaceLoadMoreRef, selectedView === 'workspace' && !loading && !loadingMore && hasMoreWorkspaces, loadMoreProjects)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 260)
    return () => window.clearTimeout(timer)
  }, [query])

  const visibleProjects = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return workspaces
      .filter((project) => {
        if (!keyword) return true
        const haystack = [
          project.title,
          project.description,
          project.last_message,
          statusLabel(project.status),
          dateLabel(project.updated_at),
        ].join(' ').toLowerCase()
        return haystack.includes(keyword)
      })
      .sort((left, right) => dateSortValue(right.updated_at) - dateSortValue(left.updated_at))
  }, [query, workspaces])

  function openNewWorkspace() {
    if (!authReady) return
    if (!currentUser) {
      redirectToLogin()
      return
    }
    window.open(projectEditorHref('new'), '_blank', 'noopener,noreferrer')
  }

  async function openWorkspace(project: AiWorkspaceProject) {
    setOpeningWorkspaceId(project.workspace_id)
    const href = projectEditorHref(project.workspace_id)
    window.open(href, '_blank', 'noopener,noreferrer')
    window.setTimeout(() => setOpeningWorkspaceId(''), 260)
  }

  function openRenameDialog(project: AiWorkspaceProject) {
    setRenameTarget(project)
    setRenameTitle(project.title || '')
    setError('')
  }

  function openOfflineDialog(project: AiWorkspaceProject) {
    setOfflineTarget(project)
    setError('')
    setNotice('')
  }

  async function submitOffline() {
    const target = offlineTarget
    if (!target || offlining) return
    setOfflining(true)
    setError('')
    try {
      await takeWorkspacePublicationOffline(target.workspace_id)
      clearWorkspaceListCache()
      workspaceDetailCacheRef.current.delete(target.workspace_id)
      setWorkspaces((current) => current.map((item) => item.workspace_id === target.workspace_id ? { ...item, publication: null } : item))
      loadProjects(0, false)
      setOfflineTarget(null)
      setNotice('作品已下线，工作区仍会保留。')
    } catch (err) {
      setOfflineTarget(null)
      setError(friendlyError(err))
    } finally {
      setOfflining(false)
    }
  }

  async function submitRename() {
    const target = renameTarget
    const title = renameTitle.trim()
    if (!target || !title || renaming) return
    setRenaming(true)
    setError('')
    try {
      const updated = await updateAiWorkspaceTitle(target.workspace_id, title)
      clearWorkspaceListCache()
      setWorkspaces((current) => current.map((item) => item.workspace_id === updated.workspace_id ? updated : item))
      setRenameTarget(null)
      setRenameTitle('')
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setRenaming(false)
    }
  }

  function openDeleteDialog(project: AiWorkspaceProject) {
    setDeleteTarget(project)
    setError('')
  }

  async function submitDelete() {
    const target = deleteTarget
    if (!target || deleting) return
    setDeleting(true)
    setError('')
    try {
      await deleteAiWorkspace(target.workspace_id)
      clearWorkspaceListCache()
      setWorkspaces((current) => current.filter((item) => item.workspace_id !== target.workspace_id))
      setDeleteTarget(null)
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setDeleting(false)
    }
  }

  const emptyTitle = query.trim() ? '没有匹配的工作区' : '暂无AI工作区'
  const emptyBody = query.trim() ? '换一个关键词试试。' : ''

  useEffect(() => {
    if (!showCreatorView && activeView === 'earnings') setActiveView('workspace')
  }, [activeView, showCreatorView])

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(''), 2600)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    if (showCreatorView) setActiveView(initialView)
  }, [initialView, showCreatorView])

  const searchValue = selectedView === 'earnings' ? creatorQuery : query
  const searchPlaceholder = selectedView === 'earnings' ? '搜索作品' : '搜索工作区'

  return (
    <section className="create-center-page" aria-label="创作中心">
      <header className={`create-center-toolbar${showWorkspaceActions ? ' is-workspace-view' : ''}${showCreatorView ? ' has-view-switch' : ''}`}>
        {showCreatorView ? (
          <div className="create-center-view-switch" role="tablist" aria-label="创作中心视图">
            <button type="button" className={activeView === 'workspace' ? 'is-active is-workspace-tab' : 'is-workspace-tab'} aria-selected={activeView === 'workspace'} role="tab" onClick={() => setActiveView('workspace')}>
              工作区
            </button>
            <button type="button" className={activeView === 'earnings' ? 'is-active is-earnings-tab' : 'is-earnings-tab'} aria-selected={activeView === 'earnings'} role="tab" onClick={() => setActiveView('earnings')}>
              作品详情
            </button>
          </div>
        ) : null}
        <div className="create-center-search-shell">
          <label className="create-center-search">
            <Search size={18} />
            <input
              value={searchValue}
              onChange={(event) => {
                const value = event.currentTarget.value
                if (selectedView === 'earnings') setCreatorQuery(value)
                else setQuery(value)
              }}
              placeholder={searchPlaceholder}
            />
          </label>
        </div>
        {showWorkspaceActions ? (
          <button
            type="button"
            className="create-center-new-workspace"
            disabled={!authReady}
            onClick={openNewWorkspace}
          >
            <Plus size={17} aria-hidden="true" />
            <span>新建工作区</span>
          </button>
        ) : null}
      </header>

      {selectedView === 'earnings' ? (
        <CreatorCenterPage
          authReady={authReady}
          currentUser={currentUser ? { name: currentUser.name, avatarUrl: currentUser.avatarUrl, isCreator: Boolean(currentUser.isCreator) } : null}
          embedded
          searchQuery={creatorQuery}
        />
      ) : (
        <>

      {authReady && !currentUser ? (
        <section className="create-center-auth-note" aria-label="登录提示">
          <Code2 size={18} />
          <span>登录后会显示当前账号的 AI 工作区。</span>
          <a href="/login">登录 / 注册</a>
        </section>
      ) : null}

      {error ? (
        <AhaToast kind="error" error={error} actions={currentUser ? <button type="button" onClick={() => loadProjects(0, false)}>重试</button> : null} />
      ) : null}

      {notice ? <div className="aha-toast is-fixed" role="status">{notice}</div> : null}

      {appShare.error ? (
        <AhaToast kind="error" error={appShare.error} actions={workspaces.some((project) => project.workspace_id === appShare.workspaceId && workspaceSharePostId(project)) ? (
            <button type="button" disabled={appShare.copying} onClick={() => {
              const project = workspaces.find((item) => item.workspace_id === appShare.workspaceId)
              if (project) void appShare.copyAppLink(project)
            }}>重试复制</button>
          ) : null} />
      ) : null}

      <div className="create-project-grid" aria-label="工作区列表">
        {visibleProjects.map((project) => (
          <WorkspaceCard
            project={project}
            opening={openingWorkspaceId === project.workspace_id}
            copyingLink={appShare.copying && appShare.workspaceId === project.workspace_id}
            appSharePending={appShare.copying}
            onOpen={(item) => void openWorkspace(item)}
            onCopyLink={(item) => void appShare.copyAppLink(item)}
            onTakeOffline={openOfflineDialog}
            onRename={openRenameDialog}
            onDelete={openDeleteDialog}
            key={project.workspace_id}
          />
        ))}
        <div className="create-center-load-more-sentinel" ref={workspaceLoadMoreRef} aria-hidden="true" />
      </div>

      {!authReady ? (
        <section className="create-center-empty" role="status">
          <Loader2 size={24} />
          <strong>正在确认登录状态</strong>
        </section>
      ) : loading ? (
        <section className="create-center-empty" role="status">
          <Loader2 size={24} />
          <strong>正在读取工作区</strong>
        </section>
      ) : loadingMore ? (
        <section className="create-center-empty is-inline" role="status">
          <Loader2 size={20} />
          <strong>正在加载更多工作区</strong>
        </section>
      ) : null}

      {authReady && currentUser && !loading && !visibleProjects.length ? (
        <section className="create-center-empty">
          <FolderOpen size={24} />
          <strong>{emptyTitle}</strong>
          {emptyBody ? <span>{emptyBody}</span> : null}
        </section>
      ) : null}

      {renameTarget ? (
        <div className="create-delete-overlay" role="presentation" onMouseDown={() => !renaming && setRenameTarget(null)}>
          <section
            className="create-delete-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-rename-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button type="button" aria-label="关闭" onClick={() => setRenameTarget(null)} disabled={renaming}>
              <X size={18} />
            </button>
            <h2 id="create-rename-title">重命名工作区</h2>
            <input
              value={renameTitle}
              maxLength={120}
              autoFocus
              onChange={(event) => setRenameTitle(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void submitRename()
              }}
            />
            <footer>
              <button type="button" onClick={() => setRenameTarget(null)} disabled={renaming}>取消</button>
              <button type="button" onClick={() => void submitRename()} disabled={renaming || !renameTitle.trim()}>
                {renaming ? '保存中' : '保存'}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {offlineTarget ? (
        <div className="create-delete-overlay" role="presentation" onMouseDown={() => !offlining && setOfflineTarget(null)}>
          <section
            className="create-delete-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-offline-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button type="button" aria-label="关闭" onClick={() => setOfflineTarget(null)} disabled={offlining}>
              <X size={18} />
            </button>
            <h2 id="create-offline-title">下线作品</h2>
            <p>作品会从广场撤下，工作区内容仍会保留，之后可以重新发布。</p>
            <footer>
              <button type="button" onClick={() => setOfflineTarget(null)} disabled={offlining}>取消</button>
              <button type="button" onClick={() => void submitOffline()} disabled={offlining}>
                {offlining ? '下线中' : '确认下线'}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {deleteTarget ? (
        <div className="create-delete-overlay" role="presentation" onMouseDown={() => !deleting && setDeleteTarget(null)}>
          <section
            className="create-delete-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-delete-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button type="button" aria-label="关闭" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              <X size={18} />
            </button>
            <h2 id="create-delete-title">删除工作区</h2>
            <p>删除后，这个工作区会从创作中心列表里移除。</p>
            <footer>
              <button type="button" onClick={() => setDeleteTarget(null)} disabled={deleting}>取消</button>
              <button type="button" onClick={() => void submitDelete()} disabled={deleting}>
                {deleting ? '删除中' : '删除'}
              </button>
            </footer>
          </section>
        </div>
      ) : null}
        </>
      )}
    </section>
  )
}

export default CreationCenterPage
