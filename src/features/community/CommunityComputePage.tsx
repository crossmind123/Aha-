import { relayMoney } from '../../lib/relayMoney'
import { useEffect, useRef, useState } from 'react'
import { Apple, BookOpen, Monitor } from 'lucide-react'
import { communityHref, type SiteConfig } from '../../lib/communityContentApi'
import {
  COMPUTE_BALANCE_CHANGED, fetchComputeOverview, openComputeAccount, relayApiBase, relayHttpsUrl, relaySite, relayUserError,
  type ComputeOverview, type RelayOrder,
} from '../../lib/communityComputeApi'
import { prepareAuthRedirect } from '../../lib/authRedirect'
import type { UserError } from '../../lib/userError'
import { SubscriptionIcon } from '../subscription/SubscriptionIcon'
import { CommunityServicePixel } from './CommunityServicePixel'
import { publishedLearningResources } from './communityLearning'
import { RelayKeysModule, RelayOrdersModule, RelayRedeemModule, RelayUsageModule, relayNumber } from './RelayAccountModules'
import { useSiteConfig } from './useSiteConfig'
import { RelayInlineError, relayOrderSettled } from './RelayOrderCard'
import { RelayRecharge } from './RelayRecharge'
import './CommunityComputePage.css'

const modules = [
  { id: 'dashboard', label: '仪表盘' },
  { id: 'keys', label: '模型与 API Key' },
  { id: 'usage', label: '使用记录' },
  { id: 'recharge', label: '充值' },
  { id: 'orders', label: '我的订单' },
  { id: 'redeem', label: '兑换' },
] as const
type ComputeModule = (typeof modules)[number]['id']

function currentModule(): ComputeModule {
  const hash = typeof window === 'undefined' ? '' : window.location.hash
  return modules.find((entry) => hash === `#relay-${entry.id}`)?.id ?? 'dashboard'
}

