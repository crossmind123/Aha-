import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type MouseEvent } from 'react'
import {
  Bookmark,
  CalendarDays,
  CheckCircle2,
  Code2,
  ExternalLink,
  Gift,
  Heart,
  Loader2,
  MessageCircle,
  QrCode,
  Share2,
  Trophy,
  UploadCloud,
  X,
} from 'lucide-react'
import {
  fetchAhaActivity,
  fetchAhaActivitySubmissionsPage,
  fetchHtmlDraftSessions,
  fetchMe,
  fetchMyPosts,
  importHtmlDraftProject,
  likeAhaActivitySubmission,
  postRouteId,
  publishHtmlDraftSession,
  submitAhaActivitySubmission,
  submitAhaRegistration,
  unlikeAhaActivitySubmission,
  type ActivityAward,
  type ActivityDetail,
  type ActivityParticipationMode,
  type ActivityRegistration,
  type ActivitySubmission,
  type ActivitySubmissionSource,
  type ApiPost,
  type HtmlDraftSessionSummary,
  type UserMe,
} from './lib/api'
import { AhaToast, type AhaToastKind } from './AhaToast'
import { useInfiniteSentinel } from './hooks/useInfiniteSentinel'
import { toUserError, type UserError } from './lib/userError'

const ACTIVITY_PAGE_SIZE = 24
const ACTIVITY_PROJECT_PAGE_SIZE = 30

const participationLabels: Record<ActivityParticipationMode, string> = {
  solo: '个人参加',
  team: '已有队伍',
  match: '随机队友',
}

const submissionSourceLabels: Record<ActivitySubmissionSource, string> = {
  create_center: '创作中心项目',
  zip_upload: '上传文件',
  folder_upload: '上传文件',
}

const defaultActivityReviewSuggestion = '作品目前还需要补充完善，请根据活动要求调整后重新提交。'

type SubmissionMode = 'create_center' | 'upload_file'
type ActivityNoticeKind = AhaToastKind

type CreateCenterProject = {
  id: string
  kind: 'published' | 'draft'
  sourceId: string
  name: string
  updatedAt: string
  updatedAtValue: number
  excerpt: string
}

type RegistrationFormState = {
  nickname: string
  wechat: string
  participationMode: ActivityParticipationMode
  projectIdea: string
}

type SubmissionFormState = {
  title: string
  excerpt: string
  sourceType: ActivitySubmissionSource
}

const initialRegistrationForm: RegistrationFormState = {
  nickname: '',
  wechat: '',
  participationMode: 'solo',
  projectIdea: '',
}

const initialSubmissionForm: SubmissionFormState = {
  title: '',
  excerpt: '',
  sourceType: 'create_center',
}

function goLogin() {
  sessionStorage.setItem('aha:auth-return-to', '/activity')
  window.location.href = '/login'
}

function navigate(to: string, event?: MouseEvent<HTMLAnchorElement>) {
  if (event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
  }
  if (window.location.pathname + window.location.search === to) return
  window.history.pushState({}, '', to)
  window.dispatchEvent(new Event('aha:navigate'))
  window.scrollTo({ top: 0 })
}

function openWorkDetail(path: string) {
  window.open(path, '_blank', 'noopener,noreferrer')
}

function numberLabel(value: number | null | undefined) {
  const count = value ?? 0
  if (count >= 10000) return `${(count / 10000).toFixed(count >= 100000 ? 0 : 1)}万`
  return String(count)
}

function compact(value: string | null | undefined, max: number) {
  const text = (value ?? '').replace(/\s+/g, ' ').trim()
  return text.length > max ? `${text.slice(0, max)}...` : text
}

function postId(post: ApiPost) {
  return String(post.id)
}

function postDetailRouteId(post: ApiPost) {
  return postRouteId(post)
}

function postTitle(post: ApiPost) {
  return compact(post.title || post.excerpt || post.plain_body || post.body || '', 34) || '未命名作品'
}

function postAuthor(post: ApiPost) {
  if (typeof post.author === 'string') return post.author || 'Aha 创作者'
  return post.author?.nickname || 'Aha 创作者'
}

function postAuthorAvatar(post: ApiPost) {
  return typeof post.author === 'string' ? null : post.author?.avatar_url ?? null
}

function postLikeCount(post: ApiPost) {
  return post.like_count ?? post.likeCount ?? 0
}

function postCommentCount(post: ApiPost) {
  return post.comment_count ?? post.commentCount ?? 0
}

function postCover(post: ApiPost) {
  const candidates = [
    post.cover_image_url,
    post.image_url,
    ...(post.image_urls ?? []),
    ...(post.images ?? []),
  ]
  return candidates.find((url): url is string => Boolean(url))
}

function ActivityAvatar({ src, name, className = 'aha-mini-avatar' }: { src?: string | null; name: string; className?: string }) {
  const initial = name.trim().slice(0, 1).toUpperCase() || 'A'
  return src ? <img className={className} src={src} alt="" /> : <span className={className}>{initial}</span>
}

function hasConfiguredActivityContent(activity: ActivityDetail) {
  if (!activity.id || !activity.title) return false
  if (activity.stage === 'review_voting' || activity.stage === 'awarded') return true
  return Boolean(
    activity.theme.trim() ||
    activity.slogan.trim() ||
    activity.contentHtml.trim() ||
    activity.posterUrl.trim() ||
    activity.prizes.length,
  )
}

function registrationAction(activity: ActivityDetail, currentUser: UserMe | null) {
  if (activity.registration) return { label: '已报名', disabled: true }
  if (activity.participantCount >= activity.participantLimit) return { label: '名额已满', disabled: true }
  if (!activity.registrationEnabled) return { label: '报名已结束', disabled: true }
  if (!currentUser) return { label: '登录后报名', disabled: false }
  return { label: '报名参加', disabled: false }
}

