import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import {
  Code2,
  FileText,
  FolderOpen,
  Loader2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import {
  createAiWorkspace,
  deleteAiWorkspace,
  fetchAiWorkspace,
  fetchAiWorkspaces,
  updateAiWorkspaceTitle,
  type AiWorkspaceProject,
  type AiWorkspaceStatus,
} from '../../lib/aiWorkspaceApi'
import { normalizeBackendDocumentUrl } from '../../lib/api'
import { CreatorCenterPage } from '../creator/CreatorCenterPage'

type CreateCenterUser = {
  name: string
  avatarUrl?: string | null
  isCreator?: boolean
} | null

type CreateWorkspaceKind = 'CREATION' | 'SKILL_AUTHORING'

function projectEditorHref(workspaceId: string, options: { skillImport?: boolean } = {}) {
  const base = `/create/projects/${encodeURIComponent(workspaceId)}/editor`
  return options.skillImport ? `${base}?skillImport=1` : base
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

function workspaceKindLabel(project: AiWorkspaceProject) {
  const kind = String(project.workspace_kind ?? 'CREATION').toUpperCase()
  if (kind === 'SKILL_AUTHORING') return 'Skill 创作'
  if (kind === 'SKILL_USAGE') return 'Skill 使用'
  return 'AI 工作区'
}

function friendlyError(error: unknown) {
  const raw = error instanceof Error ? error.message : String(error)
  if (raw.includes('AI_WORKSPACE_DISABLED')) return 'AI 工作区暂未开放，后端开关打开后才能使用。'
  if (raw.includes('UNAUTHORIZED')) return '登录状态已失效，请重新登录。'
  return raw.replace(/^.* 返回 \d+:\s*/, '')
}

function redirectToLogin() {
  sessionStorage.setItem('aha:auth-return-to', `${window.location.pathname}${window.location.search}`)
  window.location.href = '/login'
}

function Avatar({ src, name }: { src?: string | null; name: string }) {
  const initial = name.trim().slice(0, 1).toUpperCase() || 'A'
  return src ? <img className="create-work-avatar" src={src} alt="" /> : <span className="create-work-avatar">{initial}</span>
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

function NewWorkspaceCard({
  disabled,
  creating,
  onCreate,
}: {
  disabled?: boolean
  creating: boolean
  onCreate: () => void
}) {
  return (
    <div className="create-new-workspace-stack">
      <button className="create-new-web-card surface-workspace-create" type="button" onClick={onCreate} disabled={creating || disabled}>
        <div className="aha-work-cover">
          <div className="aha-work-cover-fallback">
            {creating ? <Loader2 size={34} strokeWidth={1.9} /> : <Plus size={34} strokeWidth={1.9} />}
            <span>{creating ? '正在新建工作区' : '新建 AI 工作区'}</span>
          </div>
        </div>
        <strong>{creating ? '正在新建工作区' : '新建 AI 工作区'}</strong>
        <p>第一步：给工作区起一个昵称。</p>
      </button>
    </div>
  )
}

function WorkspaceCard({
  project,
  currentUser,
  opening,
  onOpen,
  onRename,
  onDelete,
}: {
  project: AiWorkspaceProject
  currentUser: CreateCenterUser
  opening: boolean
  onOpen: (project: AiWorkspaceProject) => void
  onRename: (project: AiWorkspaceProject) => void
  onDelete: (project: AiWorkspaceProject) => void
}) {
  const group = statusGroup(project.status)
  const excerpt = compact(project.description || project.last_message, 100)
  const coverUrl = normalizeBackendDocumentUrl(project.cover_url) ?? project.cover_url
  const handleOpenKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (opening || (event.key !== 'Enter' && event.key !== ' ')) return
    event.preventDefault()
    onOpen(project)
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
              <span>AI 工作区</span>
            </div>
          )}
        </div>
        <h2>
          <span>{compact(project.title, 34) || '未命名工作区'}</span>
          <button
            className="create-work-title-edit"
            type="button"
            aria-label="重命名工作区"
            title="重命名"
            onClick={(event) => {
              event.stopPropagation()
              onRename(project)
            }}
          >
            <Pencil size={15} />
          </button>
        </h2>
        {excerpt ? <p>{excerpt}</p> : <p>进入工作区后，可以向 AI 发送第一条需求。</p>}
      </div>

      <footer className="create-work-footer">
        <span className="create-work-left">
          <span className="aha-work-author">
            <Avatar src={currentUser?.avatarUrl} name={currentUser?.name || '我'} />
            <em>{currentUser?.name || '我'}</em>
          </span>
        </span>
        <span className="create-work-right">
          <small className="create-work-kind">{workspaceKindLabel(project)}</small>
          <time dateTime={project.updated_at}>{dateLabel(project.updated_at)}</time>
          <button type="button" aria-label="删除工作区" title="删除" onClick={() => onDelete(project)}>
            <Trash2 size={15} />
          </button>
        </span>
      </footer>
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
  const [error, setError] = useState('')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [createWorkspaceKind, setCreateWorkspaceKind] = useState<CreateWorkspaceKind>('CREATION')
  const [createTitle, setCreateTitle] = useState('新建 AI 工作区')
  const [creating, setCreating] = useState(false)
  const [openingWorkspaceId, setOpeningWorkspaceId] = useState('')
  const [renameTarget, setRenameTarget] = useState<AiWorkspaceProject | null>(null)
  const [renameTitle, setRenameTitle] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<AiWorkspaceProject | null>(null)
  const [deleting, setDeleting] = useState(false)
  const workspaceDetailCacheRef = useRef(new Map<string, AiWorkspaceProject>())
  const loadRequestRef = useRef(0)

  function mergeWorkspaceProject(base: AiWorkspaceProject, detail: AiWorkspaceProject) {
    return {
      ...base,
      ...detail,
      description: detail.description ?? base.description,
      last_message: detail.last_message ?? base.last_message,
    }
  }

  const loadProjects = useCallback(() => {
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
    setLoading(true)
    setError('')
    fetchAiWorkspaces({
      keyword: debouncedQuery,
      sort: 'updated_desc',
      size: 50,
    })
      .then((page) => {
        const items = page.items.filter((item) => statusGroup(item.status) !== 'deleted')
        setWorkspaces(items.map((item) => {
          const cached = workspaceDetailCacheRef.current.get(item.workspace_id)
          return cached ? mergeWorkspaceProject(item, cached) : item
        }))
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
        setWorkspaces([])
        setError(friendlyError(err))
      })
      .finally(() => setLoading(false))
  }, [authReady, currentUser, debouncedQuery])

  useEffect(() => {
    loadProjects()
  }, [loadProjects])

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

  function openCreateDialog() {
    if (!authReady) return
    if (!currentUser) {
      redirectToLogin()
      return
    }
    if (creating) return
    setCreateWorkspaceKind('CREATION')
    setCreateTitle('新建 AI 工作区')
    setCreateDialogOpen(true)
    setError('')
  }

  async function createWorkspace() {
    if (!authReady) return
    if (!currentUser) {
      redirectToLogin()
      return
    }
    const title = createTitle.trim()
    if (creating) return
    setCreating(true)
    setError('')
    const nextWindow = window.open('', '_blank')
    try {
      const workspace = await createAiWorkspace({
        title: title || (createWorkspaceKind === 'SKILL_AUTHORING' ? '新建 Skill' : '新建 AI 工作区'),
        ai_enabled: true,
        workspace_kind: createWorkspaceKind,
      })
      setWorkspaces((current) => [workspace, ...current.filter((item) => item.workspace_id !== workspace.workspace_id)])
      setCreateDialogOpen(false)
      setCreateTitle('新建 AI 工作区')
      setCreateWorkspaceKind('CREATION')
      const href = projectEditorHref(workspace.workspace_id, { skillImport: createWorkspaceKind === 'SKILL_AUTHORING' })
      if (nextWindow) nextWindow.location.href = href
      else window.location.href = href
    } catch (err) {
      nextWindow?.close()
      setError(friendlyError(err))
    } finally {
      setCreating(false)
    }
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

  async function submitRename() {
    const target = renameTarget
    const title = renameTitle.trim()
    if (!target || !title || renaming) return
    setRenaming(true)
    setError('')
    try {
      const updated = await updateAiWorkspaceTitle(target.workspace_id, title)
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
  const showCreatorView = Boolean(currentUser)

  useEffect(() => {
    if (!showCreatorView && activeView === 'earnings') setActiveView('workspace')
  }, [activeView, showCreatorView])

  useEffect(() => {
    if (showCreatorView) setActiveView(initialView)
  }, [initialView, showCreatorView])

  const selectedView = showCreatorView ? activeView : 'workspace'
  const searchValue = selectedView === 'earnings' ? creatorQuery : query
  const searchPlaceholder = selectedView === 'earnings' ? '搜索作品' : '搜索工作区'

  return (
    <section className="create-center-page" aria-label="创作中心">
      <header className="create-center-toolbar">
        {showCreatorView ? (
          <div className="create-center-view-switch" role="tablist" aria-label="创作中心视图">
            <button type="button" className={activeView === 'workspace' ? 'is-active is-workspace-tab' : 'is-workspace-tab'} aria-selected={activeView === 'workspace'} role="tab" onClick={() => setActiveView('workspace')}>
              工作区
            </button>
            <button type="button" className={activeView === 'earnings' ? 'is-active is-earnings-tab' : 'is-earnings-tab'} aria-selected={activeView === 'earnings'} role="tab" onClick={() => setActiveView('earnings')}>
              作品收益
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
        <section className="create-center-error" role="alert">
          <span>{error}</span>
          {currentUser ? <button type="button" onClick={loadProjects}>重试</button> : null}
        </section>
      ) : null}

      <div className="create-project-grid" aria-label="工作区列表">
        <NewWorkspaceCard disabled={!authReady} creating={creating} onCreate={openCreateDialog} />
        {visibleProjects.map((project) => (
          <WorkspaceCard
            project={project}
            currentUser={currentUser}
            opening={openingWorkspaceId === project.workspace_id}
            onOpen={(item) => void openWorkspace(item)}
            onRename={openRenameDialog}
            onDelete={openDeleteDialog}
            key={project.workspace_id}
          />
        ))}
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
      ) : null}

      {authReady && currentUser && !loading && !visibleProjects.length ? (
        <section className="create-center-empty">
          <FolderOpen size={24} />
          <strong>{emptyTitle}</strong>
          {emptyBody ? <span>{emptyBody}</span> : null}
        </section>
      ) : null}

      {createDialogOpen ? (
        <div className="create-delete-overlay" role="presentation" onMouseDown={() => !creating && setCreateDialogOpen(false)}>
          <section
            className="create-delete-dialog create-workspace-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-workspace-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button type="button" aria-label="关闭" onClick={() => setCreateDialogOpen(false)} disabled={creating}>
              <X size={18} />
            </button>
            <h2 id="create-workspace-title">{createWorkspaceKind === 'SKILL_AUTHORING' ? '新建 Skill' : '新建 AI 工作区'}</h2>
            <label>
              <span>昵称</span>
              <input
                value={createTitle}
                maxLength={120}
                autoFocus
                onChange={(event) => setCreateTitle(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void createWorkspace()
                }}
              />
            </label>
            <div className="create-workspace-type-options" role="radiogroup" aria-label="网页类型">
              <button
                className={`create-workspace-type-option ${createWorkspaceKind === 'CREATION' ? 'is-selected' : ''}`}
                type="button"
                role="radio"
                aria-checked={createWorkspaceKind === 'CREATION'}
                onClick={() => {
                  setCreateWorkspaceKind('CREATION')
                  setCreateTitle((current) => current.trim() && current !== '新建 Skill' ? current : '新建 AI 工作区')
                }}
              >
                <Sparkles size={24} />
                <span>
                  <strong>AI 应用</strong>
                  <small>创建拥有多种 AI 能力的应用。</small>
                </span>
              </button>
              <button
                className={`create-workspace-type-option ${createWorkspaceKind === 'SKILL_AUTHORING' ? 'is-selected' : ''}`}
                type="button"
                role="radio"
                aria-checked={createWorkspaceKind === 'SKILL_AUTHORING'}
                onClick={() => {
                  setCreateWorkspaceKind('SKILL_AUTHORING')
                  setCreateTitle((current) => current.trim() && current !== '新建 AI 工作区' ? current : '新建 Skill')
                }}
              >
                <Sparkles size={24} />
                <span>
                  <strong>AI Skills</strong>
                  <small>创建可复用的 AI 工作流，发布后用户可以直接使用。</small>
                </span>
              </button>
            </div>
            <footer>
              <button type="button" onClick={() => setCreateDialogOpen(false)} disabled={creating}>取消</button>
              <button type="button" onClick={() => void createWorkspace()} disabled={creating || !createTitle.trim()}>
                {creating ? '创建中' : '开始创建'}
              </button>
            </footer>
          </section>
        </div>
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
