import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  Check,
  ChevronDown,
  FileText,
  Loader2,
  Search,
  Sparkles,
  WalletCards,
  X,
} from 'lucide-react'
import {
  fetchCreatorEarnings,
  fetchCreatorOverview,
  fetchCreatorPayoutAccount,
  fetchCreatorWorks,
  invalidatePostDetailCache,
  submitCreatorPayoutRequest,
  updateCreatorPayoutAccount,
  type CreatorEarningResponse,
  type CreatorOverviewResponse,
  type CreatorPayoutAccountResponse,
  type CreatorWorkResponse,
} from '../../lib/api'
import {
  fetchCreatorRepresentativeWorks,
  submitCreatorApplication as createCreatorApplication,
  type CreatorRepresentativeWorkOption,
  type CreatorRepresentativeWorkSource,
} from '../../lib/creatorApplicationApi'
import { updateAiToolSnapshotSetting } from '../../lib/toolSnapshotApi'
import { AhaToast, type AhaToastKind } from '../../AhaToast'
import { UserErrorMeta } from '../../components/UserErrorMeta'
import { useInfiniteSentinel } from '../../hooks/useInfiniteSentinel'
import { getApiErrorCode, getApiErrorStatus, toUserError, type UserError } from '../../lib/userError'

type CreatorCenterUser = {
  name: string
  avatarUrl?: string | null
  isCreator: boolean
} | null

const CREATOR_WORK_PAGE_SIZE = 30
const CREATOR_EARNING_PAGE_SIZE = 20

function compact(value: string | null | undefined, max: number) {
  const text = (value ?? '').replace(/\s+/g, ' ').trim()
  return text.length > max ? `${text.slice(0, max)}...` : text
}

function formatNumber(value: number | null | undefined) {
  return new Intl.NumberFormat('zh-CN').format(Math.max(0, value ?? 0))
}

