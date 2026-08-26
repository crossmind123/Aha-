import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  FileText,
  GitFork,
  Loader2,
  Search,
  Sparkles,
  WalletCards,
  X,
} from 'lucide-react'
import {
  applyCreatorCertification,
  fetchCreatorEarnings,
  fetchCreatorOverview,
  fetchCreatorPayoutAccount,
  fetchCreatorWorks,
  submitCreatorPayoutRequest,
  updateCreatorPayoutAccount,
  type CreatorEarningResponse,
  type CreatorOverviewResponse,
  type CreatorPayoutAccountResponse,
  type CreatorWorkResponse,
} from '../../lib/api'
import { updateAiSkillRemixSetting, updateAiToolRemixSetting } from '../../lib/aiWorkspaceApi'
import { AhaToast, type AhaToastKind } from '../../AhaToast'
import { useInfiniteSentinel } from '../../hooks/useInfiniteSentinel'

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
  updatingRemix,
  onToggleRemix,
}: {
  work: CreatorWorkResponse
  updatingRemix: boolean
  onToggleRemix: (work: CreatorWorkResponse) => void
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
        <div className="creator-work-remix-setting">
          <span>
            <GitFork size={16} aria-hidden="true" />
            <strong>允许他人二创</strong>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={work.allowRemix === true}
            aria-label={`${work.title}允许他人二创`}
            className={work.allowRemix ? 'is-active' : ''}
            disabled={updatingRemix}
            onClick={() => onToggleRemix(work)}
          >
            <span aria-hidden="true" />
          </button>
          {work.allowRemix && !work.remixAvailable ? <small>重新发布后生效</small> : null}
        </div>
      </div>
    </article>
  )
}