export default function CommunityComputePage({ userId, authReady = true, navigate }: {
  userId?: string
  authReady?: boolean
  navigate: (path: string) => void
}) {
  const config = useSiteConfig('/compute')
  const [module, setModule] = useState<ComputeModule>(currentModule)
  const [overview, setOverview] = useState<ComputeOverview | null>(null)
  const [error, setError] = useState<UserError | null>(null)
  const [openingError, setOpeningError] = useState<UserError | null>(null)
  const [opening, setOpening] = useState(false)
  const [revision, setRevision] = useState(0)
  const [ordersRevision, setOrdersRevision] = useState(0)
  const [charge, setCharge] = useState(0)
  const openingRequest = useRef<AbortController | null>(null)
  const previousBalance = useRef<number | null>(null)
  const previousLinked = useRef<boolean | null>(null)

  useEffect(() => {
    const change = () => setModule(currentModule())
    window.addEventListener('hashchange', change)
    return () => {
      window.removeEventListener('hashchange', change)
      openingRequest.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (!authReady || !userId) return
    const request = new AbortController()
    setError(null)
    fetchComputeOverview(request.signal).then(
      (data) => {
        if (request.signal.aborted) return
        if (data.balance !== null && previousBalance.current !== null && data.balance > previousBalance.current) setCharge((value) => value + 1)
        if (data.linked && previousLinked.current === false) window.dispatchEvent(new Event(COMPUTE_BALANCE_CHANGED))
        previousBalance.current = data.balance
        previousLinked.current = data.linked
        setOverview(data)
      },
      (reason) => { if (!request.signal.aborted) setError(relayUserError(reason, '暂时无法读取算力总览。')) },
    )
    return () => request.abort()
  }, [authReady, revision, userId])

  const linkUrl = relayHttpsUrl(overview?.link_url, relaySite)?.href
  useEffect(() => {
    if (!userId || !overview || overview.linked || !linkUrl) return
    const refresh = () => setRevision((value) => value + 1)
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [linkUrl, overview, userId])

  function selectModule(value: ComputeModule) {
    setModule(value)
    window.history.replaceState(window.history.state, '', `#relay-${value}`)
  }

  function refreshBalance() {
    setRevision((value) => value + 1)
    window.dispatchEvent(new Event(COMPUTE_BALANCE_CHANGED))
  }

  function orderChanged(order: RelayOrder) {
    setOrdersRevision((value) => value + 1)
    if (relayOrderSettled(order.status)) refreshBalance()
  }

  async function openAccount() {
    if (!userId || openingRequest.current) return
    const request = new AbortController()
    openingRequest.current = request
    setOpening(true)
    setOpeningError(null)
    try {
      const data = await openComputeAccount(request.signal)
      if (request.signal.aborted) return
      previousLinked.current = data.linked
      setOverview(data)
      refreshBalance()
    } catch (reason) {
      if (!request.signal.aborted) setOpeningError(relayUserError(reason, '暂时无法开通中转账号。'))
    } finally {
      if (openingRequest.current === request) openingRequest.current = null
      if (!request.signal.aborted) setOpening(false)
    }
  }

  const title = modules.find((value) => value.id === module)?.label ?? '仪表盘'
  function startAuth(path: '/login' | '/register') {
    prepareAuthRedirect(window.location.pathname + window.location.search + window.location.hash)
    navigate(path)
  }

  let content
  if (!authReady) content = <div className="relay-status"><p role="status">正在确认 Aha 登录状态。</p></div>
  else if (!userId) content = <section className="compute-intro" aria-labelledby="compute-intro-title" data-service-pixel-trigger="">
    <div>
      <h2 id="compute-intro-title">为 AI 学习和创作提供算力</h2>
      <p>登录后开通中转账号或绑定已有账号，即可查看{module === 'dashboard' ? '余额、今日用量和模型接入地址' : title}。</p>
      <div className="relay-actions">
        <button className="community-button is-primary" type="button" onClick={() => startAuth('/login')}>登录 Aha 账号</button>
        <button className="community-button" type="button" onClick={() => startAuth('/register')}>注册 Aha 账号</button>
      </div>
    </div>
    <span className="compute-intro-icon"><CommunityServicePixel kind="battery" /></span>
  </section>
  else if (error && !overview) content = <section className="relay-card">
    <h2>算力账号</h2>
    <RelayInlineError error={error} />
    <div className="relay-actions">
      <button className="community-button" type="button" onClick={refreshBalance}>刷新算力总览</button>
      <a className="community-text-link" href={relaySite} target="_blank" rel="noreferrer">前往中转站</a>
    </div>
  </section>
  else if (!overview) content = <div className="relay-status"><p role="status">正在读取算力总览。</p></div>
  else if (module === 'recharge') content = <RelayRecharge userId={userId} overview={overview} presets={config?.rechargePresets} onOverviewChange={refreshBalance} onOrderChange={orderChanged} />
  else if (!overview.linked) content = <section className="compute-intro" aria-labelledby="relay-link-title" data-service-pixel-trigger="">
    <div>
      <h2 id="relay-link-title">开通或绑定中转账号</h2>
      <p>首次使用，点击“开通中转账号”。已有中转账号，先用原账号登录中转站，在个人资料中绑定 Aha，即可继续使用已有余额、套餐和 API Key。</p>
      {openingError ? <RelayInlineError error={openingError} /> : null}
      <div className="relay-actions">
        <button className="community-button is-primary" type="button" onClick={() => void openAccount()} disabled={opening}>{opening ? '正在开通' : '开通中转账号'}</button>
        {linkUrl ? <a className="community-button" href={linkUrl} target="_blank" rel="noreferrer">已有账号，去绑定</a> : <span>账号绑定暂未开放</span>}
        <button className="community-button" type="button" onClick={refreshBalance}>刷新绑定状态</button>
      </div>
    </div>
    <span className="compute-intro-icon"><CommunityServicePixel kind="battery" /></span>
  </section>
  else if (module === 'keys') content = <RelayKeysModule />
  else if (module === 'usage') content = <RelayUsageModule />
  else if (module === 'orders') content = <RelayOrdersModule revision={ordersRevision} onOrderChange={orderChanged} />
  else if (module === 'redeem') content = <RelayRedeemModule enabled={overview.redeem_enabled} onRedeemed={refreshBalance} />
  else content = <RelayDashboard overview={overview} charge={charge} />

  return <main className="community-page compute-page">
    <header className="compute-heading">
      <h1>社区算力</h1>
      <p>在 Aha 社区开通中转账号、查看使用记录和管理算力余额。</p>
    </header>
    <nav aria-label="社区算力功能" className="relay-modules">
      {modules.map(({ id, label }) => <button key={id} type="button" className="community-button" aria-pressed={module === id} onClick={() => selectModule(id)}>{label}</button>)}
    </nav>
    <div id={`relay-${module}`} className="relay-content relay-stack">
      {overview && error ? <div className="relay-status">
        <RelayInlineError error={error} />
        <button type="button" className="community-button" onClick={refreshBalance}>重试刷新总览</button>
      </div> : null}
      <div className="relay-module-panel">{content}</div>
    </div>
    {module === 'dashboard' ? <><RelayConnection /><RelaySetup config={config} /></> : null}
  </main>
}

function RelayDashboard({ overview, charge }: { overview: ComputeOverview; charge: number }) {
  return <div className="relay-stack">
    <section className="compute-grid compute-stats" aria-label="算力总览">
      <article className="compute-card compute-stat compute-stat-balance" data-service-pixel-trigger="">
        <div className="compute-card-heading"><h2>可用余额</h2><span className="compute-icon"><CommunityServicePixel kind="battery" charge={charge} /></span></div>
        <strong className="compute-value">{relayMoney(overview.balance, overview.balance_unit)}</strong>
        <p>每 1 个中转额度显示为 ¥1.00 面额。充值实付金额以订单为准。</p>
      </article>
      <article className="compute-card compute-stat"><h2>今日消耗</h2><strong className="compute-value">{relayMoney(overview.today_actual_cost, overview.balance_unit)}</strong></article>
      <article className="compute-card compute-stat"><h2>今日请求数</h2><strong className="compute-value">{relayNumber(overview.today_requests)}</strong></article>
      <article className="compute-card compute-stat"><h2>今日 Token 数</h2><strong className="compute-value">{relayNumber(overview.today_tokens)}</strong></article>
    </section>
  </div>
}

function RelayConnection() {
  const [copyStatus, setCopyStatus] = useState('')
  return <section className="relay-card">
    <h2>模型 API 接入地址</h2>
    <p>在兼容 OpenAI 的客户端填写以下 Base URL，并使用中转站创建的 API Key。</p>
    <code>{relayApiBase}</code>
    <div className="relay-actions">
      <button className="community-button" type="button" onClick={async () => {
        try {
          await navigator.clipboard.writeText(relayApiBase)
          setCopyStatus('已复制接入地址。')
        } catch { setCopyStatus('请手动复制上方接入地址。') }
      }}>复制 Base URL</button>
      <a className="community-text-link" href={`${relaySite}/login`} target="_blank" rel="noreferrer">登录中转控制台</a>
    </div>
    {copyStatus ? <p role="status">{copyStatus}</p> : null}
  </section>
}

function RelaySetup({ config }: { config: SiteConfig | null }) {
  const setupCards = [
    ...(config?.setupAssistantUrl ? [{ title: '算力配置助手', description: '使用配置助手填写接入地址和 API Key。', url: config.setupAssistantUrl, icon: Monitor }] : [
      { title: 'Windows 配置助手', description: '使用配置助手填写接入地址和 API Key。', url: communityHref(config?.setupDownloads?.windows), icon: Monitor },
      { title: 'macOS 配置助手', description: '使用 macOS 配置助手完成模型接入。', url: communityHref(config?.setupDownloads?.macos), icon: Apple },
    ]),
    { title: '开发工具接入指引', description: '查看 TRAE、Claude Code 和 Cursor 的配置步骤。', url: publishedLearningResources.find((item) => item.id === 'tools')?.url, icon: BookOpen },
  ]
  return <section className="community-section" id="compute-setup">
    <h2>配置助手与使用指引</h2>
    <div className="compute-grid compute-setup">
      {setupCards.filter(({ url }) => Boolean(url)).map(({ title, description, url, icon }) => <a className="compute-card compute-setup-card" href={url} target="_blank" rel="noreferrer" key={title}>
        <SubscriptionIcon className="compute-icon" icon={icon} size={21} motion="spark" />
        <h3>{title}</h3><p>{description}</p>
      </a>)}
    </div>
  </section>
}