function formatMoneyNumber(cents: number | null | undefined) {
  return ((cents ?? 0) / 100).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function workCoverUrl(work: CreatorWorkResponse) {
  return work.coverUrl
}

function CreatorMetricCard({
  label,
  value,
  note,
  action,
}: {
  label: string
  value: ReactNode
  note: string
  action?: ReactNode
}) {
  return (
    <article className="creator-metric-card">
      <header>
        <span>{label}</span>
        {action}
      </header>
      <strong>{value}</strong>
      <em>{note}</em>
    </article>
  )
}

function CreatorMoneyValue({ cents }: { cents: number | null | undefined }) {
  return (
    <span className="creator-money-value">
      <small>¥</small>
      <span className="creator-serif-number">{formatMoneyNumber(cents)}</span>
    </span>
  )
}

function CreatorMoneyTextValue({ text }: { text: string | null | undefined }) {
  const normalized = (text ?? '').replace(/元\s*$/, '').trim()
  return (
    <span className="creator-money-value">
      <small>¥</small>
      <span className="creator-serif-number">{normalized || '0.0000'}</span>
    </span>
  )
}

function CreatorWorkCard({
  work,
  snapshotSettingBusy,
  onSnapshotSettingChange,
}: {
  work: CreatorWorkResponse
  snapshotSettingBusy: boolean
  onSnapshotSettingChange: (work: CreatorWorkResponse, enabled: boolean) => void
}) {
  const coverUrl = workCoverUrl(work)
  return (
    <article className="create-work-card creator-work-card">
      <div className="create-work-open" role="group" aria-label={work.title}>
        <div className="aha-work-cover">
          {coverUrl ? (
            <img src={coverUrl} alt="" loading="lazy" />
          ) : (
            <div className="aha-work-cover-fallback">
              <FileText size={34} />
              <span>作品</span>
            </div>
          )}
        </div>
        <div className="creator-work-summary">
          <h2><span>{compact(work.title, 72) || '未命名作品'}</span></h2>
          <span className="creator-work-lychee">
            <img src="/inspiration.svg" alt="" aria-hidden="true" />
            <strong className="creator-serif-number">{formatNumber(work.consumedLychee)}</strong>
            <em>灵感</em>
          </span>
        </div>
        {work.workType !== 'AI_SKILL' ? (
          <label className="creator-work-snapshot-setting" onClick={(event) => event.stopPropagation()}>
            <span>允许分享体验结果</span>
            <input
              type="checkbox"
              checked={Boolean(work.allowUsageSnapshots)}
              disabled={snapshotSettingBusy}
              onChange={(event) => onSnapshotSettingChange(work, event.currentTarget.checked)}
            />
          </label>
        ) : null}
      </div>
    </article>
  )
}

function creatorErrorText(error: unknown) {
  const code = getApiErrorCode(error)
  const status = getApiErrorStatus(error)
  const raw = error instanceof Error ? error.message : String(error)
  if (status === 403 || code === 'CREATOR_CENTER_FORBIDDEN') return '当前账号还不是 AI 宝藏工程师。'
  if (status === 401 || code === 'UNAUTHORIZED') return '登录状态已失效，请重新登录。'
  if (code === 'ALREADY_CREATOR' || raw.includes('ALREADY_CREATOR')) return '当前账号已经是平台认证创作者。'
  if (code === 'CREATOR_APPLICATION_PENDING' || raw.includes('CREATOR_APPLICATION_PENDING')) return '你的申请已经提交，正在等待审核。'
  if (code === 'NAME_REQUIRED' || code === 'NAME_INVALID') return '请填写昵称，最多 80 个字。'
  if (code === 'OCCUPATION_REQUIRED' || code === 'OCCUPATION_INVALID') return '请填写职业或创作方向，最多 120 个字。'
  if (code === 'EMAIL_REQUIRED' || code === 'EMAIL_INVALID') return '请填写有效的联系邮箱。'
  if (code.includes('REPRESENTATIVE_WORK')) return '请选择一项代表作品，或填写公开作品链接。'
  if (code.includes('EXTERNAL_URL')) return '请填写无需登录即可访问的 HTTP 或 HTTPS 作品链接。'
  if (code.includes('WECHAT')) return '请填写微信号。'
  if (code.includes('REASON')) return '请填写申请原因。'
  return toUserError(error, '创作者中心加载失败').message
}

function creatorUserError(error: unknown) {
  return {
    ...toUserError(error, '创作者中心加载失败'),
    message: creatorErrorText(error),
  }
}

export function CreatorCenterPage({
  authReady = true,
  currentUser,
  embedded = false,
  searchQuery,
}: {
  authReady?: boolean
  currentUser: CreatorCenterUser
  embedded?: boolean
  searchQuery?: string
}) {
  const [localQuery, setLocalQuery] = useState('')
  const [overview, setOverview] = useState<CreatorOverviewResponse | null>(null)
  const [payoutAccount, setPayoutAccount] = useState<CreatorPayoutAccountResponse | null>(null)
  const [payoutForm, setPayoutForm] = useState({ withdrawYuan: '', alipayAccount: '', alipayRealName: '' })
  const [payoutSaving, setPayoutSaving] = useState(false)
  const [earnings, setEarnings] = useState<CreatorEarningResponse[]>([])
  const [earningsOpen, setEarningsOpen] = useState(false)
  const [earningsLoading, setEarningsLoading] = useState(false)
  const [payoutDialogOpen, setPayoutDialogOpen] = useState(false)
  const [payoutSubmitted, setPayoutSubmitted] = useState(false)
  const [payoutMessage, setPayoutMessage] = useState<{ error: string | UserError; kind: AhaToastKind } | null>(null)
  const [works, setWorks] = useState<CreatorWorkResponse[]>([])
  const [loading, setLoading] = useState(false)
  const [worksLoadingMore, setWorksLoadingMore] = useState(false)
  const [worksHasMore, setWorksHasMore] = useState(false)
  const [worksNextPage, setWorksNextPage] = useState(1)
  const [forbidden, setForbidden] = useState(false)
  const [error, setError] = useState<string | UserError>('')
  const [applicationOpen, setApplicationOpen] = useState(false)
  const [applicationForm, setApplicationForm] = useState({
    name: '',
    occupation: '',
    email: '',
    representativeWorkSource: 'PUBLISHED_WORK' as CreatorRepresentativeWorkSource,
    workId: '',
    externalUrl: '',
  })
  const [applicationSaving, setApplicationSaving] = useState(false)
  const [applicationMessage, setApplicationMessage] = useState<string | UserError>('')
  const [representativeWorks, setRepresentativeWorks] = useState<CreatorRepresentativeWorkOption[]>([])
  const [representativeWorksLoading, setRepresentativeWorksLoading] = useState(false)
  const [representativeWorksLoaded, setRepresentativeWorksLoaded] = useState(false)
  const [representativeWorkMenuOpen, setRepresentativeWorkMenuOpen] = useState(false)
  const [representativeWorkMenuPosition, setRepresentativeWorkMenuPosition] = useState<{
    top: number
    left: number
    width: number
    maxHeight: number
  } | null>(null)
  const [snapshotSettingBusyId, setSnapshotSettingBusyId] = useState('')
  const [earningsHasMore, setEarningsHasMore] = useState(false)
  const [earningsNextPage, setEarningsNextPage] = useState(1)
  const creatorWorksLoadMoreRef = useRef<HTMLDivElement>(null)
  const earningsScrollRef = useRef<HTMLDivElement>(null)
  const earningsLoadMoreRef = useRef<HTMLDivElement>(null)
  const representativeWorkSelectRef = useRef<HTMLDivElement>(null)
  const representativeWorkTriggerRef = useRef<HTMLButtonElement>(null)
  const representativeWorkMenuRef = useRef<HTMLDivElement>(null)
  const forbiddenPreview = import.meta.env.DEV
    && new URLSearchParams(window.location.search).get('creator-preview') === 'forbidden'
  const activeQuery = searchQuery ?? localQuery
  const selectedRepresentativeWork = representativeWorks.find((work) => work.workId === applicationForm.workId) ?? null
  const maxWithdrawYuan = Math.floor(Math.max(0, overview?.availableEarningsCents ?? 0) / 100)
  const withdrawYuan = Number(payoutForm.withdrawYuan)
  const payoutAmountValid = /^\d+$/.test(payoutForm.withdrawYuan)
    && Number.isInteger(withdrawYuan)
    && withdrawYuan >= 1
    && withdrawYuan <= maxWithdrawYuan

  const updateRepresentativeWorkMenuPosition = useCallback(() => {
    const trigger = representativeWorkTriggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const edgeGap = 12
    const menuGap = 8
    const availableHeight = Math.max(48, window.innerHeight - rect.bottom - menuGap - edgeGap)
    setRepresentativeWorkMenuPosition({
      top: Math.round(rect.bottom + menuGap),
      left: Math.round(Math.max(edgeGap, Math.min(rect.left, window.innerWidth - rect.width - edgeGap))),
      width: Math.round(rect.width),
      maxHeight: Math.round(Math.min(240, availableHeight)),
    })
  }, [])

  useEffect(() => {
    let alive = true
    if (!authReady) {
      setLoading(true)
      return () => {
        alive = false
      }
    }
    if (!currentUser) {
      setOverview(null)
      setPayoutAccount(null)
      setWorks([])
      setEarnings([])
      setLoading(false)
      return () => {
        alive = false
      }
    }
    if (forbiddenPreview) {
      setForbidden(false)
      setError('')
      setLoading(false)
      return () => {
        alive = false
      }
    }
    setLoading(true)
    setForbidden(false)
    setError('')
    Promise.all([
      fetchCreatorOverview(),
      fetchCreatorWorks({ page: 0, size: CREATOR_WORK_PAGE_SIZE, fresh: true }),
      fetchCreatorPayoutAccount(),
    ])
      .then(([nextOverview, worksPage, nextPayoutAccount]) => {
        if (!alive) return
        setOverview(nextOverview)
        setWorks(worksPage.items)
        setWorksHasMore(worksPage.has_next)
        setWorksNextPage(1)
        setPayoutAccount(nextPayoutAccount)
        setPayoutForm({
          withdrawYuan: '',
          alipayAccount: nextPayoutAccount.alipayAccount ?? '',
          alipayRealName: nextPayoutAccount.alipayRealName ?? '',
        })
        setForbidden(!nextOverview.aiTreasureEngineer)
      })
      .catch((err) => {
        if (!alive) return
        setOverview(null)
        setWorks([])
        setWorksHasMore(false)
        setWorksNextPage(1)
        setEarnings([])
        setEarningsHasMore(false)
        setEarningsNextPage(1)
        setError(creatorUserError(err))
        setForbidden(getApiErrorStatus(err) === 403 || getApiErrorCode(err) === 'CREATOR_CENTER_FORBIDDEN')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [authReady, currentUser, forbiddenPreview])

  const loadMoreWorks = useCallback(() => {
    if (loading || worksLoadingMore || !worksHasMore) return
    setWorksLoadingMore(true)
    fetchCreatorWorks({ page: worksNextPage, size: CREATOR_WORK_PAGE_SIZE })
      .then((page) => {
        setWorks((current) => [
          ...current,
          ...page.items.filter((item) => !current.some((existing) => existing.toolId === item.toolId)),
        ])
        setWorksHasMore(page.has_next)
        setWorksNextPage((current) => current + 1)
      })
      .catch((err) => setError(creatorUserError(err)))
      .finally(() => setWorksLoadingMore(false))
  }, [loading, worksHasMore, worksLoadingMore, worksNextPage])

  useInfiniteSentinel(creatorWorksLoadMoreRef, !loading && !worksLoadingMore && worksHasMore, loadMoreWorks)

  const visibleWorks = useMemo(() => {
    const keyword = activeQuery.trim().toLowerCase()
    if (!keyword) return works
    return works.filter((work) => work.title.toLowerCase().includes(keyword))
  }, [activeQuery, works])

  async function changeSnapshotSetting(work: CreatorWorkResponse, enabled: boolean) {
    if (!work.toolId || snapshotSettingBusyId) return
    setSnapshotSettingBusyId(work.toolId)
    setError('')
    try {
      const result = await updateAiToolSnapshotSetting(work.toolId, enabled)
      setWorks((current) => current.map((item) => item.toolId === work.toolId
        ? { ...item, allowUsageSnapshots: result.allowUsageSnapshots }
        : item))
      invalidatePostDetailCache(work.postPublicId ?? work.postId)
    } catch (err) {
      setError(creatorUserError(err))
    } finally {
      setSnapshotSettingBusyId('')
    }
  }

  function openPayoutDialog() {
    setPayoutSubmitted(false)
    setPayoutMessage(null)
    setPayoutForm((current) => ({
      ...current,
      withdrawYuan: maxWithdrawYuan >= 1 ? String(maxWithdrawYuan) : '',
    }))
    setPayoutDialogOpen(true)
  }

  function closePayoutDialog() {
    if (payoutSaving) return
    setPayoutDialogOpen(false)
    setPayoutSubmitted(false)
    setPayoutMessage(null)
    setPayoutForm({
      withdrawYuan: '',
      alipayAccount: payoutAccount?.alipayAccount ?? '',
      alipayRealName: payoutAccount?.alipayRealName ?? '',
    })
  }

  async function submitPayoutRequest() {
    if (payoutSaving) return
    if (!payoutAmountValid) {
      const message = maxWithdrawYuan < 1
        ? '当前可提现金额不足 1 元，请继续累计后再申请。'
        : `请输入 1 至 ${maxWithdrawYuan} 的整数金额。`
      setPayoutMessage({ error: message, kind: 'error' })
      return
    }
    if (!payoutForm.alipayAccount.trim()) {
      setPayoutMessage({ error: '支付宝账号不能为空', kind: 'error' })
      return
    }
    if (!payoutForm.alipayRealName.trim()) {
      setPayoutMessage({ error: '姓名不能为空', kind: 'error' })
      return
    }
    setPayoutSaving(true)
    setPayoutMessage(null)
    try {
      const nextAccount = await updateCreatorPayoutAccount(payoutForm)
      setPayoutAccount(nextAccount)
      setPayoutForm({
        withdrawYuan: payoutForm.withdrawYuan,
        alipayAccount: nextAccount.alipayAccount ?? '',
        alipayRealName: nextAccount.alipayRealName ?? '',
      })
      await submitCreatorPayoutRequest({ amountCents: withdrawYuan * 100 })
      const nextOverview = await fetchCreatorOverview({ fresh: true }).catch(() => null)
      if (nextOverview) {
        setOverview(nextOverview)
      } else {
        setOverview((current) => current ? {
          ...current,
          availableEarningsCents: Math.max(0, current.availableEarningsCents - withdrawYuan * 100),
          payoutAccountConfigured: true,
        } : current)
      }
      setPayoutSubmitted(true)
    } catch (err) {
      setPayoutMessage({ error: creatorUserError(err), kind: 'error' })
    } finally {
      setPayoutSaving(false)
    }
  }

  async function toggleEarnings() {
    const nextOpen = !earningsOpen
    setEarningsOpen(nextOpen)
    if (!nextOpen || earnings.length || earningsLoading) return
    setEarningsLoading(true)
    setError('')
    try {
      const page = await fetchCreatorEarnings({ page: 0, size: CREATOR_EARNING_PAGE_SIZE, fresh: true })
      setEarnings(page.items)
      setEarningsHasMore(page.has_next)
      setEarningsNextPage(1)
    } catch (err) {
      setError(creatorUserError(err))
    } finally {
      setEarningsLoading(false)
    }
  }

  const loadMoreEarnings = useCallback(() => {
    if (!earningsOpen || earningsLoading || !earningsHasMore) return
    setEarningsLoading(true)
    fetchCreatorEarnings({ page: earningsNextPage, size: CREATOR_EARNING_PAGE_SIZE })
      .then((page) => {
        setEarnings((current) => [
          ...current,
          ...page.items.filter((item) => !current.some((existing) => existing.id === item.id)),
        ])
        setEarningsHasMore(page.has_next)
        setEarningsNextPage((current) => current + 1)
      })
      .catch((err) => setError(creatorUserError(err)))
      .finally(() => setEarningsLoading(false))
  }, [earningsHasMore, earningsLoading, earningsNextPage, earningsOpen])

  useInfiniteSentinel(earningsLoadMoreRef, earningsOpen && !earningsLoading && earningsHasMore, loadMoreEarnings, {
    root: earningsScrollRef.current,
    rootMargin: '120px 0px',
  })

  useEffect(() => {
    if (!applicationOpen || representativeWorksLoaded || representativeWorksLoading) return
    let alive = true
    setRepresentativeWorksLoading(true)
    fetchCreatorRepresentativeWorks()
      .then((items) => {
        if (!alive) return
        setRepresentativeWorks(items)
        setRepresentativeWorksLoaded(true)
        setApplicationForm((current) => ({
          ...current,
          representativeWorkSource: items.length ? current.representativeWorkSource : 'EXTERNAL_LINK',
          workId: current.workId || items[0]?.workId || '',
        }))
      })
      .catch((err) => {
        if (!alive) return
        setRepresentativeWorksLoaded(true)
        setApplicationForm((current) => ({ ...current, representativeWorkSource: 'EXTERNAL_LINK' }))
        setApplicationMessage(creatorUserError(err))
      })
      .finally(() => {
        if (alive) setRepresentativeWorksLoading(false)
      })
    return () => {
      alive = false
    }
  }, [applicationOpen, representativeWorksLoaded])

  useEffect(() => {
    if (!representativeWorkMenuOpen) return undefined
    function closeOnOutsidePointer(event: PointerEvent) {
      const target = event.target
      if (
        target instanceof Node
        && (representativeWorkSelectRef.current?.contains(target) || representativeWorkMenuRef.current?.contains(target))
      ) return
      setRepresentativeWorkMenuOpen(false)
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setRepresentativeWorkMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [representativeWorkMenuOpen])

  useEffect(() => {
    if (!representativeWorkMenuOpen) return undefined
    updateRepresentativeWorkMenuPosition()
    window.addEventListener('resize', updateRepresentativeWorkMenuPosition)
    window.addEventListener('scroll', updateRepresentativeWorkMenuPosition, true)
    return () => {
      window.removeEventListener('resize', updateRepresentativeWorkMenuPosition)
      window.removeEventListener('scroll', updateRepresentativeWorkMenuPosition, true)
    }
  }, [representativeWorkMenuOpen, updateRepresentativeWorkMenuPosition])

  function openApplicationDialog() {
    setApplicationMessage('')
    setApplicationForm((current) => ({
      ...current,
      name: current.name || currentUser?.name || '',
    }))
    setApplicationOpen(true)
  }

  function closeApplicationDialog() {
    if (applicationSaving) return
    setApplicationOpen(false)
    setRepresentativeWorkMenuOpen(false)
    setApplicationMessage('')
  }

  function toggleRepresentativeWorkMenu() {
    if (representativeWorkMenuOpen) {
      setRepresentativeWorkMenuOpen(false)
      return
    }
    updateRepresentativeWorkMenuPosition()
    setRepresentativeWorkMenuOpen(true)
  }

  async function submitCreatorApplication() {
    if (applicationSaving) return
    const name = applicationForm.name.trim()
    const occupation = applicationForm.occupation.trim()
    const email = applicationForm.email.trim()
    if (!name || !occupation || !email) {
      setApplicationMessage('请填写昵称、职业和联系邮箱。')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setApplicationMessage('请填写有效的联系邮箱。')
      return
    }
    if (applicationForm.representativeWorkSource === 'PUBLISHED_WORK' && !selectedRepresentativeWork) {
      setApplicationMessage('请选择一个本人已经发布的代表作品。')
      return
    }
    const externalUrl = applicationForm.externalUrl.trim()
    if (applicationForm.representativeWorkSource === 'EXTERNAL_LINK') {
      try {
        const parsed = new URL(externalUrl)
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('invalid protocol')
        if (parsed.username || parsed.password) throw new Error('credentials are not allowed')
      } catch {
        setApplicationMessage('请填写不包含账号密码的 HTTP/HTTPS 公开作品链接。')
        return
      }
    }
    if (forbiddenPreview) {
      setApplicationMessage('当前为本地状态预览，不会提交真实申请。')
      return
    }
    setApplicationSaving(true)
    setApplicationMessage('')
    try {
      await createCreatorApplication({
        name,
        occupation,
        email,
        representativeWork: applicationForm.representativeWorkSource === 'PUBLISHED_WORK' && selectedRepresentativeWork
          ? {
              source: 'PUBLISHED_WORK',
              workType: selectedRepresentativeWork.workType,
              workId: selectedRepresentativeWork.workId,
            }
          : {
              source: 'EXTERNAL_LINK',
              externalUrl,
            },
      })
      setApplicationMessage('申请已提交，我们会尽快审核。')
    } catch (err) {
      setApplicationMessage(creatorUserError(err))
    } finally {
      setApplicationSaving(false)
    }
  }

  if (!authReady) {
    return (
      <section className={`creator-center-page ${embedded ? 'is-embedded' : ''}`}>
        <div className="creator-center-state">
          <Loader2 size={24} />
          <span>正在确认创作者身份</span>
        </div>
      </section>
    )
  }

  if (!currentUser) {
    return (
      <section className={`creator-center-page ${embedded ? 'is-embedded' : ''}`}>
        <div className="creator-center-state">
          <Sparkles size={24} />
          <strong>登录后查看创作者中心</strong>
          <a href="/login">去登录</a>
        </div>
      </section>
    )
  }

  if (forbidden || forbiddenPreview) {
    return (
      <section className={`creator-center-page ${embedded ? 'is-embedded' : ''}`}>
        <div className="creator-center-state">
          <WalletCards size={24} />
          <strong>您当前还不是平台认证创作者</strong>
          <span>无法打开作品收益功能。</span>
          <button type="button" onClick={openApplicationDialog}>申请成为创作者</button>
        </div>
        {applicationOpen ? (
          <div className="creator-application-overlay" role="presentation" onMouseDown={closeApplicationDialog}>
            <section
              className="creator-application-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="creator-application-title"
              onMouseDown={(event) => event.stopPropagation()}
            >
              <button type="button" aria-label="关闭" onClick={closeApplicationDialog} disabled={applicationSaving}>
                <X size={18} />
              </button>
              <h2 id="creator-application-title">申请成为创作者</h2>
              <p className="creator-application-intro">提交基本信息和一个代表作品，审核结果会在平台内更新。</p>
              <label>
                <span>昵称</span>
                <input
                  value={applicationForm.name}
                  maxLength={80}
                  autoFocus
                  onChange={(event) => {
                    const value = event.currentTarget.value
                    setApplicationForm((current) => ({ ...current, name: value }))
                  }}
                />
              </label>
              <label>
                <span>职业</span>
                <input
                  value={applicationForm.occupation}
                  maxLength={120}
                  placeholder="例如：独立开发者、产品设计师"
                  onChange={(event) => {
                    const value = event.currentTarget.value
                    setApplicationForm((current) => ({ ...current, occupation: value }))
                  }}
                />
              </label>
              <label>
                <span>联系邮箱</span>
                <input
                  type="email"
                  value={applicationForm.email}
                  maxLength={254}
                  onChange={(event) => {
                    const value = event.currentTarget.value
                    setApplicationForm((current) => ({ ...current, email: value }))
                  }}
                />
              </label>
              <fieldset className="creator-application-work-source">
                <legend>代表作品</legend>
                <div role="radiogroup" aria-label="代表作品来源">
                  <button
                    type="button"
                    className={applicationForm.representativeWorkSource === 'PUBLISHED_WORK' ? 'is-active' : ''}
                    disabled={!representativeWorks.length && representativeWorksLoaded}
                    onClick={() => {
                      setRepresentativeWorkMenuOpen(false)
                      setApplicationForm((current) => ({ ...current, representativeWorkSource: 'PUBLISHED_WORK' }))
                    }}
                  >
                    平台已发布作品
                  </button>
                  <button
                    type="button"
                    className={applicationForm.representativeWorkSource === 'EXTERNAL_LINK' ? 'is-active' : ''}
                    onClick={() => {
                      setRepresentativeWorkMenuOpen(false)
                      setApplicationForm((current) => ({ ...current, representativeWorkSource: 'EXTERNAL_LINK' }))
                    }}
                  >
                    外部作品链接
                  </button>
                </div>
              </fieldset>
              {applicationForm.representativeWorkSource === 'PUBLISHED_WORK' ? (
                <div className="creator-application-work-select" ref={representativeWorkSelectRef}>
                  <span id="creator-representative-work-label">选择作品</span>
                  <button
                    ref={representativeWorkTriggerRef}
                    type="button"
                    className="creator-application-work-select-trigger"
                    aria-labelledby="creator-representative-work-label"
                    aria-haspopup="listbox"
                    aria-expanded={representativeWorkMenuOpen}
                    disabled={representativeWorksLoading || !representativeWorks.length}
                    onClick={toggleRepresentativeWorkMenu}
                  >
                    <span>
                      {representativeWorksLoading
                        ? '正在读取已发布作品'
                        : selectedRepresentativeWork
                          ? `${selectedRepresentativeWork.title}（${selectedRepresentativeWork.workType === 'AI_SKILL' ? 'AI Skill' : 'AI 应用'}）`
                          : '暂无可选作品'}
                    </span>
                    <ChevronDown size={16} aria-hidden="true" />
                  </button>
                  {representativeWorkMenuOpen && representativeWorkMenuPosition ? createPortal(
                    <div
                      ref={representativeWorkMenuRef}
                      className="creator-application-work-select-menu"
                      role="listbox"
                      aria-labelledby="creator-representative-work-label"
                      style={representativeWorkMenuPosition}
                    >
                      {representativeWorks.map((work) => {
                        const active = work.workId === applicationForm.workId
                        return (
                          <button
                            type="button"
                            role="option"
                            aria-selected={active}
                            className={active ? 'is-active' : ''}
                            key={`${work.workType}-${work.workId}`}
                            onClick={() => {
                              setApplicationForm((current) => ({ ...current, workId: work.workId }))
                              setRepresentativeWorkMenuOpen(false)
                            }}
                          >
                            <span>{work.title}</span>
                            <small>{work.workType === 'AI_SKILL' ? 'AI Skill' : 'AI 应用'}</small>
                            {active ? <Check size={15} aria-hidden="true" /> : null}
                          </button>
                        )
                      })}
                    </div>,
                    document.body,
                  ) : null}
                </div>
              ) : (
                <label>
                  <span>公开作品链接</span>
                  <input
                    type="url"
                    value={applicationForm.externalUrl}
                    placeholder="https://"
                    onChange={(event) => setApplicationForm((current) => ({ ...current, externalUrl: event.currentTarget.value }))}
                  />
                </label>
              )}
              {applicationMessage ? (() => {
                const normalized = toUserError(applicationMessage)
                return (
                  <p>
                    <span>{normalized.message}</span>
                    <UserErrorMeta errorId={normalized.errorId} />
                  </p>
                )
              })() : null}
              <footer>
                <button type="button" onClick={closeApplicationDialog} disabled={applicationSaving}>取消</button>
                <button
                  type="button"
                  onClick={() => void submitCreatorApplication()}
                  disabled={applicationSaving || !applicationForm.name.trim() || !applicationForm.occupation.trim() || !applicationForm.email.trim()}
                >
                  {applicationSaving ? '提交中' : '提交申请'}
                </button>
              </footer>
            </section>
          </div>
        ) : null}
      </section>
    )
  }

  return (
    <section className={`creator-center-page ${embedded ? 'is-embedded' : ''}`}>
      {!embedded ? (
        <header className="creator-center-hero">
          <div>
            <span>创作者中心</span>
            <h1>{currentUser.name} 的作品资产</h1>
          </div>
          <div className="create-center-search-shell">
            <label className="create-center-search">
              <Search size={18} />
              <input
                value={localQuery}
                placeholder="搜索作品"
                onChange={(event) => setLocalQuery(event.currentTarget.value)}
              />
            </label>
          </div>
        </header>
      ) : null}

      <section className="creator-metric-grid" aria-label="创作者收益概览">
        <CreatorMetricCard
          label="总收益"
          value={<CreatorMoneyValue cents={overview?.totalEarningsCents} />}
          note="累计创作者收益"
        />
        <CreatorMetricCard
          label="未提现"
          value={<CreatorMoneyValue cents={overview?.availableEarningsCents} />}
          note="当前未提现金额"
          action={<button type="button" onClick={openPayoutDialog}>提现</button>}
        />
        <CreatorMetricCard
          label="用户消耗灵感"
          value={<span className="creator-serif-number">{formatNumber(overview?.totalConsumedLychee)}</span>}
          note="所有作品累计消耗"
        />
      </section>

      {error ? <AhaToast kind="error" variant="inline" error={error} /> : null}

      <section className="creator-ledger-panel" aria-label="收益明细">
        <button type="button" onClick={() => void toggleEarnings()}>
          <span>收益明细</span>
          <em>{earningsOpen ? '收起' : '查看'}</em>
        </button>
        {earningsOpen ? (
          <div className="creator-ledger-list" ref={earningsScrollRef}>
            {earningsLoading ? <span>正在读取收益明细</span> : null}
            {!earningsLoading && !earnings.length ? <span>暂无收益明细</span> : null}
            {earnings.map((item) => (
              <article key={item.id}>
                <strong>{item.toolTitle}</strong>
                <span>{formatNumber(item.consumedLychee ?? item.grossLycheeAmount)} 灵感</span>
                <em><CreatorMoneyTextValue text={item.creatorAmountText} /></em>
              </article>
            ))}
            <div className="creator-ledger-sentinel" ref={earningsLoadMoreRef} aria-hidden="true" />
          </div>
        ) : null}
      </section>

      <section className="creator-work-grid" aria-label="创作者作品">
        {loading && !visibleWorks.length ? <div className="creator-center-empty">正在同步作品</div> : null}
        {!loading && !visibleWorks.length ? <div className="creator-center-empty">还没有匹配的作品</div> : null}
        {visibleWorks.map((work) => (
          <CreatorWorkCard
            work={work}
            key={work.toolId}
            snapshotSettingBusy={snapshotSettingBusyId === work.toolId}
            onSnapshotSettingChange={changeSnapshotSetting}
          />
        ))}
        <div className="creator-work-sentinel" ref={creatorWorksLoadMoreRef} aria-hidden="true" />
        {worksLoadingMore ? <div className="creator-center-empty">正在加载更多作品</div> : null}
      </section>
      {payoutDialogOpen ? (
        <div className="creator-payout-overlay" role="presentation" onMouseDown={closePayoutDialog}>
          <section
            className="creator-payout-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="creator-payout-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button type="button" aria-label="关闭" onClick={closePayoutDialog} disabled={payoutSaving}>
              <X size={18} />
            </button>
            {payoutSubmitted ? (
              <div className="creator-payout-done">
                <h2 id="creator-payout-title">提现申请已提交</h2>
                <p>提现将会在24小时内到账，请注意查收。</p>
                <footer>
                  <button type="button" onClick={closePayoutDialog}>确认</button>
                </footer>
              </div>
            ) : (
              <>
                <h2 id="creator-payout-title">提现</h2>
                <p className="creator-payout-available">
                  可提现金额：<strong>¥{formatMoneyNumber(overview?.availableEarningsCents)}</strong>
                </p>
                <div className="creator-payout-field">
                  <span>提现金额</span>
                  <div className="creator-payout-amount-row">
                    <div className="creator-payout-amount-input">
                      <input
                        value={payoutForm.withdrawYuan}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={12}
                        autoFocus
                        aria-label="提现金额"
                        aria-describedby="creator-payout-amount-help"
                        onChange={(event) => {
                          const value = event.currentTarget.value
                          if (!/^\d*$/.test(value)) return
                          setPayoutForm((current) => ({ ...current, withdrawYuan: value }))
                          setPayoutMessage(null)
                        }}
                      />
                      <span>元</span>
                    </div>
                    <button
                      type="button"
                      disabled={payoutSaving || maxWithdrawYuan < 1}
                      onClick={() => setPayoutForm((current) => ({ ...current, withdrawYuan: String(maxWithdrawYuan) }))}
                    >
                      全部提现
                    </button>
                  </div>
                  <small id="creator-payout-amount-help">仅支持整数提现，不足 1 元的部分会留在账户继续累计。</small>
                </div>
                <label>
                  <span>支付宝账号</span>
                  <input
                    value={payoutForm.alipayAccount}
                    maxLength={128}
                    onChange={(event) => {
                      const value = event.currentTarget.value
                      setPayoutForm((current) => ({ ...current, alipayAccount: value }))
                    }}
                  />
                </label>
                <label>
                  <span>姓名</span>
                  <input
                    value={payoutForm.alipayRealName}
                    maxLength={64}
                    onChange={(event) => {
                      const value = event.currentTarget.value
                      setPayoutForm((current) => ({ ...current, alipayRealName: value }))
                    }}
                  />
                </label>
                {payoutAccount?.alipayUpdatedAt ? <p>上次更新于 {formatDateTime(payoutAccount.alipayUpdatedAt)}</p> : null}
                {payoutMessage ? <AhaToast kind={payoutMessage.kind} variant="inline" error={payoutMessage.error} /> : null}
                <footer>
                  <button type="button" onClick={closePayoutDialog} disabled={payoutSaving}>取消</button>
                  <button type="button" disabled={payoutSaving || !payoutAmountValid || !payoutForm.alipayAccount.trim() || !payoutForm.alipayRealName.trim()} onClick={() => void submitPayoutRequest()}>
                    {payoutSaving ? '提交中' : '提交'}
                  </button>
                </footer>
              </>
            )}
          </section>
        </div>
      ) : null}
    </section>
  )
}

export default CreatorCenterPage
