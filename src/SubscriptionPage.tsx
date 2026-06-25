import { useCallback, useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { CalendarCheck, Check, ChevronLeft, ChevronRight, Crown, Gem, Gift, Leaf, Rocket, Sprout, Wallet, X, Zap } from 'lucide-react'
import {
  ACCOUNT_BALANCE_CHANGED_EVENT,
  closePaymentOrder,
  createLycheePaymentOrder,
  createMembershipPaymentOrder,
  fetchLycheeProducts,
  fetchMe,
  fetchPaymentOrder,
  fetchPaymentPlans,
  getToken,
  type LycheeProductsResponse,
  type PayChannel,
  type PaymentOrder,
  type PaymentOrderStatus,
  type PaymentPlan,
  type PaymentPlansResponse,
  type UserMe,
} from './lib/api'
import { SendSpinner } from './SendSpinner'

type PaymentStep = 'confirm' | 'qr' | 'redirecting' | 'success' | 'failed'

type PaymentSelection =
  | { kind: 'membership'; plan: PaymentPlan }
  | { kind: 'lychee'; lycheeAmount: number; amountText: string }

const PLAN_PILE_COUNTS: Record<string, number> = {
  FREE: 1,
  STARTER: 2,
  PRO: 3,
  ADVANCED: 6,
  FLAGSHIP: 10,
}
const RECOMMENDED_PLAN_ID = 'PRO'
const PENDING_PAYMENT_ORDER_KEY = 'aha:pending-payment-order'
const CUSTOM_LYCHEE_MIN = 100

function formatNumber(value: number) {
  return new Intl.NumberFormat('zh-CN').format(value)
}

function displayCreditText(text: string) {
  return text.replace(/荔枝/g, '灵感')
}

function formatCents(cents: number) {
  const value = cents / 100
  return `¥${Number.isInteger(value) ? value : value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}`
}

function planCssId(planId: string) {
  return planId.trim().toLowerCase()
}

function planPileCount(planId: string) {
  return PLAN_PILE_COUNTS[planId.toUpperCase()] ?? 3
}

function planQuoteOrderType(plan: PaymentPlan) {
  return String(plan.quote?.orderType ?? plan.quote?.order_type ?? '').trim().toUpperCase()
}

function planQuoteAmountCents(plan: PaymentPlan) {
  const amount = plan.quote?.amountCents ?? plan.quote?.amount_cents
  return typeof amount === 'number' && Number.isFinite(amount) ? amount : plan.price_cents
}

function planQuoteAmountText(plan: PaymentPlan) {
  if (!plan.quote) return plan.price_text
  return displayCreditText(plan.quote.amountText || plan.quote.amount_text || formatCents(planQuoteAmountCents(plan)))
}

function planQuoteGrantLychee(plan: PaymentPlan) {
  const amount = plan.quote?.grantLycheeAmount ?? plan.quote?.grant_lychee_amount
  return typeof amount === 'number' && Number.isFinite(amount) ? amount : plan.base_lychee
}

function isMobileDevice() {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(max-width: 900px) and (hover: none) and (pointer: coarse)').matches
}

function normalizeStatus(status: PaymentOrderStatus | null | undefined) {
  return String(status ?? '').trim().toUpperCase()
}

function isTerminalPaymentStatus(status: PaymentOrderStatus | null | undefined) {
  return ['PAID', 'CLOSED', 'FAILED', 'ABNORMAL'].includes(normalizeStatus(status))
}

function isClosablePaymentStatus(status: PaymentOrderStatus | null | undefined) {
  return ['CREATED', 'PREPAY'].includes(normalizeStatus(status))
}

function paymentStatusText(status: PaymentOrderStatus | null | undefined) {
  const normalized = normalizeStatus(status)
  if (normalized === 'CREATED') return '订单已创建'
  if (normalized === 'PREPAY') return '等待微信支付'
  if (normalized === 'PAID') return '支付成功'
  if (normalized === 'CLOSED') return '订单已关闭'
  if (normalized === 'FAILED') return '支付失败'
  if (normalized === 'ABNORMAL') return '订单异常，请联系管理员'
  return normalized || '等待处理'
}

function planActionText(plan: PaymentPlan) {
  if (plan.plan_id === 'FREE') return plan.current ? '当前方案' : '免费方案'
  if (!plan.purchasable) return '暂不可购买'
  const orderType = planQuoteOrderType(plan)
  if (orderType.includes('UPGRADE')) return '升级订阅'
  if (orderType.includes('RENEW')) return '续费订阅'
  if (plan.current) return '续费订阅'
  return '购买订阅'
}

function paymentSelectionTitle(selection: PaymentSelection) {
  if (selection.kind === 'membership') return selection.plan.name
  return `购买 ${formatNumber(selection.lycheeAmount)} 灵感`
}

function paymentSelectionAmountText(selection: PaymentSelection) {
  if (selection.kind === 'membership') {
    return planQuoteAmountText(selection.plan)
  }
  return selection.amountText
}

function paymentSelectionGrantLychee(selection: PaymentSelection) {
  if (selection.kind === 'membership') {
    return planQuoteGrantLychee(selection.plan)
  }
  return selection.lycheeAmount
}

function paymentErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  const known: Record<string, string> = {
    WECHAT_PAY_NOT_CONFIGURED: '支付暂不可用，请稍后再试',
    PAYMENT_PLAN_NOT_FOUND: '套餐不存在，请刷新后重试',
    PAYMENT_PLAN_FREE_NOT_PURCHASABLE: '免费套餐无需购买',
    MEMBERSHIP_DOWNGRADE_NOT_ALLOWED: '当前会员有效期内不能降级购买',
    PAYMENT_ORDER_NOT_FOUND: '订单不存在，请重新创建订单',
    PAYMENT_ORDER_ALREADY_PAID: '订单已经支付成功，正在刷新权益',
    PAYMENT_LYCHEE_AMOUNT_INVALID: '请输入有效的灵感数量',
    INTERNAL_ERROR: '服务器暂时无法创建微信支付订单，请稍后再试',
    UNAUTHORIZED: '登录状态已失效，请重新登录',
  }
  for (const [code, text] of Object.entries(known)) {
    if (message.includes(code)) return text
  }
  return message.replace(/^.*返回\s+\d+:\s*/, '').trim() || '请求失败，请稍后重试'
}

