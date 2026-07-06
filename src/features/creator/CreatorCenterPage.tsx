import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  FileText,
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
  normalizeBackendDocumentUrl,
  updateCreatorPayoutAccount,
  type CreatorEarningResponse,
  type CreatorOverviewResponse,
  type CreatorPayoutAccountResponse,
  type CreatorWorkResponse,
} from '../../lib/api'

type CreatorCenterUser = {
  name: string
  avatarUrl?: string | null
  isCreator: boolean
} | null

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

function workHref(work: CreatorWorkResponse) {
  return `/works/${encodeURIComponent(work.toolId)}?from=create-earnings`
}

function workCoverUrl(work: CreatorWorkResponse) {
  return normalizeBackendDocumentUrl(work.coverUrl) ?? work.coverUrl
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

function CreatorWorkCard({ work }: { work: CreatorWorkResponse }) {
  const coverUrl = workCoverUrl(work)
  return (
    <article className="create-work-card creator-work-card">
      <a className="create-work-open" href={workHref(work)}>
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
      </a>
    </article>
  )
}

function creatorErrorText(error: unknown) {
  const raw = error instanceof Error ? error.message : String(error)
  if (raw.includes('CREATOR_CENTER_FORBIDDEN') || raw.includes('返回 403')) return '当前账号还不是 AI 宝藏工程师。'
  if (raw.includes('UNAUTHORIZED') || raw.includes('返回 401')) return '登录状态已失效，请重新登录。'
  return raw.replace(/^.* 返回 \d+:\s*/, '') || '创作者中心加载失败'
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
  const [payoutForm, setPayoutForm] = useState({ alipayAccount: '', alipayRealName: '' })
  const [payoutSaving, setPayoutSaving] = useState(false)
  const [earnings, setEarnings] = useState<CreatorEarningResponse[]>([])
  const [earningsOpen, setEarningsOpen] = useState(false)
  const [earningsLoading, setEarningsLoading] = useState(false)
  const [payoutFormOpen, setPayoutFormOpen] = useState(false)
  const [works, setWorks] = useState<CreatorWorkResponse[]>([])
  const [loading, setLoading] = useState(false)
  const [forbidden, setForbidden] = useState(false)
  const [error, setError] = useState('')
  const [applicationOpen, setApplicationOpen] = useState(false)
  const [applicationForm, setApplicationForm] = useState({ wechatId: '', reason: '' })
  const [applicationSaving, setApplicationSaving] = useState(false)
  const [applicationMessage, setApplicationMessage] = useState('')
  const activeQuery = searchQuery ?? localQuery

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
      fetchCreatorOverview({ fresh: true }),
      fetchCreatorWorks({ keyword: activeQuery, page: 0, size: 50, fresh: true }),
      fetchCreatorPayoutAccount(),
    ])
      .then(([nextOverview, worksPage, nextPayoutAccount]) => {
        if (!alive) return
        setOverview(nextOverview)
        setWorks(worksPage.items)
        setPayoutAccount(nextPayoutAccount)
        setPayoutForm({
          alipayAccount: nextPayoutAccount.alipayAccount ?? '',
          alipayRealName: nextPayoutAccount.alipayRealName ?? '',
        })
        setForbidden(!nextOverview.aiTreasureEngineer)
      })
      .catch((err) => {
        if (!alive) return
        setOverview(null)
        setWorks([])
        setEarnings([])
        setError(creatorErrorText(err))
        setForbidden(String(err instanceof Error ? err.message : err).includes('CREATOR_CENTER_FORBIDDEN'))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [authReady, currentUser, activeQuery])

  const visibleWorks = useMemo(() => {
    const keyword = activeQuery.trim().toLowerCase()
    if (!keyword) return works
    return works.filter((work) => work.title.toLowerCase().includes(keyword))
  }, [activeQuery, works])

  async function savePayoutAccount() {
    if (payoutSaving) return
    setPayoutSaving(true)
    setError('')
    try {
      const nextAccount = await updateCreatorPayoutAccount(payoutForm)
      setPayoutAccount(nextAccount)
      setPayoutForm({
        alipayAccount: nextAccount.alipayAccount ?? '',
        alipayRealName: nextAccount.alipayRealName ?? '',
      })
      setOverview((current) => current ? { ...current, payoutAccountConfigured: true } : current)
      setPayoutFormOpen(false)
    } catch (err) {
      setError(creatorErrorText(err))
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
      const page = await fetchCreatorEarnings({ page: 0, size: 20, fresh: true })
      setEarnings(page.items)
    } catch (err) {
      setError(creatorErrorText(err))
    } finally {
      setEarningsLoading(false)
    }
  }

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
                  onChange={(event) => setApplicationForm((current) => ({ ...current, wechatId: event.currentTarget.value }))}
                />
              </label>
              <label>
                <span>申请原因</span>
                <textarea
                  value={applicationForm.reason}
                  maxLength={1000}
                  rows={5}
                  onChange={(event) => setApplicationForm((current) => ({ ...current, reason: event.currentTarget.value }))}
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
          value={<CreatorMoneyValue cents={overview?.availableEarningsCents} />}
          note="当前可提现金额"
          action={<button type="button" onClick={() => setPayoutFormOpen((open) => !open)}>提现</button>}
        />
        <CreatorMetricCard
          label="用户消耗灵感"
          value={<span className="creator-serif-number">{formatNumber(overview?.totalConsumedLychee)}</span>}
          note="所有作品累计消耗"
        />
      </section>

      {payoutFormOpen ? (
        <section className="creator-payout-card" aria-label="支付宝打款账号">
          <header>
            <span>请填写支付宝打款账号，姓名</span>
            {payoutAccount?.alipayUpdatedAt ? <em>更新于 {formatDateTime(payoutAccount.alipayUpdatedAt)}</em> : null}
          </header>
          <div>
            <label>
              <span>支付宝账号</span>
              <input
                value={payoutForm.alipayAccount}
                maxLength={128}
                onChange={(event) => setPayoutForm((current) => ({ ...current, alipayAccount: event.currentTarget.value }))}
              />
            </label>
            <label>
              <span>姓名</span>
              <input
                value={payoutForm.alipayRealName}
                maxLength={64}
                onChange={(event) => setPayoutForm((current) => ({ ...current, alipayRealName: event.currentTarget.value }))}
              />
            </label>
            <button type="button" disabled={payoutSaving || !payoutForm.alipayAccount.trim() || !payoutForm.alipayRealName.trim()} onClick={() => void savePayoutAccount()}>
              {payoutSaving ? '保存中' : '保存'}
            </button>
          </div>
        </section>
      ) : null}
      {error ? <p className="creator-center-alert">{error}</p> : null}

      <section className="creator-ledger-panel" aria-label="收益明细">
        <button type="button" onClick={() => void toggleEarnings()}>
          <span>收益明细</span>
          <em>{earningsOpen ? '收起' : '查看'}</em>
        </button>
        {earningsOpen ? (
          <div className="creator-ledger-list">
            {earningsLoading ? <span>正在读取收益明细</span> : null}
            {!earningsLoading && !earnings.length ? <span>暂无收益明细</span> : null}
            {earnings.map((item) => (
              <article key={item.id}>
                <strong>{item.toolTitle}</strong>
                <span>{formatNumber(item.grossLycheeAmount)} 灵感</span>
                <em><CreatorMoneyValue cents={item.creatorAmountCents} /></em>
              </article>
            ))}
          </div>
        ) : null}
      </section>

      <section className="creator-work-grid" aria-label="创作者作品">
        {loading && !visibleWorks.length ? <div className="creator-center-empty">正在同步作品</div> : null}
        {!loading && !visibleWorks.length ? <div className="creator-center-empty">还没有匹配的作品</div> : null}
        {visibleWorks.map((work) => <CreatorWorkCard work={work} key={work.toolId} />)}
      </section>
    </section>
  )
}

export default CreatorCenterPage