function creatorErrorText(error: unknown) {
  const raw = error instanceof Error ? error.message : String(error)
  if (raw.includes('CREATOR_CENTER_FORBIDDEN') || raw.includes('返回 403')) return '当前账号还不是 AI 宝藏工程师。'
  if (raw.includes('UNAUTHORIZED') || raw.includes('返回 401')) return '登录状态已失效，请重新登录。'
  if (raw.includes('ALREADY_CREATOR')) return '当前账号已经是平台认证创作者。'
  if (raw.includes('CREATOR_APPLICATION_PENDING')) return '你的申请已经提交，正在等待审核。'
  if (raw.includes('WECHAT') || raw.includes('wechat_id')) return '请填写微信号。'
  if (raw.includes('REASON') || raw.includes('reason')) return '请填写申请原因。'
  const message = raw.replace(/^.* 返回 \d+:\s*/, '').trim()
  return message.replace(/^[A-Z0-9_]+:\s*/, '') || '创作者中心加载失败'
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
  const [payoutMessage, setPayoutMessage] = useState<{ text: string; kind: AhaToastKind } | null>(null)
  const [works, setWorks] = useState<CreatorWorkResponse[]>([])
  const [loading, setLoading] = useState(false)
  const [worksLoadingMore, setWorksLoadingMore] = useState(false)
  const [worksHasMore, setWorksHasMore] = useState(false)
  const [worksNextPage, setWorksNextPage] = useState(1)
  const [forbidden, setForbidden] = useState(false)
  const [error, setError] = useState('')
  const [applicationOpen, setApplicationOpen] = useState(false)
  const [applicationForm, setApplicationForm] = useState({ wechatId: '', reason: '' })
  const [applicationSaving, setApplicationSaving] = useState(false)
  const [applicationMessage, setApplicationMessage] = useState('')
  const [remixUpdatingIds, setRemixUpdatingIds] = useState<Set<string>>(() => new Set())
  const remixUpdatingIdsRef = useRef<Set<string>>(new Set())
  const [remixMessage, setRemixMessage] = useState<{ text: string; kind: AhaToastKind } | null>(null)
  const [earningsHasMore, setEarningsHasMore] = useState(false)
  const [earningsNextPage, setEarningsNextPage] = useState(1)
  const creatorWorksLoadMoreRef = useRef<HTMLDivElement>(null)
  const earningsScrollRef = useRef<HTMLDivElement>(null)
  const earningsLoadMoreRef = useRef<HTMLDivElement>(null)
  const activeQuery = searchQuery ?? localQuery
  const maxWithdrawYuan = Math.floor(Math.max(0, overview?.availableEarningsCents ?? 0) / 100)
  const withdrawYuan = Number(payoutForm.withdrawYuan)
  const payoutAmountValid = /^\d+$/.test(payoutForm.withdrawYuan)
    && Number.isInteger(withdrawYuan)
    && withdrawYuan >= 1
    && withdrawYuan <= maxWithdrawYuan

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
        setError(creatorErrorText(err))
        setForbidden(String(err instanceof Error ? err.message : err).includes('CREATOR_CENTER_FORBIDDEN'))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [authReady, currentUser])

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
      .catch((err) => setError(creatorErrorText(err)))
      .finally(() => setWorksLoadingMore(false))
  }, [loading, worksHasMore, worksLoadingMore, worksNextPage])

  useInfiniteSentinel(creatorWorksLoadMoreRef, !loading && !worksLoadingMore && worksHasMore, loadMoreWorks)

  const visibleWorks = useMemo(() => {
    const keyword = activeQuery.trim().toLowerCase()
    if (!keyword) return works
    return works.filter((work) => work.title.toLowerCase().includes(keyword))
  }, [activeQuery, works])

  async function toggleWorkRemix(work: CreatorWorkResponse) {
    if (remixUpdatingIdsRef.current.has(work.toolId)) return
    const nextAllowRemix = work.allowRemix !== true
    const previous = { allowRemix: work.allowRemix === true, remixAvailable: work.remixAvailable === true }
    remixUpdatingIdsRef.current.add(work.toolId)
    setRemixUpdatingIds(new Set(remixUpdatingIdsRef.current))
    setRemixMessage(null)
    setWorks((current) => current.map((item) => item.toolId === work.toolId
      ? { ...item, allowRemix: nextAllowRemix }
      : item))
    try {
      const result = String(work.workType).toUpperCase() === 'AI_SKILL'
        ? await updateAiSkillRemixSetting(work.toolId, nextAllowRemix)
        : await updateAiToolRemixSetting(work.toolId, nextAllowRemix)
      setWorks((current) => current.map((item) => item.toolId === work.toolId
        ? { ...item, allowRemix: result.allowRemix, remixAvailable: result.remixAvailable }
        : item))
      setRemixMessage({
        text: result.allowRemix && !result.remixAvailable ? '二创权限已开启，重新发布后即可提供源码。' : result.allowRemix ? '已允许他人二创。' : '已关闭二创权限。',
        kind: 'status',
      })
    } catch (err) {
      setWorks((current) => current.map((item) => item.toolId === work.toolId
        ? { ...item, allowRemix: previous.allowRemix, remixAvailable: previous.remixAvailable }
        : item))
      setRemixMessage({ text: creatorErrorText(err), kind: 'error' })
    } finally {
      remixUpdatingIdsRef.current.delete(work.toolId)
      setRemixUpdatingIds(new Set(remixUpdatingIdsRef.current))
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
      setPayoutMessage({ text: message, kind: 'error' })
      return
    }
    if (!payoutForm.alipayAccount.trim()) {
      setPayoutMessage({ text: '支付宝账号不能为空', kind: 'error' })
      return
    }
    if (!payoutForm.alipayRealName.trim()) {
      setPayoutMessage({ text: '姓名不能为空', kind: 'error' })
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
      setPayoutMessage({ text: creatorErrorText(err), kind: 'error' })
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
      setError(creatorErrorText(err))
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
      .catch((err) => setError(creatorErrorText(err)))
      .finally(() => setEarningsLoading(false))
  }, [earningsHasMore, earningsLoading, earningsNextPage, earningsOpen])

  useInfiniteSentinel(earningsLoadMoreRef, earningsOpen && !earningsLoading && earningsHasMore, loadMoreEarnings, {
    root: earningsScrollRef.current,
    rootMargin: '120px 0px',
  })

  function closeApplicationDialog() {
    if (applicationSaving) return
    setApplicationOpen(false)
    setApplicationMessage('')
  }

  async function submitCreatorApplication() {
    if (applicationSaving) return
    const wechatId = applicationForm.wechatId.trim()
    const reason = applicationForm.reason.trim()
    if (!wechatId || !reason) {
      setApplicationMessage('请填写微信号和申请原因。')
      return
    }
    setApplicationSaving(true)
    setApplicationMessage('')
    try {
      await applyCreatorCertification({ wechatId, reason })
      setApplicationMessage('申请已提交，我们会尽快审核。')
    } catch (err) {
      setApplicationMessage(creatorErrorText(err))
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

  if (forbidden) {
    return (
      <section className={`creator-center-page ${embedded ? 'is-embedded' : ''}`}>
        <div className="creator-center-state">
          <WalletCards size={24} />
          <strong>您当前还不是平台认证创作者</strong>
          <span>无法打开作品收益功能。</span>
          <button type="button" onClick={() => setApplicationOpen(true)}>申请成为创作者</button>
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
              <label>
                <span>微信号</span>
                <input
                  value={applicationForm.wechatId}
                  maxLength={80}
                  autoFocus
                  onChange={(event) => {
                    const value = event.currentTarget.value
                    setApplicationForm((current) => ({ ...current, wechatId: value }))
                  }}
                />
              </label>
              <label>
                <span>申请原因</span>
                <textarea
                  value={applicationForm.reason}
                  maxLength={1000}
                  rows={5}
                  onChange={(event) => {
                    const value = event.currentTarget.value
                    setApplicationForm((current) => ({ ...current, reason: value }))
                  }}
                />
              </label>
              {applicationMessage ? <p>{applicationMessage}</p> : null}
              <footer>
                <button type="button" onClick={closeApplicationDialog} disabled={applicationSaving}>取消</button>
                <button type="button" onClick={() => void submitCreatorApplication()} disabled={applicationSaving || !applicationForm.wechatId.trim() || !applicationForm.reason.trim()}>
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

      {error ? <AhaToast kind="error" variant="inline">{error}</AhaToast> : null}
      {remixMessage ? <AhaToast kind={remixMessage.kind} variant="inline">{remixMessage.text}</AhaToast> : null}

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
            updatingRemix={remixUpdatingIds.has(work.toolId)}
            onToggleRemix={(item) => void toggleWorkRemix(item)}
            key={work.toolId}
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
                {payoutMessage ? <AhaToast kind={payoutMessage.kind} variant="inline">{payoutMessage.text}</AhaToast> : null}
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