function submissionAction(activity: ActivityDetail, currentUser: UserMe | null) {
  if (!activity.submissionEnabled) return { label: '提交已截止', disabled: true }
  if (!currentUser) return { label: '登录后提交', disabled: false }
  if (!activity.mySubmission) return { label: '提交作品', disabled: false }
  if (activity.mySubmission.status === 'rejected') return { label: '修改后重新提交', disabled: false }
  return { label: '修改提交', disabled: false }
}

function submissionModeFromSource(sourceType: ActivitySubmissionSource): SubmissionMode {
  return sourceType === 'create_center' ? 'create_center' : 'upload_file'
}

function submissionModeIcon(mode: SubmissionMode) {
  return mode === 'create_center' ? <Code2 size={18} /> : <UploadCloud size={18} />
}

function cleanFileProjectName(name: string) {
  return name.replace(/\.(zip|html|htm)$/i, '').replace(/[-_]+/g, ' ').trim()
}

function projectUpdatedAtValue(value: string | null | undefined) {
  const timestamp = Date.parse(value ?? '')
  return Number.isFinite(timestamp) ? timestamp : 0
}

function formatProjectUpdatedAt(value: string | null | undefined) {
  const timestamp = projectUpdatedAtValue(value)
  if (!timestamp) return '最近更新'
  const date = new Date(timestamp)
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function isHtmlProjectPost(post: ApiPost) {
  const contentType = String(post.content_type ?? post.contentType ?? '').toUpperCase()
  if (contentType === 'AI_SKILL') return false
  return (
    post.content_type === 'HTML' ||
    post.content_type === 'AI_TOOL' ||
    post.contentType === 'HTML' ||
    post.contentType === 'AI_TOOL' ||
    post.type === 'html' ||
    Boolean(post.web_project_render_url || post.webProjectRenderUrl || post.project_files?.length)
  )
}

function createProjectFromPost(post: ApiPost): CreateCenterProject {
  const updatedAtSource = post.updated_at || post.updatedAt || post.created_at || post.createdAt
  return {
    id: `post-${post.id}`,
    kind: 'published',
    sourceId: String(post.id),
    name: postTitle(post),
    updatedAt: formatProjectUpdatedAt(updatedAtSource),
    updatedAtValue: projectUpdatedAtValue(updatedAtSource),
    excerpt: compact(post.excerpt || post.plain_body || post.body || '已发布的 HTML 项目。', 120),
  }
}

function createProjectFromDraft(session: HtmlDraftSessionSummary): CreateCenterProject {
  const updatedAtSource = session.updatedAt || session.createdAt
  return {
    id: `draft-${session.sessionId}`,
    kind: 'draft',
    sourceId: session.sessionId,
    name: compact(session.title || session.plainBody || '未命名草稿', 34),
    updatedAt: formatProjectUpdatedAt(updatedAtSource),
    updatedAtValue: projectUpdatedAtValue(updatedAtSource),
    excerpt: compact(session.plainBody || session.lastMessage || 'HTML 草稿项目。', 120),
  }
}

function ActivityWorkCard({
  submission,
  index,
  likeBusy,
  onToggleLike,
  onShare,
}: {
  submission: ActivitySubmission
  index: number
  likeBusy: boolean
  onToggleLike: (submission: ActivitySubmission) => void
  onShare: (submission: ActivitySubmission) => void
}) {
  const post = submission.post
  const id = postDetailRouteId(post)
  const cover = postCover(post)
  const author = postAuthor(post)
  const liked = submission.votedByMe
  const openDetailPath = `/works/${encodeURIComponent(id)}`
  return (
    <article
      className={`aha-work-card activity-work-card tone-${index % 5}`}
      role="link"
      tabIndex={0}
      onClick={() => openWorkDetail(openDetailPath)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          openWorkDetail(openDetailPath)
        }
      }}
    >
      <div className="activity-work-link">
        <div className="aha-work-cover">
          {cover ? (
            <img src={cover} alt="" loading="lazy" />
          ) : (
            <div className="aha-work-cover-fallback">
              <Code2 size={34} />
              <span>Web Work</span>
            </div>
          )}
        </div>
        <h2>{postTitle(post)}</h2>
      </div>
      <footer>
        <span className="aha-work-author">
          <ActivityAvatar src={postAuthorAvatar(post)} name={author} />
          <em>{author}</em>
        </span>
        <button
          className={`activity-work-action ${liked ? 'is-active' : ''}`}
          type="button"
          disabled={likeBusy}
          onClick={(event) => {
            event.stopPropagation()
            onToggleLike(submission)
          }}
        >
          <Heart size={15} fill={liked ? 'currentColor' : 'none'} /> {numberLabel(submission.voteCount)}
        </button>
        <button
          className="activity-work-action"
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            openWorkDetail(openDetailPath)
          }}
        >
          <MessageCircle size={15} /> {numberLabel(postCommentCount(post))}
        </button>
        <button
          className="activity-work-action"
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            onShare(submission)
          }}
        >
          <Share2 size={15} /> 分享
        </button>
      </footer>
    </article>
  )
}

