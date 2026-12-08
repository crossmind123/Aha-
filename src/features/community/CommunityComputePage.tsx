import { modelProduct, relayNumber, relayPoints, relayRateLabel } from '../../lib/relayProducts'
import { relayMoney } from '../../lib/relayMoney'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import * as Tabs from '@radix-ui/react-tabs'
import { Activity, ArrowUpRight, Check, Copy, Gift, KeyRound, Layers3, LayoutDashboard, Receipt, Wallet } from 'lucide-react'
import { communityHref, type SiteConfig } from '../../lib/communityContentApi'
import {
  COMPUTE_BALANCE_CHANGED, fetchRelayModels, openComputeAccount, relayApiBase, relayHttpsUrl, relaySite, relayUserError,
  type ComputeOverview, type RelayOrder,
} from '../../lib/communityComputeApi'
import { prepareAuthRedirect } from '../../lib/authRedirect'
import type { UserError } from '../../lib/userError'
import { publishedLearningResources } from './communityLearning'
import { useSiteConfig } from './useSiteConfig'
import { RelayInlineError } from './RelayInlineError'
import { relayOrderSettled } from '../../lib/relayOrderDisplay'
import { RelayAssets, useRelayProducts } from './RelayAssets'
import type { ComputeAccount } from './CommunityComputeRoute'
import './CommunityComputePage.css'
import './RelayWorkspace.css'

const RelayKeysModule = lazy(() => import('./RelayAccountModules').then(m => ({ default: m.RelayKeysModule })))
const RelayRedeemModule = lazy(() => import('./RelayAccountModules').then(m => ({ default: m.RelayRedeemModule })))
const RelayUsageModule = lazy(() => import('./RelayAccountModules').then(m => ({ default: m.RelayUsageModule })))
const RelayRecharge = lazy(() => import('./RelayRecharge').then(m => ({ default: m.RelayRecharge })))
const RelayProductPage = lazy(() => import('./RelayProducts').then(m => ({ default: m.RelayProductPage })))
const RelayOrdersModule = lazy(() => import('./RelayOrdersModule').then(m => ({ default: m.RelayOrdersModule })))

const modules = [
  { id: 'dashboard', label: '我的算力', icon: LayoutDashboard },
  { id: 'recharge', label: '按量钱包', icon: Wallet },
  { id: 'plans', label: '算力套餐', icon: Layers3 },
  { id: 'keys', label: '模型与 API Key', icon: KeyRound },
  { id: 'usage', label: '使用记录', icon: Activity },
  { id: 'orders', label: '我的订单', icon: Receipt },
  { id: 'redeem', label: '兑换', icon: Gift },
] as const
type ComputeModule = (typeof modules)[number]['id'] | 'subscription-orders' | 'wallet-orders'

function currentModule(): ComputeModule {
  const hash = typeof window === 'undefined' ? '' : window.location.hash
  if (hash === '#relay-traffic_pack' || hash === '#relay-token_plan') return 'plans'
  if (hash === '#relay-subscription-orders') return 'subscription-orders'
  if (hash === '#relay-wallet-orders') return 'wallet-orders'
  return modules.find((entry) => hash === `#relay-${entry.id}`)?.id ?? 'dashboard'
}