function redirectToLogin() {
  try {
    sessionStorage.setItem('aha:auth-return-to', `${window.location.pathname}${window.location.search}`)
  } catch {
    // ignore
  }
  window.location.href = '/login'
}

function readPendingPaymentOrderId() {
  try {
    const raw = sessionStorage.getItem(PENDING_PAYMENT_ORDER_KEY)
    if (!raw) return ''
    const parsed = JSON.parse(raw) as { orderId?: string }
    return parsed.orderId || ''
  } catch {
    return ''
  }
}

function writePendingPaymentOrder(orderId: string) {
  try {
    sessionStorage.setItem(PENDING_PAYMENT_ORDER_KEY, JSON.stringify({ orderId, savedAt: Date.now() }))
  } catch {
    // ignore
  }
}

function clearPendingPaymentOrder(orderId?: string) {
  try {
    if (!orderId || readPendingPaymentOrderId() === orderId) {
      sessionStorage.removeItem(PENDING_PAYMENT_ORDER_KEY)
    }
  } catch {
    // ignore
  }
}

function clampLycheeAmount(value: number, products: LycheeProductsResponse | null) {
  const min = Math.max(1, products?.custom_min_lychee ?? products?.fixed_products[0]?.lychee_amount ?? 1)
  const max = products?.custom_max_lychee ?? Number.POSITIVE_INFINITY
  return Math.min(max, Math.max(min, Math.floor(value)))
}

function customLycheeMin(products: LycheeProductsResponse | null) {
  return Math.max(CUSTOM_LYCHEE_MIN, products?.custom_min_lychee ?? 1)
}

function clampCustomLycheeAmount(value: number, products: LycheeProductsResponse | null) {
  const min = customLycheeMin(products)
  const max = products?.custom_max_lychee ?? Number.POSITIVE_INFINITY
  return Math.min(max, Math.max(min, Math.floor(value)))
}

function planTagline(plan: PaymentPlan) {
  const id = plan.plan_id.toUpperCase()
  if (id === 'FREE') return '逛逛Aha！社区作品'
  if (id === 'STARTER') return '体验作品与创作'
  if (id === 'PRO') return '适合创作小作品'
  if (id === 'ADVANCED') return '深度体验Aha！社区与 vibe coding'
  if (id === 'FLAGSHIP') return '你的想法，很值钱。适合开发盈利项目'
  return '按你的体验和创作节奏补充额度'
}

function PlanIcon({ planId }: { planId: string }) {
  const id = planId.toUpperCase()
  const Icon = id === 'FREE'
    ? Leaf
    : id === 'STARTER'
      ? Sprout
      : id === 'PRO'
        ? Rocket
        : id === 'ADVANCED'
          ? Crown
          : Gem
  return (
    <div className={`subscription-plan-icon plan-${planCssId(planId)}`}>
      <Icon size={24} strokeWidth={2.2} />
    </div>
  )
}

function planMainBenefit(plan: PaymentPlan) {
  if (plan.base_lychee <= 0) return '可浏览作品广场和头脑风暴'
  return `每月基础额度 ${formatNumber(plan.base_lychee)} 灵感`
}

function MobileSubscriptionDesktopHint() {
  return (
    <section className="mobile-editor-desktop-hint subscription-mobile-hint" aria-label="订阅方案电脑端提示">
      <button className="account-back web-detail-back mobile-editor-back" type="button" onClick={() => { window.location.href = '/' }}>
        <ChevronLeft size={24} />
        <strong>返回</strong>
        <span className="account-back-divider" aria-hidden="true" />
        <em>订阅方案</em>
      </button>
      <div className="mobile-editor-desktop-hint-content">
        <img src="/favicon.svg" alt="" aria-hidden="true" />
        <p>请在电脑端体验</p>
      </div>
    </section>
  )
}

function LycheePile({ count, planId }: { count: number; planId: string }) {
  return (
    <div className={`subscription-lychee-pile pile-${planCssId(planId)}`} aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <img src="/inspiration.svg" alt="" key={`${planId}-${index}`} />
      ))}
    </div>
  )
}