export function AhaPage({ showNotice }: { showNotice?: (notice: string | UserError, kind?: ActivityNoticeKind) => void }) {
  const [activity, setActivity] = useState<ActivityDetail | null>(null)
  const [submissions, setSubmissions] = useState<ActivitySubmission[]>([])
  const [submissionsLoadingMore, setSubmissionsLoadingMore] = useState(false)
  const [submissionsHasMore, setSubmissionsHasMore] = useState(false)
  const [submissionsNextPage, setSubmissionsNextPage] = useState(1)
  const [currentUser, setCurrentUser] = useState<UserMe | null>(null)
  const [loading, setLoading] = useState(true)
  const [noActivity, setNoActivity] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | UserError>('')
  const [notice, setNotice] = useState('')
  const [registrationOpen, setRegistrationOpen] = useState(false)
  const [submissionOpen, setSubmissionOpen] = useState(false)
  const [groupOpen, setGroupOpen] = useState(false)
  const [claimOpen, setClaimOpen] = useState(false)
  const [registrationForm, setRegistrationForm] = useState<RegistrationFormState>(initialRegistrationForm)
  const [submissionForm, setSubmissionForm] = useState<SubmissionFormState>(initialSubmissionForm)
  const [selectedUploadLabel, setSelectedUploadLabel] = useState('')
  const [createCenterProjects, setCreateCenterProjects] = useState<CreateCenterProject[]>([])
  const [projectsLoading, setProjectsLoading] = useState(false)
  const [projectsLoadingMore, setProjectsLoadingMore] = useState(false)
  const [projectsHasMore, setProjectsHasMore] = useState(false)
  const [projectsNextPage, setProjectsNextPage] = useState(1)
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [projectSearch, setProjectSearch] = useState('')
  const [selectedUploadFiles, setSelectedUploadFiles] = useState<File[]>([])
  const [likeBusyIds, setLikeBusyIds] = useState<Set<string>>(() => new Set())
  const uploadInputRef = useRef<HTMLInputElement | null>(null)
  const submissionsLoadMoreRef = useRef<HTMLDivElement>(null)
  const projectLoadMoreRef = useRef<HTMLDivElement>(null)
  const showActivityNotice = (noticeValue: string | UserError, kind: ActivityNoticeKind = 'status') => {
    showNotice?.(noticeValue, kind)
  }

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      setNoActivity(false)
      try {
        const [user, data] = await Promise.all([
          fetchMe({ force: true }).catch(() => null),
          fetchAhaActivity(),
        ])
        if (!active) return
        setCurrentUser(user)
        if (!data || !hasConfiguredActivityContent(data)) {
          setActivity(null)
          setSubmissions([])
          setNoActivity(true)
          return
        }
        const votePage = data.stage === 'review_voting'
          ? await fetchAhaActivitySubmissionsPage({ page: 0, size: ACTIVITY_PAGE_SIZE })
          : null
        if (!active) return
        setActivity(data)
        setSubmissions(votePage?.items ?? [])
        setSubmissionsHasMore(Boolean(votePage?.has_next))
        setSubmissionsNextPage(1)
        setRegistrationForm((prev) => ({
          ...prev,
          nickname: prev.nickname || user?.display_name || '',
        }))
        if (data.mySubmission) {
          setSubmissionForm({
            title: data.mySubmission.title,
            excerpt: data.mySubmission.excerpt,
            sourceType: data.mySubmission.sourceType,
          })
        }
      } catch (loadError) {
        if (!active) return
        setError(toUserError(loadError, '活动信息加载失败'))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [])

  const loadMoreSubmissions = useCallback(() => {
    if (submissionsLoadingMore || !submissionsHasMore) return
    setSubmissionsLoadingMore(true)
    fetchAhaActivitySubmissionsPage({ page: submissionsNextPage, size: ACTIVITY_PAGE_SIZE })
      .then((page) => {
        setSubmissions((current) => {
          const existingIds = new Set(current.map((item) => item.id))
          return [...current, ...page.items.filter((item) => !existingIds.has(item.id))]
        })
        setSubmissionsHasMore(page.has_next)
        setSubmissionsNextPage((current) => current + 1)
      })
      .catch((err) => setError(toUserError(err, '活动信息加载失败')))
      .finally(() => setSubmissionsLoadingMore(false))
  }, [submissionsHasMore, submissionsLoadingMore, submissionsNextPage])

  useInfiniteSentinel(submissionsLoadMoreRef, activity?.stage === 'review_voting' && submissionsHasMore && !submissionsLoadingMore, loadMoreSubmissions)

  useEffect(() => {
    if (!submissionOpen || submissionModeFromSource(submissionForm.sourceType) !== 'create_center' || !currentUser) return undefined
    let active = true
    async function loadCreateCenterProjects() {
      setProjectsLoading(true)
      try {
        const [postResult, draftResult] = await Promise.allSettled([
          fetchMyPosts({ status: 'APPROVED', page: 0, size: ACTIVITY_PROJECT_PAGE_SIZE }),
          fetchHtmlDraftSessions({ page: 0, size: ACTIVITY_PROJECT_PAGE_SIZE }),
        ])
        if (!active) return
        const publishedProjects = postResult.status === 'fulfilled'
          ? postResult.value.items.filter(isHtmlProjectPost).map(createProjectFromPost)
          : []
        const draftProjects = draftResult.status === 'fulfilled'
          ? draftResult.value.items.map(createProjectFromDraft)
          : []
        const nextProjects = [...draftProjects, ...publishedProjects]
          .sort((left, right) => right.updatedAtValue - left.updatedAtValue)
        setCreateCenterProjects(nextProjects)
        setProjectsHasMore(
          (postResult.status === 'fulfilled' && postResult.value.has_next)
          || (draftResult.status === 'fulfilled' && draftResult.value.has_next),
        )
        setProjectsNextPage(1)
        setSelectedProjectId((currentId) => {
          const nextId = nextProjects.some((project) => project.id === currentId) ? currentId : nextProjects[0]?.id ?? ''
          const nextProject = nextProjects.find((project) => project.id === nextId)
          if (nextProject && nextId !== currentId) {
            setSubmissionForm((prev) => prev.sourceType === 'create_center'
              ? {
                  ...prev,
                  title: nextProject.name,
                }
              : prev)
          }
          return nextId
        })
      } finally {
        if (active) setProjectsLoading(false)
      }
    }
    void loadCreateCenterProjects()
    return () => {
      active = false
    }
  }, [currentUser, submissionForm.sourceType, submissionOpen])

  const loadMoreCreateCenterProjects = useCallback(() => {
    if (!submissionOpen || submissionModeFromSource(submissionForm.sourceType) !== 'create_center' || projectsLoading || projectsLoadingMore || !projectsHasMore) return
    setProjectsLoadingMore(true)
    Promise.allSettled([
      fetchMyPosts({ status: 'APPROVED', page: projectsNextPage, size: ACTIVITY_PROJECT_PAGE_SIZE }),
      fetchHtmlDraftSessions({ page: projectsNextPage, size: ACTIVITY_PROJECT_PAGE_SIZE }),
    ])
      .then(([postResult, draftResult]) => {
        const publishedProjects = postResult.status === 'fulfilled'
          ? postResult.value.items.filter(isHtmlProjectPost).map(createProjectFromPost)
          : []
        const draftProjects = draftResult.status === 'fulfilled'
          ? draftResult.value.items.map(createProjectFromDraft)
          : []
        const nextProjects = [...draftProjects, ...publishedProjects]
        setCreateCenterProjects((current) => {
          const unique = new Map<string, CreateCenterProject>()
          ;[...current, ...nextProjects].forEach((project) => {
            if (!unique.has(project.id)) unique.set(project.id, project)
          })
          return Array.from(unique.values()).sort((left, right) => right.updatedAtValue - left.updatedAtValue)
        })
        setProjectsHasMore(
          (postResult.status === 'fulfilled' && postResult.value.has_next)
          || (draftResult.status === 'fulfilled' && draftResult.value.has_next),
        )
        setProjectsNextPage((current) => current + 1)
      })
      .finally(() => setProjectsLoadingMore(false))
  }, [projectsHasMore, projectsLoading, projectsLoadingMore, projectsNextPage, submissionForm.sourceType, submissionOpen])

  useInfiniteSentinel(projectLoadMoreRef, submissionOpen && submissionModeFromSource(submissionForm.sourceType) === 'create_center' && projectsHasMore && !projectsLoading && !projectsLoadingMore, loadMoreCreateCenterProjects)

  const registration = activity?.registration ?? null
  const registrationButton = useMemo(() => activity ? registrationAction(activity, currentUser) : { label: '加载中', disabled: true }, [activity, currentUser])
  const submissionButton = useMemo(() => activity ? submissionAction(activity, currentUser) : { label: '加载中', disabled: true }, [activity, currentUser])
  const submissionMode = submissionModeFromSource(submissionForm.sourceType)
  const visibleCreateCenterProjects = useMemo(() => {
    const keyword = projectSearch.trim().toLowerCase()
    if (!keyword) return createCenterProjects
    return createCenterProjects.filter((project) => (
      project.name.toLowerCase().includes(keyword) ||
      project.updatedAt.toLowerCase().includes(keyword)
    ))
  }, [createCenterProjects, projectSearch])

  const openSubmissionDialog = (sourceType?: ActivitySubmissionSource) => {
    if (!activity) return
    const current = activity.mySubmission
    const nextSourceType = sourceType ?? current?.sourceType ?? 'create_center'
    const nextProject = nextSourceType === 'create_center'
      ? createCenterProjects.find((project) => project.id === selectedProjectId) ?? createCenterProjects[0]
      : null
    setSubmissionForm({
      title: current?.title || nextProject?.name || '',
      excerpt: current?.excerpt || '',
      sourceType: nextSourceType,
    })
    setSelectedProjectId(nextProject?.id ?? '')
    setProjectSearch('')
    setSelectedUploadLabel('')
    setSelectedUploadFiles([])
    setError('')
    setNotice('')
    setSubmissionOpen(true)
  }

  const submitRegistration = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!activity || !currentUser) return
    setError('')
    setNotice('')
    const nickname = registrationForm.nickname.trim()
    const wechat = registrationForm.wechat.trim()
    if (!nickname) {
      setError('请填写昵称')
      return
    }
    if (!wechat) {
      setError('请填写微信号')
      return
    }
    setSubmitting(true)
    try {
      const created = await submitAhaRegistration({
        nickname,
        wechat,
        participationMode: registrationForm.participationMode,
        projectIdea: registrationForm.projectIdea.trim() || undefined,
      })
      setActivity({
        ...activity,
        registration: created,
        participantCount: Math.min(activity.participantLimit, activity.registration ? activity.participantCount : activity.participantCount + 1),
      })
      setNotice('报名成功，选手群入口已打开')
      setRegistrationOpen(false)
      setGroupOpen(true)
    } catch (submitError) {
      setError(toUserError(submitError, '报名失败'))
    } finally {
      setSubmitting(false)
    }
  }

  async function publishDraftAndSubmit(sessionId: string, title: string, excerpt: string, sourceType: ActivitySubmissionSource) {
    const published = await publishHtmlDraftSession(sessionId, {
      title,
      category: 'OTHER',
    })
    if (published.activitySubmission) return published.activitySubmission
    if (published.postId == null) throw new Error('发布作品未返回帖子 ID')
    return submitAhaActivitySubmission({
      postId: published.postId,
      title,
      excerpt,
      sourceType,
    })
  }

  async function importUploadAndSubmit(files: File[], title: string, excerpt: string, sourceType: ActivitySubmissionSource) {
    const isZip = sourceType === 'zip_upload'
    const imported = await importHtmlDraftProject(isZip ? { zip: files[0] } : { files })
    if (!imported.sessionId) throw new Error('上传项目未返回草稿会话')
    return publishDraftAndSubmit(imported.sessionId, title, excerpt, sourceType)
  }

  const submitProject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!activity || !currentUser) return
    setError('')
    setNotice('')
    const title = submissionForm.title.trim()
    const excerpt = submissionForm.excerpt.trim()
    if (!title) {
      setError('请填写作品名称')
      return
    }
    if (!excerpt) {
      setError('请填写作品简介')
      return
    }
    if (submissionForm.sourceType === 'create_center' && !selectedProjectId) {
      setError('请选择一个创作中心项目')
      return
    }
    if (submissionForm.sourceType !== 'create_center' && !selectedUploadFiles.length) {
      setError('请上传 zip 或项目文件夹')
      return
    }
    setSubmitting(true)
    try {
      let created: ActivitySubmission
      if (submissionForm.sourceType === 'create_center') {
        const selectedProject = createCenterProjects.find((project) => project.id === selectedProjectId)
        if (!selectedProject) throw new Error('请选择一个创作中心项目')
        created = selectedProject.kind === 'published'
          ? await submitAhaActivitySubmission({ postId: selectedProject.sourceId, title, excerpt, sourceType: 'create_center' })
          : await publishDraftAndSubmit(selectedProject.sourceId, title, excerpt, 'create_center')
      } else {
        created = await importUploadAndSubmit(selectedUploadFiles, title, excerpt, submissionForm.sourceType)
      }
      setActivity({
        ...activity,
        mySubmission: created,
        submissionCount: activity.mySubmission ? activity.submissionCount : activity.submissionCount + 1,
      })
      setNotice('作品已提交，等待后台审核')
      setSubmissionOpen(false)
    } catch (submitError) {
      setError(toUserError(submitError, '作品提交失败'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleRegistrationAction = () => {
    if (!activity || registrationButton.disabled) return
    setError('')
    setNotice('')
    if (!currentUser) {
      goLogin()
      return
    }
    if (activity.registration) {
      setGroupOpen(true)
      return
    }
    setRegistrationOpen(true)
  }

  const handleSubmissionAction = () => {
    if (!activity || submissionButton.disabled) return
    setError('')
    setNotice('')
    if (!currentUser) {
      goLogin()
      return
    }
    openSubmissionDialog()
  }

  const handleUploadChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? [])
    if (!files.length) {
      setSelectedUploadLabel('')
      setSelectedUploadFiles([])
      return
    }
    const firstFile = files[0]
    const isZip = files.length === 1 && /\.zip$/i.test(firstFile.name)
    const sourceType: ActivitySubmissionSource = isZip ? 'zip_upload' : 'folder_upload'
    setSelectedProjectId('')
    setSelectedUploadFiles(files)
    setSubmissionForm((prev) => ({
      ...prev,
      sourceType,
      title: prev.title || cleanFileProjectName(firstFile.name),
    }))
    setSelectedUploadLabel(isZip ? `已选择 ${firstFile.name}` : `已选择 ${files.length} 个文件`)
  }

  const chooseSubmissionMode = (mode: SubmissionMode) => {
    setError('')
    if (mode === 'create_center') {
      const fallbackProject = createCenterProjects.find((project) => project.id === selectedProjectId) ?? createCenterProjects[0]
      setSelectedUploadLabel('')
      setSelectedUploadFiles([])
      setSubmissionForm((prev) => ({
        ...prev,
        sourceType: 'create_center',
        title: prev.title || fallbackProject?.name || '',
      }))
      return
    }
    setSubmissionForm((prev) => ({ ...prev, sourceType: prev.sourceType === 'create_center' ? 'zip_upload' : prev.sourceType }))
    uploadInputRef.current?.click()
  }

  const selectCreateCenterProject = (project: CreateCenterProject) => {
    setSelectedProjectId(project.id)
    setSelectedUploadLabel('')
    setSelectedUploadFiles([])
    setSubmissionForm((prev) => ({
      ...prev,
      sourceType: 'create_center',
      title: project.name,
    }))
  }

  const toggleLike = async (submission: ActivitySubmission) => {
    const id = submission.id
    if (!currentUser) {
      showActivityNotice('请先登录后再投人气票')
      return
    }
    if (likeBusyIds.has(id)) return
    setLikeBusyIds((current) => new Set(current).add(id))
    const liked = submission.votedByMe
    try {
      const updated = liked
        ? await unlikeAhaActivitySubmission(id)
        : await likeAhaActivitySubmission(id)
      setSubmissions((current) => current.map((item) => item.id === id ? updated : item))
    } catch (likeError) {
      showActivityNotice(toUserError(likeError, '投票失败，请稍后重试'), 'error')
    } finally {
      setLikeBusyIds((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
    }
  }

  const shareSubmission = async (submission: ActivitySubmission) => {
    const id = postDetailRouteId(submission.post)
    const url = `${window.location.origin}/works/${encodeURIComponent(id)}`
    const text = `${postTitle(submission.post)}\nAha！用AI心想事成 邀请你体验AI应用！${url}`
    try {
      await navigator.clipboard.writeText(text)
      showActivityNotice('分享内容已复制')
    } catch (shareError) {
      showActivityNotice(toUserError(shareError, '复制失败'), 'error')
    }
  }

  const groupRegistration: ActivityRegistration | null = activity?.registration ?? registration

  if (loading) {
    return (
      <section className="activity-page" aria-label="活动页">
        <section className="activity-state" aria-label="活动加载中">
          <Loader2 size={24} />
          <span>正在加载活动信息</span>
        </section>
      </section>
    )
  }

  if (!activity) {
    if (noActivity) {
      return (
        <section className="activity-page activity-page-empty" aria-label="活动页">
          <section className="activity-empty-state" aria-label="暂无活动">
            <CalendarDays size={28} />
            <h1>暂无活动</h1>
          </section>
        </section>
      )
    }
    return (
      <section className="activity-page" aria-label="活动页">
        <section className="activity-state" aria-label="活动加载失败">
          <span>{error ? toUserError(error, '活动信息加载失败').message : '活动信息加载失败'}</span>
        </section>
      </section>
    )
  }

  const renderPosterTextLayout = (kind: 'registration' | 'building') => (
    <section className="activity-layout" aria-label={`${activity.title} 活动详情`}>
      <main className="activity-main">
        {activity.posterUrl ? (
          <figure className="activity-poster">
            <img src={activity.posterUrl} alt={`${activity.title} 海报`} />
          </figure>
        ) : null}
        <article
          className="activity-rich-text"
          aria-label="活动正文"
          dangerouslySetInnerHTML={{ __html: activity.contentHtml }}
        />
      </main>

      <aside className="activity-action-card" aria-label={kind === 'registration' ? '活动报名与奖项' : '活动提交与奖项'}>
        <header className="activity-card-header">
          <div className="activity-card-kicker">
            <span>{activity.shortTitle}</span>
          </div>
          <h1>{activity.theme}</h1>
          <p>{activity.slogan}</p>
        </header>

        {kind === 'registration' ? (
          <section className="activity-card-section" aria-label="报名状态">
            <div className="activity-status-head">
              <span>报名人数</span>
              <strong>{activity.participantCount} / {activity.participantLimit}</strong>
            </div>
            {activity.registration ? (
              <div className="activity-registration-note">
                <CheckCircle2 size={18} />
                <span>已报名：{activity.registration.nickname}</span>
              </div>
            ) : null}
            {notice ? <AhaToast variant="inline">{notice}</AhaToast> : null}
            {error ? <AhaToast kind="error" variant="inline" error={error} /> : null}
            {activity.registration ? (() => {
              const groupQrUrl = activity.registration?.groupQrUrl || activity.groupQrUrl
              return groupQrUrl ? (
                <section className="activity-card-qa activity-card-player-group" aria-label="本次活动选手群二维码">
                  <img src={groupQrUrl} alt="本次活动选手群二维码" />
                  <span>本次活动选手群</span>
                </section>
              ) : null
            })() : (
              <>
                <button className="activity-primary-action" type="button" disabled={registrationButton.disabled} onClick={handleRegistrationAction}>
                  {registrationButton.label}
                </button>
                {activity.qaGroupQrUrl ? (
                  <section className="activity-card-qa" aria-label="本次活动答疑群二维码">
                    <img src={activity.qaGroupQrUrl} alt="本次活动答疑群二维码" />
                    <span>本次活动答疑群</span>
                  </section>
                ) : null}
              </>
            )}
          </section>
        ) : (
          <section className="activity-card-section" aria-label="提交状态">
            <div className="activity-status-head">
              <span>已提交作品</span>
              <strong>{activity.submissionCount}</strong>
            </div>
            {(() => {
              const mySubmission = activity.mySubmission
              const reviewSuggestion = mySubmission?.status === 'rejected'
                ? mySubmission.reviewSuggestion || mySubmission.rejectReason || defaultActivityReviewSuggestion
                : ''
              return mySubmission ? (
                <div className={`activity-submission-panel status-${mySubmission.status}`}>
                  <div>
                    <span>{mySubmission.statusLabel}</span>
                    <strong>{mySubmission.title}</strong>
                    <em>{submissionSourceLabels[mySubmission.sourceType]}</em>
                  </div>
                  {reviewSuggestion ? <p>{reviewSuggestion}</p> : null}
                  {mySubmission.status === 'approved' ? (
                    <a href={`/works/${encodeURIComponent(postDetailRouteId(mySubmission.post))}`} target="_blank" rel="noreferrer">
                      查看作品 <ExternalLink size={14} />
                    </a>
                  ) : null}
                </div>
              ) : null
            })()}
            {notice ? <AhaToast variant="inline">{notice}</AhaToast> : null}
            {error ? <AhaToast kind="error" variant="inline" error={error} /> : null}
            <button className="activity-primary-action" type="button" disabled={submissionButton.disabled} onClick={handleSubmissionAction}>
              {submissionButton.label}
            </button>
          </section>
        )}

        <section className="activity-card-section" aria-label="奖项">
          <div className="activity-card-section-head">
            <Gift size={18} />
            <h2>奖项</h2>
          </div>
          <div className="activity-prize-list">
            {activity.prizes.map((prize) => (
              <div className="activity-prize-row" key={prize.title}>
                <span>{prize.title}</span>
                <strong>{prize.value}</strong>
                {prize.note ? <em>{prize.note}</em> : null}
              </div>
            ))}
          </div>
        </section>

      </aside>
    </section>
  )

  const renderVotingStage = () => (
    <section className="activity-page activity-page-flow" aria-label="活动投票页">
      <header className="activity-vote-hero">
        <div>
          <div className="activity-card-kicker">
            <span>{activity.shortTitle}</span>
            <span>{activity.stageLabel}</span>
          </div>
          <h1>人气票投票</h1>
        </div>
        <div className="activity-vote-stats" aria-label="活动投票数据">
          <div>
            <span>参赛作品</span>
            <strong>{activity.submissionCount}</strong>
          </div>
          <div>
            <span>实时人气票</span>
            <strong>{numberLabel(submissions.reduce((sum, item) => sum + item.voteCount, 0))}</strong>
          </div>
        </div>
      </header>

      <section className="aha-work-grid activity-work-grid" aria-label="活动作品列表">
        {submissions.map((submission, index) => (
          <ActivityWorkCard
            key={submission.id}
            submission={submission}
            index={index}
            likeBusy={likeBusyIds.has(submission.id)}
            onToggleLike={toggleLike}
            onShare={shareSubmission}
          />
        ))}
        <div className="activity-load-more-sentinel" ref={submissionsLoadMoreRef} aria-hidden="true" />
        {submissionsLoadingMore ? <section className="activity-state">正在加载更多作品</section> : null}
        {submissions.length === 0 ? (
          <section className="activity-state" aria-label="暂无活动作品">
            <span>暂无已通过的活动作品</span>
          </section>
        ) : null}
      </section>
    </section>
  )

  const renderAwardCard = (award: ActivityAward) => {
    const cover = postCover(award.post)
    const id = postDetailRouteId(award.post)
    const author = award.winnerName || postAuthor(award.post)
    const avatar = award.winnerAvatarUrl ?? postAuthorAvatar(award.post)
    const detailPath = `/works/${encodeURIComponent(id)}`
    return (
      <a className="activity-award-card" key={award.id} href={detailPath} target="_blank" rel="noreferrer">
        <div className="activity-award-rank">
          <div className="activity-award-rank-title">
            <Trophy size={22} />
            <span>{award.title}</span>
          </div>
          <strong>{award.prizeValue}</strong>
        </div>
        <div className="aha-work-card activity-award-work">
          <div className="aha-work-cover activity-award-cover">
            {cover ? (
              <img src={cover} alt="" loading="lazy" />
            ) : (
              <div className="aha-work-cover-fallback">
                <Code2 size={34} />
                <span>Web Work</span>
              </div>
            )}
          </div>
          <h2>{postTitle(award.post)}</h2>
          <footer>
            <span className="aha-work-author">
              <ActivityAvatar src={avatar} name={author} />
              <em>{author}</em>
            </span>
            <span title="收藏数"><Bookmark size={15} /> {numberLabel(postLikeCount(award.post))}</span>
            <span><MessageCircle size={15} /> {numberLabel(postCommentCount(award.post))}</span>
          </footer>
        </div>
      </a>
    )
  }

  const renderAwardStage = () => (
    <section className="activity-page activity-page-awards" aria-label="活动获奖通报">
      <section className="activity-award-summary" aria-label="活动结果摘要">
        <div>
          <span>榜单发布时间</span>
          <strong>{activity.awardSummary ? new Date(activity.awardSummary.publishedAt).toLocaleDateString('zh-CN') : '待公布'}</strong>
        </div>
        <div>
          <span>同步精选</span>
          <strong>{activity.awardSummary?.featuredSyncedCount ?? 0}</strong>
        </div>
      </section>

      <section className="activity-award-grid" aria-label="获奖作品">
        {activity.awards.map(renderAwardCard)}
      </section>
      {activity.myAward ? (
        <footer className="activity-award-claim-footer">
          <button className="activity-primary-action" type="button" onClick={() => setClaimOpen(true)}>
            联系客服领奖
          </button>
        </footer>
      ) : null}
    </section>
  )

  return (
    <>
      {activity.stage === 'registration' ? (
        <section className="activity-page" aria-label="活动页">{renderPosterTextLayout('registration')}</section>
      ) : null}
      {activity.stage === 'building' ? (
        <section className="activity-page" aria-label="活动页">{renderPosterTextLayout('building')}</section>
      ) : null}
      {activity.stage === 'review_voting' ? renderVotingStage() : null}
      {activity.stage === 'awarded' ? renderAwardStage() : null}

      {registrationOpen ? (
        <div className="aha-modal-backdrop activity-modal-backdrop">
          <form className="activity-dialog activity-registration-dialog" role="dialog" aria-modal="true" aria-labelledby="activity-registration-title" onSubmit={submitRegistration}>
            <header>
              <div>
                <p>{activity.title}</p>
                <h2 id="activity-registration-title">活动报名</h2>
              </div>
              <button className="activity-icon-button" type="button" onClick={() => setRegistrationOpen(false)} aria-label="关闭报名">
                <X size={18} />
              </button>
            </header>
            <div className="activity-dialog-scroll">
              <label>
                <span>昵称</span>
                <input value={registrationForm.nickname} onChange={(event) => setRegistrationForm({ ...registrationForm, nickname: event.target.value })} maxLength={32} placeholder="你希望展示的名字" />
              </label>
              <label>
                <span>微信号</span>
                <input value={registrationForm.wechat} onChange={(event) => setRegistrationForm({ ...registrationForm, wechat: event.target.value })} maxLength={64} placeholder="用于加入选手群" />
              </label>
              <fieldset>
                <legend>参赛方式</legend>
                <div className="activity-mode-options">
                  {(Object.keys(participationLabels) as ActivityParticipationMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className={registrationForm.participationMode === mode ? 'is-selected' : ''}
                      onClick={() => setRegistrationForm({ ...registrationForm, participationMode: mode })}
                      aria-pressed={registrationForm.participationMode === mode}
                    >
                      {participationLabels[mode]}
                    </button>
                  ))}
                </div>
                {registrationForm.participationMode === 'match' ? (
                  <p className="activity-field-help">比赛开始时将会为您随机分配一位队友并提供联系方式。</p>
                ) : null}
              </fieldset>
              <label>
                <span>作品方向</span>
                <textarea value={registrationForm.projectIdea} onChange={(event) => setRegistrationForm({ ...registrationForm, projectIdea: event.target.value })} maxLength={240} placeholder="非必填：可以先写一个粗略想法，后续还可以继续打磨" />
              </label>
              {error ? <AhaToast kind="error" variant="inline" error={error} /> : null}
            </div>
            <footer className="activity-dialog-footer">
              <button className="activity-primary-action" type="submit" disabled={submitting}>
                {submitting ? '提交中' : '提交报名'}
              </button>
            </footer>
          </form>
        </div>
      ) : null}

      {submissionOpen ? (
        <div className="aha-modal-backdrop activity-modal-backdrop">
          <form className="activity-dialog activity-submission-dialog" role="dialog" aria-modal="true" aria-labelledby="activity-submission-title" onSubmit={submitProject}>
            <header>
              <div>
                <p>{activity.title}</p>
                <h2 id="activity-submission-title">{activity.mySubmission ? '修改提交' : '提交作品'}</h2>
              </div>
              <button className="activity-icon-button" type="button" onClick={() => setSubmissionOpen(false)} aria-label="关闭提交">
                <X size={18} />
              </button>
            </header>
            <div className="activity-dialog-scroll">
              <section className="activity-upload-options" aria-label="提交方式">
                {(['create_center', 'upload_file'] as SubmissionMode[]).map((mode) => (
                  <button
                    key={mode}
                    className={submissionMode === mode ? 'is-selected' : ''}
                    type="button"
                    onClick={() => chooseSubmissionMode(mode)}
                  >
                    {submissionModeIcon(mode)}
                    <span>{mode === 'create_center' ? '创作中心项目' : '上传文件'}</span>
                  </button>
                ))}
              </section>
              <input
                ref={uploadInputRef}
                className="activity-hidden-input"
                type="file"
                multiple
                accept=".zip,.html,.htm,.css,.js,.json,.png,.jpg,.jpeg,.webp,.svg"
                onChange={handleUploadChange}
              />
              {submissionMode === 'create_center' ? (
                <section className="activity-project-picker" aria-label="选择创作中心项目">
                  <label className="activity-project-search">
                    <span>搜索项目</span>
                    <input value={projectSearch} onChange={(event) => setProjectSearch(event.target.value)} placeholder="输入项目名称或更新时间" />
                  </label>
                  <div className="activity-project-list">
                    {projectsLoading ? <p>正在读取创作中心项目</p> : null}
                    {!projectsLoading && visibleCreateCenterProjects.map((project) => (
                      <button
                        className={selectedProjectId === project.id ? 'is-selected' : ''}
                        type="button"
                        key={project.id}
                        onClick={() => selectCreateCenterProject(project)}
                      >
                        <strong>{project.name}</strong>
                        <time>{project.updatedAt}</time>
                      </button>
                    ))}
                    <div className="activity-project-sentinel" ref={projectLoadMoreRef} aria-hidden="true" />
                    {projectsLoadingMore ? <p>正在加载更多项目</p> : null}
                    {!projectsLoading && visibleCreateCenterProjects.length === 0 ? <p>没有找到匹配项目</p> : null}
                  </div>
                </section>
              ) : (
                <section className="activity-file-picker" aria-label="上传活动作品文件">
                  <button type="button" onClick={() => uploadInputRef.current?.click()}>
                    <UploadCloud size={18} />
                    <span>上传文件</span>
                  </button>
                  <p>{selectedUploadLabel || '支持 zip 或项目文件夹。'}</p>
                </section>
              )}
              <label>
                <span>作品名称</span>
                <input value={submissionForm.title} onChange={(event) => setSubmissionForm({ ...submissionForm, title: event.target.value })} maxLength={48} placeholder="给作品起一个清楚的名字" />
              </label>
              <label>
                <span>作品简介</span>
                <textarea value={submissionForm.excerpt} onChange={(event) => setSubmissionForm({ ...submissionForm, excerpt: event.target.value })} maxLength={280} placeholder="说明它解决了什么问题，以及你希望别人如何体验" />
              </label>
              {error ? <AhaToast kind="error" variant="inline" error={error} /> : null}
            </div>
            <footer className="activity-dialog-footer">
              <button className="activity-primary-action" type="submit" disabled={submitting}>
                {submitting ? '提交中' : '提交审核'}
              </button>
            </footer>
          </form>
        </div>
      ) : null}

      {groupOpen ? (
        <div className="aha-modal-backdrop activity-modal-backdrop">
          <section className="activity-dialog activity-group-dialog" role="dialog" aria-modal="true" aria-labelledby="activity-group-title">
            <header>
              <div>
                <p>{activity.title}</p>
                <h2 id="activity-group-title">选手群入口</h2>
              </div>
              <button className="activity-icon-button" type="button" onClick={() => setGroupOpen(false)} aria-label="关闭选手群">
                <X size={18} />
              </button>
            </header>
            <div className="activity-group-qr">
              <QrCode size={24} aria-hidden="true" />
              {groupRegistration?.groupQrUrl || activity.groupQrUrl ? (
                <img src={groupRegistration?.groupQrUrl || activity.groupQrUrl || undefined} alt="选手群二维码" />
              ) : (
                <span>选手群二维码暂未开放</span>
              )}
            </div>
            <p>{groupRegistration ? `${groupRegistration.nickname}，欢迎加入本期选手群。` : '欢迎加入本期选手群。'}</p>
          </section>
        </div>
      ) : null}

      {claimOpen ? (
        <div className="aha-modal-backdrop activity-modal-backdrop">
          <section className="activity-dialog activity-group-dialog" role="dialog" aria-modal="true" aria-labelledby="activity-claim-title">
            <header>
              <div>
                <p>{activity.title}</p>
                <h2 id="activity-claim-title">官方客服领奖</h2>
              </div>
              <button className="activity-icon-button" type="button" onClick={() => setClaimOpen(false)} aria-label="关闭领奖入口">
                <X size={18} />
              </button>
            </header>
            <div className="activity-group-qr">
              <QrCode size={24} aria-hidden="true" />
              {activity.claimQrUrl ? (
                <img src={activity.claimQrUrl} alt="官方客服二维码" />
              ) : (
                <span>领奖入口暂未开放</span>
              )}
            </div>
            <p>{activity.myAward ? `请联系官方客服领取${activity.myAward.title}。` : '获奖选手可通过官方客服完成领奖。'}</p>
          </section>
        </div>
      ) : null}
    </>
  )
}

export default AhaPage