export default function CommunityComputePage({ userId, authReady = true, navigate, account }: {
  account: ComputeAccount
  userId?: string
  authReady?: boolean
  navigate: (path: string) => void
}) {
  const config = useSiteConfig('/compute')
  const [module, setModule] = useState<ComputeModule>(currentModule)
  const { overview, setOverview, error, snapshot, revision, refresh } = account
  const [openingError, setOpeningError] = useState<UserError | null>(null)
  const [opening, setOpening] = useState(false)
  const [ordersRevision, setOrdersRevision] = useState(0)
  const [preferredGroup, setPreferredGroup] = useState<number>()
  const moduleNav = useRef<HTMLElement>(null)
  const activeTab = module === 'subscription-orders' || module === 'wallet-orders' ? 'orders' : module
  useEffect(() => {
    const nav = moduleNav.current
    const tab = nav?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
    if (!nav || !tab) return
    const reveal = () => {
      if (nav.scrollWidth <= nav.clientWidth) return
      const viewport = nav.getBoundingClientRect()
      const target = tab.getBoundingClientRect()
      if (target.right > viewport.right) nav.scrollLeft += target.right - viewport.right + 8
      else if (target.left < viewport.left) nav.scrollLeft += target.left - viewport.left - 8
    }
    reveal()
    let frame = 0
    const schedule = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(reveal)
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(nav)
    if (tab.parentElement) observer.observe(tab.parentElement)
    // A wide-to-narrow round trip can reset scrollLeft but end at the same observed width.
    window.addEventListener('resize', schedule)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', schedule)
      window.cancelAnimationFrame(frame)
    }
  }, [activeTab])
  const wantsProducts = module === 'dashboard' || module === 'plans'
  const products = useRelayProducts(Boolean(authReady && userId && wantsProducts), Boolean(overview?.linked), revision + ordersRevision)
  const openingRequest = useRef<AbortController | null>(null)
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
    if (!overview) return
    if (overview.linked && previousLinked.current === false) window.dispatchEvent(new Event(COMPUTE_BALANCE_CHANGED))
    previousLinked.current = overview.linked
  }, [overview])

  const linkUrl = relayHttpsUrl(overview?.link_url, relaySite)?.href
  useEffect(() => {
    if (!userId || !overview || overview.linked || !linkUrl) return
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [linkUrl, overview, userId, refresh])

  function selectModule(value: ComputeModule) {
    setPreferredGroup(undefined)
    setModule(value)
    window.history.replaceState(window.history.state, '', `#relay-${value}`)
  }

  function refreshBalance() {
    refresh()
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

  const title = modules.find((value) => value.id === module)?.label ?? '我的订单'
  function startAuth(path: '/login' | '/register') {
    prepareAuthRedirect(window.location.pathname + window.location.search + window.location.hash)
    navigate(path)
  }

  let content
  if (!authReady) content = <div className="relay-status"><p role="status">正在确认 Aha 登录状态。</p></div>
  else if (!userId) content = <section className="compute-intro" aria-labelledby="compute-intro-title">
    <div>
      <h2 id="compute-intro-title">登录后查看你的算力资产</h2>
      <div className="relay-actions">
        <button className="community-button is-primary" type="button" onClick={() => startAuth('/login')}>登录 Aha 账号</button>
        <button className="community-button" type="button" onClick={() => startAuth('/register')}>注册 Aha 账号</button>
      </div>
    </div>
  </section>
  else if (error && !overview) content = <section className="relay-card">
    <h2>算力账号</h2>
    <RelayInlineError error={error} />
    <div className="relay-actions">
      <button className="community-button" type="button" onClick={refreshBalance}>刷新算力总览</button>
    </div>
  </section>
  else if (!overview && module === 'dashboard') content = <div className="relay-overview" aria-busy="true">
    <p role="status">{snapshot ? `上次更新于 ${new Date(snapshot.at).toLocaleTimeString('zh-CN')} · 正在刷新` : '正在读取最新余额和用量…'}</p>
    <RelayAssets overview={snapshot?.data} products={products} onSelect={selectModule} onRetry={refreshBalance} />
    <RelayDashboard overview={snapshot?.data} />
  </div>
  else if (!overview) content = <div className="relay-status"><p role="status">正在读取算力总览。</p></div>
  else if (module === 'recharge') content = <div className="relay-stack">
    {overview.linked && <WalletSummary key={userId} overview={overview} />}
    <RelayRecharge userId={userId} overview={overview} presets={config?.rechargePresets} onOverviewChange={refreshBalance} onOrderChange={orderChanged} />
  </div>
  else if (module === 'plans') content = <RelayProductPage products={products} linked={overview.linked} balance={overview.balance} userId={userId}
    onKey={(group) => { selectModule('keys'); setPreferredGroup(group) }} onAccount={() => selectModule('dashboard')}
    onRefresh={refresh} onChange={orderChanged} />
  else if (!overview.linked) content = <section className="compute-intro" aria-labelledby="relay-link-title">
    <div>
      <h2 id="relay-link-title">开通算力账户</h2>
      <p>已有中转账号？绑定后可继续使用原有余额、套餐和 Key。</p>
      {openingError ? <RelayInlineError error={openingError} /> : null}
      <div className="relay-actions">
        <button className="community-button is-primary" type="button" onClick={() => void openAccount()} disabled={opening}>{opening ? '正在开通' : '开通中转账号'}</button>
        {linkUrl ? <a className="community-button" href={linkUrl} target="_blank" rel="noreferrer">已有账号，去绑定</a> : <span>账号绑定暂未开放</span>}
        <button className="community-button" type="button" onClick={refreshBalance}>刷新绑定状态</button>
      </div>
    </div>
  </section>
  else if (module === 'keys') content = <RelayKeysModule preferredGroup={preferredGroup} />
  else if (module === 'usage') content = <RelayUsageModule />
  else if (module === 'orders' || module === 'subscription-orders' || module === 'wallet-orders') content = <RelayOrdersModule key={userId}
    filter={module === 'orders' ? 'all' : module === 'subscription-orders' ? 'subscription' : 'balance'}
    onFilter={(filter) => selectModule(filter === 'all' ? 'orders' : filter === 'balance' ? 'wallet-orders' : 'subscription-orders')} onOrderChange={orderChanged} />
  else if (module === 'redeem') content = <RelayRedeemModule enabled={overview.redeem_enabled} onRedeemed={refreshBalance} />
  else content = <div className="relay-overview"><RelayAssets overview={overview} products={products} onSelect={selectModule} onRetry={refreshBalance} /><RelayDashboard overview={overview} /></div>

  return <main className="community-page compute-page relay-workspace">
    <header className="compute-heading">
      <h1>社区算力</h1>
    </header>
    <Tabs.Root value={activeTab} activationMode="manual" onValueChange={(id) => {
      const target = modules.find((item) => item.id === id)
      if (target) selectModule(target.id)
    }}>
      <nav ref={moduleNav} aria-label="社区算力功能" className="relay-tab-scroll">
        <Tabs.List className="relay-modules" aria-label="算力功能">{modules.map(({ id, label, icon: Icon }) =>
          <Tabs.Trigger key={id} className="relay-tab" value={id}><Icon size={15} aria-hidden="true" />{label}</Tabs.Trigger>
        )}</Tabs.List>
      </nav>
      {modules.map(({ id }) => <Tabs.Content key={id} value={id} className="relay-content">
        {id === activeTab && <div id={`relay-${module}`} className="relay-module-panel">
          {overview && error ? <div className="relay-status"><RelayInlineError error={error} /><button type="button" className="community-button" onClick={refreshBalance}>重试</button></div> : null}
          <Suspense fallback={<p role="status">正在加载…</p>}>{content}</Suspense>
          {id === 'dashboard' && <section className="relay-integrations" aria-label="API 接入"><RelayConnection /><RelaySetup config={config} /></section>}
        </div>}
      </Tabs.Content>)}
    </Tabs.Root>
  </main>
}

function WalletSummary({ overview }: { overview: ComputeOverview }) {
  const [rate, setRate] = useState<number>()
  useEffect(() => {
    const request = new AbortController()
    fetchRelayModels(request.signal).then((models) => {
      const rates = new Set(models.filter((model) => modelProduct(model) === 'wallet').map((model) => model.rate_multiplier))
      if (!request.signal.aborted && rates.size === 1) setRate(rates.values().next().value)
    }).catch(() => { /* Recharge remains available when model prices cannot be read. */ })
    return () => request.abort()
  }, [])
  return <section className="relay-wallet-summary"><h2><Wallet size={17} aria-hidden="true" />钱包余额</h2><strong className="compute-value">{relayMoney(overview.balance, overview.balance_unit)}</strong>
    <p>充值 ¥1 到账 ¥1{rate != null && ` · 模型调用按${relayRateLabel(rate)}`}</p>
    <span className="relay-wallet-art" aria-hidden="true"><i /><i /></span></section>
}

function RelayDashboard({ overview }: { overview?: ComputeOverview }) {
  return <section className="relay-day" aria-labelledby="relay-today-title">
    <h2 id="relay-today-title">今日用量</h2>
    <dl className="compute-stats">
      <div><dt>算力消耗</dt><dd>{relayPoints(overview?.today_points)}</dd></div>
      <div><dt>请求次数</dt><dd>{relayNumber(overview?.today_requests)}</dd></div>
      <div><dt>Token 用量</dt><dd>{relayNumber(overview?.today_tokens)}</dd></div>
    </dl>
  </section>
}

function RelayConnection() {
  const [copyStatus, setCopyStatus] = useState('')
  useEffect(() => {
    if (!copyStatus) return
    const timer = window.setTimeout(() => setCopyStatus(''), 2600)
    return () => window.clearTimeout(timer)
  }, [copyStatus])
  return <div className="relay-endpoint">
    <h2>API 接入地址</h2>
    <div className="relay-endpoint-url"><code>{relayApiBase}</code>
      <button className="relay-icon-button" aria-label="复制 API 接入地址" title="复制地址" type="button" onClick={async () => {
        try {
          await navigator.clipboard.writeText(relayApiBase)
          setCopyStatus('已复制')
        } catch { setCopyStatus('请手动复制地址') }
      }}>{copyStatus === '已复制' ? <Check size={16} /> : <Copy size={16} />}</button>
    </div>
    <span className="relay-copy-status" role="status">{copyStatus}</span>
  </div>
}

function RelaySetup({ config }: { config: SiteConfig | null }) {
  const setupCards = [
    ...(config?.setupAssistantUrl ? [{ title: '配置助手', url: config.setupAssistantUrl }] : [
      { title: 'Windows 配置助手', url: communityHref(config?.setupDownloads?.windows) },
      { title: 'macOS 配置助手', url: communityHref(config?.setupDownloads?.macos) },
    ]),
    { title: '开发工具接入指南', url: publishedLearningResources.find((item) => item.id === 'tools')?.url },
  ]
  return <div className="relay-guide-links" id="compute-setup">
    {setupCards.filter(({ url }) => Boolean(url)).map(({ title, url }) => <a href={url} target="_blank" rel="noreferrer" key={title}>{title}<ArrowUpRight size={14} aria-hidden="true" /></a>)}
  </div>
}