export function SubscriptionPage() {
  const [mobile, setMobile] = useState(() => isMobileDevice())
  const [user, setUser] = useState<UserMe | null>(null)
  const [plansData, setPlansData] = useState<PaymentPlansResponse | null>(null)
  const [lycheeProducts, setLycheeProducts] = useState<LycheeProductsResponse | null>(null)
  const [loadingData, setLoadingData] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [customLychee, setCustomLychee] = useState(100)
  const [customInput, setCustomInput] = useState('')
  const [selection, setSelection] = useState<PaymentSelection | null>(null)
  const [paymentStep, setPaymentStep] = useState<PaymentStep>('confirm')
  const [activeOrder, setActiveOrder] = useState<PaymentOrder | null>(null)
  const [creatingOrder, setCreatingOrder] = useState(false)
  const [closingOrder, setClosingOrder] = useState(false)
  const [paymentError, setPaymentError] = useState('')
  const [paymentNotice, setPaymentNotice] = useState('')
  const [toast, setToast] = useState<{ text: string; kind: 'status' | 'error' } | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState('')

  function showToast(text: string, kind: 'status' | 'error' = 'status') {
    setToast({ text, kind })
    window.setTimeout(() => setToast(null), 2600)
  }

  const loadAccountAndPaymentData = useCallback(async (options: { silent?: boolean; forceUser?: boolean } = {}) => {
    if (!options.silent) setLoadingData(true)
    setLoadError('')
    if (!getToken()) {
      setUser(null)
      setPlansData(null)
      setLycheeProducts(null)
      setLoadError('请先登录后再购买订阅或灵感')
      if (!options.silent) setLoadingData(false)
      return
    }
    try {
      const [nextUser, nextPlans, nextProducts] = await Promise.all([
        fetchMe({ force: options.forceUser }),
        fetchPaymentPlans(),
        fetchLycheeProducts(),
      ])
      setUser(nextUser)
      setPlansData(nextPlans)
      setLycheeProducts(nextProducts)
      setCustomLychee((current) => clampCustomLycheeAmount(current, nextProducts))
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : String(error)
      if (rawMessage.includes('UNAUTHORIZED') || rawMessage.includes('返回 401')) {
        setUser(null)
        setPlansData(null)
        setLycheeProducts(null)
      }
      setLoadError(paymentErrorMessage(error))
    } finally {
      if (!options.silent) setLoadingData(false)
    }
  }, [])

  const plans = plansData?.plans ?? []
  const fixedProducts = lycheeProducts?.fixed_products ?? []
  const selectedFixedProduct = fixedProducts.find((product) => !customInput && product.lychee_amount === customLychee)
  const currentPlanId = plansData?.membership?.plan_id ?? ''
  const currentPlan = useMemo(() => (
    plans.find((plan) => plan.plan_id === currentPlanId) ?? plans.find((plan) => plan.current) ?? null
  ), [currentPlanId, plans])
  const currentPlanName = plansData?.membership?.name || currentPlan?.name || '免费版'
  const lycheeBalance = plansData?.lychee_count ?? user?.lychee_count ?? 0
  const todaySignin = plansData?.membership?.daily_reward_amount ?? currentPlan?.daily_reward ?? 0
  const displayUserName = user?.display_name?.trim() || 'Aha！灵光一现用户'
  const expiresAt = plansData?.membership?.expires_at
  const expiresText = expiresAt ? new Date(expiresAt).toLocaleDateString('zh-CN') : '长期有效'
  const currentPlanBaseLychee = currentPlan?.base_lychee ?? 0
  const quotaPercent = currentPlanBaseLychee > 0
    ? Math.min(100, Math.round((lycheeBalance / currentPlanBaseLychee) * 100))
    : lycheeBalance > 0 ? 100 : 0
  const payConfigured = plansData?.wechat_pay_configured ?? false
  const customAmountRaw = customInput ? Number(customInput) : customLychee
  const customAmountCents = Math.ceil(customAmountRaw * (lycheeProducts?.cent_per_lychee ?? 1))
  const customAmountText = formatCents(customAmountCents)
  const selectedLycheeAmountText = displayCreditText(selectedFixedProduct?.amount_text ?? customAmountText)
  const customMin = customLycheeMin(lycheeProducts)
  const customMax = lycheeProducts?.custom_max_lychee ?? null

  function goBack() {
    if (window.history.length > 1) {
      window.history.back()
      return
    }
    window.location.href = '/'
  }

  function openPlanOrder(plan: PaymentPlan) {
    if (!getToken()) {
      redirectToLogin()
      return
    }
    if (!payConfigured || plan.plan_id === 'FREE' || !plan.purchasable) return
    setPaymentError('')
    setActiveOrder(null)
    setQrDataUrl('')
    setPaymentStep('confirm')
    setSelection({ kind: 'membership', plan })
  }

  function openLycheeOrder(lycheeAmount: number, amountText: string, options: { custom?: boolean } = {}) {
    if (!getToken()) {
      redirectToLogin()
      return
    }
    if (!payConfigured) return
    const rawAmount = Math.floor(lycheeAmount)
    if (options.custom && rawAmount < customMin) {
      showToast(`自定义灵感数量不能少于 ${formatNumber(customMin)}。`, 'error')
      return
    }
    const nextAmount = options.custom
      ? clampCustomLycheeAmount(rawAmount, lycheeProducts)
      : clampLycheeAmount(rawAmount, lycheeProducts)
    setPaymentError('')
    setPaymentNotice('')
    setActiveOrder(null)
    setQrDataUrl('')
    setPaymentStep('confirm')
    setSelection({ kind: 'lychee', lycheeAmount: nextAmount, amountText })
  }

  async function refreshAfterPaid(order: PaymentOrder) {
    clearPendingPaymentOrder(order.order_id)
    await loadAccountAndPaymentData({ silent: true, forceUser: true })
    window.dispatchEvent(new Event(ACCOUNT_BALANCE_CHANGED_EVENT))
  }

  async function startPayment() {
    if (!selection || creatingOrder) return
    if (!getToken()) {
      redirectToLogin()
      return
    }
    if (!payConfigured) {
      setPaymentError('支付暂不可用，请稍后再试')
      return
    }

    const payChannel: PayChannel = isMobileDevice() ? 'H5' : 'NATIVE'
    setCreatingOrder(true)
    setPaymentError('')
    try {
      const created = selection.kind === 'membership'
        ? await createMembershipPaymentOrder(selection.plan.plan_id, payChannel)
        : await createLycheePaymentOrder(selection.lycheeAmount, payChannel)
      setActiveOrder(created)
      writePendingPaymentOrder(created.order_id)

      if (normalizeStatus(created.status) === 'PAID') {
        await refreshAfterPaid(created)
        setPaymentStep('success')
        return
      }

      if (payChannel === 'H5') {
        if (!created.h5_url) throw new Error('后端没有返回 H5 支付链接')
        setPaymentStep('redirecting')
        window.location.href = created.h5_url
        return
      }

      if (!created.code_url) throw new Error('后端没有返回扫码支付链接')
      setPaymentStep('qr')
    } catch (error) {
      setPaymentError(paymentErrorMessage(error))
    } finally {
      setCreatingOrder(false)
    }
  }

  async function closeDialog() {
    if (closingOrder) return
    const order = activeOrder
    setClosingOrder(true)
    try {
      if (order && isClosablePaymentStatus(order.status) && paymentStep !== 'success') {
        await closePaymentOrder(order.order_id)
        clearPendingPaymentOrder(order.order_id)
      }
    } catch {
      // Closing is best-effort; the next status poll still uses the backend state.
    } finally {
      setClosingOrder(false)
      setSelection(null)
      setPaymentStep('confirm')
      setActiveOrder(null)
      setPaymentError('')
      setQrDataUrl('')
    }
  }

  useEffect(() => {
    function updateMobile() {
      setMobile(isMobileDevice())
    }
    updateMobile()
    window.addEventListener('resize', updateMobile)
    window.addEventListener('orientationchange', updateMobile)
    return () => {
      window.removeEventListener('resize', updateMobile)
      window.removeEventListener('orientationchange', updateMobile)
    }
  }, [])

  useEffect(() => {
    loadAccountAndPaymentData()
  }, [loadAccountAndPaymentData])

  useEffect(() => {
    const orderId = readPendingPaymentOrderId()
    if (!orderId || !getToken()) return undefined

    let alive = true
    let timeoutId: number | null = null
    const deadline = Date.now() + 5 * 60 * 1000

    async function tick() {
      if (!alive) return
      setPaymentNotice('正在确认上一笔支付结果')
      try {
        const order = await fetchPaymentOrder(orderId)
        if (!alive) return
        const status = normalizeStatus(order.status)
        if (status === 'PAID') {
          await refreshAfterPaid(order)
          if (alive) setPaymentNotice('支付成功，权益已更新')
          return
        }
        if (isTerminalPaymentStatus(order.status)) {
          clearPendingPaymentOrder(order.order_id)
          if (alive) setPaymentNotice(paymentStatusText(order.status))
          return
        }
        if (Date.now() < deadline) {
          timeoutId = window.setTimeout(tick, 2500)
        } else {
          setPaymentNotice('支付结果仍在确认中，请稍后刷新页面查看')
        }
      } catch (error) {
        if (alive) setPaymentNotice(paymentErrorMessage(error))
      }
    }

    tick()
    return () => {
      alive = false
      if (timeoutId) window.clearTimeout(timeoutId)
    }
  }, [loadAccountAndPaymentData])

  useEffect(() => {
    if (paymentStep !== 'qr' || !activeOrder?.code_url) {
      setQrDataUrl('')
      return undefined
    }
    let alive = true
    QRCode.toDataURL(activeOrder.code_url, {
      width: 360,
      margin: 0,
      color: {
        dark: '#252823',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (alive) setQrDataUrl(url)
      })
      .catch((error) => {
        if (alive) setPaymentError(paymentErrorMessage(error))
      })
    return () => {
      alive = false
    }
  }, [activeOrder?.code_url, paymentStep])

  useEffect(() => {
    if (paymentStep !== 'qr' || !activeOrder?.order_id) return undefined

    let alive = true
    let timeoutId: number | null = null
    const orderId = activeOrder.order_id
    const deadline = Date.now() + 5 * 60 * 1000

    async function tick() {
      if (!alive) return
      try {
        const latest = await fetchPaymentOrder(orderId)
        if (!alive) return
        setActiveOrder(latest)
        const status = normalizeStatus(latest.status)
        if (status === 'PAID') {
          setPaymentError('')
          await refreshAfterPaid(latest)
          if (alive) setPaymentStep('success')
          return
        }
        if (isTerminalPaymentStatus(latest.status)) {
          clearPendingPaymentOrder(latest.order_id)
          setPaymentStep('failed')
          setPaymentError(paymentStatusText(latest.status))
          return
        }
        if (Date.now() >= deadline) {
          setPaymentError('支付确认超时，请稍后刷新页面查看订单结果')
          return
        }
      } catch (error) {
        if (alive) setPaymentError(paymentErrorMessage(error))
      }
      if (alive) timeoutId = window.setTimeout(tick, 2500)
    }

    tick()
    return () => {
      alive = false
      if (timeoutId) window.clearTimeout(timeoutId)
    }
  }, [activeOrder?.order_id, loadAccountAndPaymentData, paymentStep])

  if (mobile) return <MobileSubscriptionDesktopHint />

  return (
    <main className="subscription-page">
      {toast ? <div className={`aha-toast is-${toast.kind}`}>{toast.text}</div> : null}
      <a className="subscription-brand" href="/" aria-label="回到主页">
        <img className="brand-logo" src="/aha-logo-horizontal.svg" alt="Aha！灵光一现" />
      </a>
      <button className="account-back subscription-route-back" type="button" onClick={goBack} aria-label="返回">
        <ChevronLeft size={22} />
        <strong>返回</strong>
        <span className="account-back-divider" aria-hidden="true" />
        <em>订阅方案</em>
      </button>

      <section className="subscription-shell">
        <header className="subscription-page-head">
          <div>
            <h1>订阅与灵感</h1>
            <nav className="subscription-tabs" aria-label="订阅页面状态">
              <button type="button" className="is-active">订阅管理</button>
            </nav>
          </div>
        </header>

        {loadError ? <p className="subscription-alert is-error">{loadError}</p> : null}
        {paymentNotice ? <p className="subscription-alert">{paymentNotice}</p> : null}
        {plansData && !payConfigured ? <p className="subscription-alert is-error">支付暂不可用</p> : null}

        <section className="subscription-overview-card" aria-label="当前订阅">
          <div className="subscription-overview-plan">
            <span className="subscription-overview-icon is-plan"><CalendarCheck size={20} /></span>
            <div className="subscription-overview-copy">
              <span>当前套餐</span>
              <strong>{currentPlanName}</strong>
              <em>有效期至 {expiresText}</em>
            </div>
          </div>
          <div className="subscription-overview-balance">
            <span className="subscription-overview-icon is-balance"><Wallet size={20} /></span>
            <div className="subscription-overview-copy">
              <span>我的灵感余额</span>
              <strong>{formatNumber(lycheeBalance)}</strong>
            </div>
          </div>
          <div className="subscription-overview-quota">
            <span className="subscription-overview-icon is-quota"><Zap size={20} /></span>
            <div className="subscription-overview-copy">
              <span>本月套餐灵感</span>
              <strong>{currentPlanBaseLychee > 0 ? formatNumber(currentPlanBaseLychee) : '-'}</strong>
              <em>{currentPlanBaseLychee > 0 ? `月基础额度 ${formatNumber(currentPlanBaseLychee)}` : '基础权益'}</em>
              <div className="subscription-overview-line" aria-hidden="true">
                <span style={{ width: `${quotaPercent}%` }} />
              </div>
            </div>
          </div>
          <div className="subscription-overview-reward">
            <span className="subscription-overview-icon is-reward"><Gift size={20} /></span>
            <div className="subscription-overview-copy">
              <span>每日登录奖励</span>
              <strong>+{formatNumber(todaySignin)}</strong>
              <em>已连续签到 7 天</em>
            </div>
          </div>
        </section>

        <section className="subscription-plans-section" aria-label="选择订阅方案">
          <div className="subscription-section-head">
            <div>
              <h2>选择适合你的套餐</h2>
              <p className="subscription-section-note">所有套餐均按月计费，可随时升级或取消。</p>
            </div>
          </div>

          <div className="subscription-plan-grid">
            {plans.length ? plans.map((plan) => {
              const active = plan.current
              const showRecommended = plan.plan_id === RECOMMENDED_PLAN_ID && currentPlanId !== RECOMMENDED_PLAN_ID
              const disabled = !payConfigured || plan.plan_id === 'FREE' || !plan.purchasable
              const grantLychee = planQuoteGrantLychee(plan)
              const quoteAmountText = planQuoteAmountText(plan)
              const showQuote = Boolean(plan.quote && planQuoteAmountCents(plan) !== plan.price_cents)
              return (
                <article className={`subscription-plan-card ${showRecommended ? 'is-recommended' : ''} ${active ? 'is-current' : ''}`} key={plan.plan_id}>
                  {showRecommended ? <span className="subscription-plan-badge">推荐</span> : null}
                  <PlanIcon planId={plan.plan_id} />
                  <div className="subscription-plan-title">
                    <h3>{plan.name}</h3>
                  </div>
                  <p className="subscription-plan-tagline">{planTagline(plan)}</p>
                  <div className="subscription-price">
                    {plan.plan_id === 'FREE' || plan.price_cents <= 0 ? (
                      <strong>¥0</strong>
                    ) : (
                      <>
                        <strong>{plan.price_text}</strong>
                        <span>/ 月</span>
                      </>
                    )}
                  </div>
                  {showQuote ? <p className="subscription-plan-quote">本次支付 {quoteAmountText}</p> : null}
                  <dl>
                    <div>
                      <dt>每月基础灵感</dt>
                      <dd>{plan.base_lychee > 0 ? formatNumber(plan.base_lychee) : '0'}</dd>
                    </div>
                    <div>
                      <dt>每日登录奖励</dt>
                      <dd>{formatNumber(plan.daily_reward)}</dd>
                    </div>
                    <div>
                      <dt>本次发放</dt>
                      <dd>{grantLychee > 0 ? formatNumber(grantLychee) : '0'}</dd>
                    </div>
                  </dl>
                  {plan.plan_id !== 'FREE' && plan.unavailable_reason ? <p className="subscription-plan-reason">{displayCreditText(plan.unavailable_reason)}</p> : null}
                  <button type="button" disabled={disabled || active} onClick={() => openPlanOrder(plan)}>
                    {active ? '当前套餐' : planActionText(plan)}
                  </button>
                </article>
              )
            }) : (
              <div className="subscription-inline-state">
                {loadingData ? '正在读取套餐' : '暂无可用套餐'}
              </div>
            )}
          </div>
        </section>

        <section className="subscription-custom-buy" aria-label="购买灵感">
          <div className="subscription-custom-copy">
            <h2>购买灵感</h2>
            <p>灵感可用于发布作品、使用 AI 工具与高级功能。</p>
            <small>支付成功后自动到账，余额可在个人中心查看。</small>
          </div>
          <div className="subscription-custom-panel">
            <div className="subscription-custom-options">
              {fixedProducts.length ? fixedProducts.map((product) => (
                <button
                  type="button"
                  className={!customInput && customLychee === product.lychee_amount ? 'is-active' : ''}
                  key={product.lychee_amount}
                  onClick={() => {
                    setCustomLychee(product.lychee_amount)
                    setCustomInput('')
                  }}
                  disabled={!payConfigured}
                >
                  <img src="/inspiration.svg" alt="" aria-hidden="true" />
                  <span>{formatNumber(product.lychee_amount)} 灵感</span>
                  <em>{displayCreditText(product.amount_text)}</em>
                </button>
              )) : (
                <span className="subscription-inline-state">正在读取充值档位</span>
              )}
            </div>
            {lycheeProducts?.custom_enabled ? (
              <>
                <label className="subscription-custom-field">
                  <span>自定义数量</span>
                  <div className="subscription-custom-input-wrap">
                    <input
                      inputMode="numeric"
                      value={customInput}
                      placeholder={customMax ? `输入 ${customMin}-${customMax} 的整数` : `输入不少于 ${customMin} 的整数`}
                      onChange={(event) => {
                        const digits = event.currentTarget.value.replace(/\D/g, '').slice(0, 8)
                        setCustomInput(digits)
                        if (digits) setCustomLychee(Number(digits))
                      }}
                    />
                    <em>灵感</em>
                  </div>
                </label>
                <div className="subscription-custom-summary">
                  <span>应付金额</span>
                  <strong>{selectedLycheeAmountText}</strong>
                  <button type="button" onClick={() => openLycheeOrder(customAmountRaw, selectedLycheeAmountText, { custom: Boolean(customInput) })} disabled={!payConfigured}>
                    购买灵感
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </section>

        {/*
          Legacy subscription layout intentionally removed from the main flow.
          The payment dialog and backend calls are still shared below.
        */}
        {false ? (
          <>
        <div className="subscription-hero">
          <div className="subscription-hero-copy">
            <p className="subscription-eyebrow">Aha! Premium</p>
            <h1>让创意持续落地</h1>
            <p>选择合适的计划，获得更多灵感和创作资源，把你的想法变成精彩的网页作品。</p>
            <div className="subscription-hero-points" aria-label="订阅适用场景">
              <span>网页作品</span>
              <span>AI 工作台</span>
              <span>持续发布</span>
            </div>
          </div>
          <section className="subscription-status" aria-label="当前订阅">
            <div className="subscription-status-main">
              <span>当前计划</span>
              <strong>{currentPlanName}</strong>
              <em>{expiresText === '长期有效' ? '当前计划长期有效' : `有效期至 ${expiresText}`}</em>
            </div>
            <div className="subscription-status-balance">
              <img src="/inspiration.svg" alt="" aria-hidden="true" />
              <strong>{formatNumber(lycheeBalance)}</strong>
              <span>我的灵感</span>
            </div>
            <div className="subscription-status-meta">
              <span>查看消耗明细</span>
            </div>
            <div className="subscription-status-progress" aria-label="灵感余额参考">
              <span style={{ width: `${quotaPercent}%` }} />
            </div>
          </section>
        </div>

        <section className="subscription-account-strip" aria-label="账户额度状态">
          <div>
            <span>当前计划</span>
            <strong>{currentPlanName}</strong>
            <em>当前生效中</em>
          </div>
          <div>
            <span>到期时间</span>
            <strong>{expiresText}</strong>
            <em>{expiresText === '长期有效' ? '基础权益' : '按后端时间为准'}</em>
          </div>
          <div>
            <span>每月额度</span>
            <strong>{currentPlanBaseLychee > 0 ? `${formatNumber(currentPlanBaseLychee)} 灵感` : '基础额度'}</strong>
            <em>每日 {todaySignin} 灵感</em>
          </div>
          <div>
            <span>我的灵感</span>
            <strong>{formatNumber(lycheeBalance)}</strong>
            <em>{displayUserName}</em>
          </div>
        </section>

        <section className="subscription-plans-section" aria-label="选择订阅方案">
          <div className="subscription-section-head">
            <div>
              <p className="subscription-eyebrow">订阅方案</p>
              <h2>按创作频率选择</h2>
              <p className="subscription-section-note">所有计划均可随时升级，降级或取消后按后端规则生效。</p>
            </div>
          </div>

          <div className="subscription-plan-grid">
            {plans.length ? plans.map((plan) => {
              const active = plan.current
              const showRecommended = plan.plan_id === RECOMMENDED_PLAN_ID && currentPlanId !== RECOMMENDED_PLAN_ID
              const disabled = !payConfigured || plan.plan_id === 'FREE' || !plan.purchasable
              const grantLychee = planQuoteGrantLychee(plan)
              const quoteAmountText = planQuoteAmountText(plan)
              const showQuote = Boolean(plan.quote && planQuoteAmountCents(plan) !== plan.price_cents)
              return (
                <article className={`subscription-plan-card ${showRecommended ? 'is-recommended' : ''} ${active ? 'is-current' : ''}`} key={plan.plan_id}>
                  <div className="subscription-plan-visual">
                    <LycheePile count={planPileCount(plan.plan_id)} planId={plan.plan_id} />
                    {showRecommended ? <span className="subscription-plan-badge">推荐</span> : null}
                  </div>
                  <div className="subscription-plan-title">
                    <h3>{plan.name}</h3>
                    {active ? <span>当前订阅</span> : null}
                  </div>
                  <p className="subscription-plan-tagline">{planTagline(plan)}</p>
                  <div className="subscription-price">
                    {plan.plan_id === 'FREE' || plan.price_cents <= 0 ? (
                      <strong>免费</strong>
                    ) : (
                      <>
                        <strong>{plan.price_text}</strong>
                        <span>/ 月</span>
                      </>
                    )}
                  </div>
                  {showQuote ? <p className="subscription-plan-quote">本次支付 {quoteAmountText}</p> : null}
                  <dl>
                    <div>
                      <dt>适合场景</dt>
                      <dd>{planMainBenefit(plan)}</dd>
                    </div>
                    <div>
                      <dt>基础灵感</dt>
                      <dd>{plan.base_lychee > 0 ? formatNumber(plan.base_lychee) : '-'}</dd>
                    </div>
                    <div>
                      <dt>本次发放</dt>
                      <dd>{grantLychee > 0 ? formatNumber(grantLychee) : '-'}</dd>
                    </div>
                    <div>
                      <dt>登录赠送</dt>
                      <dd>{plan.daily_reward} / 天</dd>
                    </div>
                  </dl>
                  {plan.plan_id !== 'FREE' && plan.unavailable_reason ? <p className="subscription-plan-reason">{displayCreditText(plan.unavailable_reason)}</p> : null}
                  <button type="button" disabled={disabled} onClick={() => openPlanOrder(plan)}>
                    {planActionText(plan)}
                  </button>
                </article>
              )
            }) : (
              <div className="subscription-inline-state">
                {loadingData ? '正在读取套餐' : '暂无可用套餐'}
              </div>
            )}
          </div>
        </section>

        <section className="subscription-custom-buy" aria-label="购买灵感">
          <div className="subscription-custom-copy">
            <p className="subscription-eyebrow">灵感补充包</p>
            <h2>{displayCreditText(lycheeProducts?.exchange_rate_text || '临时补充创作额度')}</h2>
            <p>先选择预设数量或输入自定义数量，再点击购买灵感进入支付确认。</p>
          </div>
          <div className="subscription-custom-panel">
            <div className="subscription-custom-options">
              {fixedProducts.length ? fixedProducts.map((product) => (
                <button
                  type="button"
                  className={!customInput && customLychee === product.lychee_amount ? 'is-active' : ''}
                  key={product.lychee_amount}
                  onClick={() => {
                    setCustomLychee(product.lychee_amount)
                    setCustomInput('')
                  }}
                  disabled={!payConfigured}
                >
                  <img src="/inspiration.svg" alt="" aria-hidden="true" />
                  <span>{formatNumber(product.lychee_amount)}</span>
                  <em>{displayCreditText(product.amount_text)}</em>
                </button>
              )) : (
                <span className="subscription-inline-state">正在读取充值档位</span>
              )}
            </div>
            {lycheeProducts?.custom_enabled ? (
              <>
                <label className="subscription-custom-field">
                  <span>自定义灵感数</span>
                  <input
                    inputMode="numeric"
                    value={customInput}
                    placeholder={customMax ? `输入 ${customMin}-${customMax} 的整数` : `输入不少于 ${customMin} 的整数`}
                    onChange={(event) => {
                      const digits = event.currentTarget.value.replace(/\D/g, '').slice(0, 8)
                      setCustomInput(digits)
                      if (digits) setCustomLychee(Number(digits))
                    }}
                  />
                </label>
                <div className="subscription-custom-summary">
                  <span>应付</span>
                  <strong>{selectedLycheeAmountText}</strong>
                  <button type="button" onClick={() => openLycheeOrder(customAmountRaw, selectedLycheeAmountText, { custom: Boolean(customInput) })} disabled={!payConfigured}>
                    购买灵感
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </section>

        <section className="subscription-trust-row" aria-label="支付说明">
          <div><strong>安全支付</strong><span>多种支付方式</span></div>
          <div><strong>开具发票</strong><span>支持电子发票</span></div>
          <div><strong>消耗透明</strong><span>明细清晰可查</span></div>
          <div><strong>随时管理</strong><span>灵活调整计划</span></div>
        </section>
          </>
        ) : null}
      </section>

      {loadingData ? <SendSpinner className="subscription-loading" label="正在读取账户" showLabel /> : null}

      {selection ? (
        <PaymentDialog
          activeOrder={activeOrder}
          close={closeDialog}
          closing={closingOrder}
          creating={creatingOrder}
          errorMessage={paymentError}
          qrDataUrl={qrDataUrl}
          selection={selection}
          startPayment={startPayment}
          step={paymentStep}
        />
      ) : null}
    </main>
  )
}

function PaymentDialog({
  activeOrder,
  close,
  closing,
  creating,
  errorMessage,
  qrDataUrl,
  selection,
  startPayment,
  step,
}: {
  activeOrder: PaymentOrder | null
  close: () => void
  closing: boolean
  creating: boolean
  errorMessage: string
  qrDataUrl: string
  selection: PaymentSelection
  startPayment: () => void
  step: PaymentStep
}) {
  const [paidAgreementAccepted, setPaidAgreementAccepted] = useState(false)
  const title = paymentSelectionTitle(selection)
  const amountText = paymentSelectionAmountText(selection)
  const grantLychee = paymentSelectionGrantLychee(selection)

  return (
    <div className="subscription-payment-overlay" role="dialog" aria-modal="true" aria-label="微信支付">
      <section className="subscription-payment-dialog">
        <header>
          <div>
            <span>微信支付</span>
            <h2>{step === 'success' ? '购买成功' : step === 'failed' ? '支付未完成' : '确认订单'}</h2>
          </div>
          <button type="button" onClick={close} aria-label="关闭支付弹窗" disabled={closing}><X size={20} /></button>
        </header>

        {step === 'success' ? (
          <div className="subscription-payment-success">
            <span><Check size={30} /></span>
            <strong>权益已更新</strong>
            <p>订单已支付成功，订阅状态和灵感余额已刷新。</p>
            <button type="button" onClick={close}>完成</button>
          </div>
        ) : (
          <>
            <div className="subscription-order-card">
              <div>
                <span>订单内容</span>
                <strong>{title}</strong>
              </div>
              <em>{amountText}</em>
            </div>

            {selection.kind === 'membership' ? (
              <ul className="subscription-order-list">
                <li>本次将发放 <span className="subscription-serif-number">{formatNumber(grantLychee)}</span> 灵感</li>
                <li>订阅有效期内每日登录领取 <span className="subscription-serif-number">{formatNumber(selection.plan.daily_reward)}</span> 灵感，当日有效</li>
              </ul>
            ) : (
              <ul className="subscription-order-list">
                <li>支付成功后增加 <span className="subscription-serif-number">{formatNumber(selection.lycheeAmount)}</span> 灵感</li>
                <li>充值不会改变订阅等级和到期时间</li>
              </ul>
            )}

            {activeOrder ? (
              <p className="subscription-payment-status">
                订单状态：{paymentStatusText(activeOrder.status)}
                {activeOrder.message ? `，${activeOrder.message}` : ''}
              </p>
            ) : null}

            {step === 'qr' ? (
              <div className="subscription-payment-qr">
                <div className="subscription-qr-box" aria-label="微信支付二维码">
                  {qrDataUrl ? (
                    <img className="subscription-qr-image" src={qrDataUrl} alt="微信支付二维码" />
                  ) : (
                    <SendSpinner label="正在生成二维码" showLabel />
                  )}
                </div>
                <p>请使用微信扫码支付，支付完成后页面会自动刷新权益状态。</p>
              </div>
            ) : null}

            {step === 'redirecting' ? (
              <p className="subscription-payment-status">正在跳转到微信支付</p>
            ) : null}

            {errorMessage ? <p className="subscription-payment-error">{errorMessage}</p> : null}

            <footer>
              <div className="subscription-payment-agreement">
                <label htmlFor="subscription-paid-agreement">
                  <input
                    id="subscription-paid-agreement"
                    type="checkbox"
                    checked={paidAgreementAccepted}
                    onChange={(event) => setPaidAgreementAccepted(event.currentTarget.checked)}
                  />
                  <span>我已阅读并同意</span>
                </label>
                <a href="/legal/paid-service-agreement" target="_blank" rel="noreferrer">《付费协议》</a>
              </div>
              {step === 'confirm' || step === 'failed' ? (
                <button type="button" onClick={startPayment} disabled={!paidAgreementAccepted || creating}>
                  {creating ? '正在创建订单' : step === 'failed' ? '重新支付' : '微信支付'}
                  <ChevronRight size={18} />
                </button>
              ) : (
                <button type="button" disabled>
                  {step === 'redirecting' ? '正在跳转' : '等待支付'}
                </button>
              )}
            </footer>
          </>
        )}
      </section>
    </div>
  )
}

export default SubscriptionPage
