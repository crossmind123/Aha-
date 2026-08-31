import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Copy, Gift, Share2, Users, X } from 'lucide-react'
import {
  ACCOUNT_BALANCE_CHANGED_EVENT,
  fetchMe,
  fetchMyReferral,
  getToken,
  recordAnalyticsEvent,
  type ReferralInfo,
  type UserMe,
} from './lib/api'
import {
  cancelCurrentWechatSubscription,
  changeWechatSubscriptionNextPlan,
  createLycheePaymentOrder,
  createMembershipPaymentOrder,
  createWechatSubscription,
  fetchCurrentWechatSubscription,
  fetchLycheeProducts,
  fetchPaymentOrder,
  fetchPaymentPlans,
  type LycheeProduct,
  type LycheeProductsResponse,
  type PayChannel,
  type PaymentOrder,
  type PaymentOrderStatus,
  type PaymentPlan,
  type PaymentPlansResponse,
  type WechatSubscription,
  type WechatSubscriptionStatus,
} from './lib/paymentApi'
import { createWechatReviewPlans, WECHAT_REVIEW_LYCHEE_PRODUCTS } from './lib/subscriptionCatalog'
import { SendSpinner } from './SendSpinner'
import { AhaToast, type AhaToastKind } from './AhaToast'

type PaymentStep = 'confirm' | 'qr' | 'redirecting' | 'success' | 'failed'
type ReferralAction = 'share' | 'copy' | null

type PaymentSelection =
  | { kind: 'membership'; plan: PaymentPlan }
  | {
      kind: 'lychee'
      lycheeAmount: number
      amountText: string
      productId: string
      productName?: string
    }

const PLAN_PILE_COUNTS: Record<string, number> = {
  FREE: 1,
  STARTER: 2,
  PRO: 3,
  ADVANCED: 6,
}
const RECOMMENDED_PLAN_ID = 'PRO'
const CUSTOM_LYCHEE_MIN_FALLBACK = 100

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

function isAutoRenewOffer(plan: PaymentPlan) {
  return plan.billing_type.toUpperCase() === 'AUTO_RENEW'
}

function isRecurringPlan(plan: PaymentPlan) {
  return isAutoRenewOffer(plan) && plan.auto_renew_configured
}

function planCheckoutAmountText(plan: PaymentPlan) {
  if (isRecurringPlan(plan) && plan.intro_eligible && plan.intro_price_text) {
    return displayCreditText(plan.intro_price_text)
  }
  return planQuoteAmountText(plan)
}

function isMobileDevice() {
  if (typeof window === 'undefined') return false
  const mobileViewport = window.matchMedia('(max-width: 900px)').matches
  const mobileUserAgent = /Android|iPhone|iPad|iPod|Mobile/i.test(window.navigator.userAgent)
  return mobileViewport || mobileUserAgent
}

function normalizeStatus(status: PaymentOrderStatus | null | undefined) {
  return String(status ?? '').trim().toUpperCase()
}

function isTerminalPaymentStatus(status: PaymentOrderStatus | null | undefined) {
  return ['PAID', 'CLOSED', 'FAILED', 'ABNORMAL'].includes(normalizeStatus(status))
}

function normalizeSubscriptionStatus(status: WechatSubscriptionStatus | null | undefined) {
  return String(status ?? '').trim().toUpperCase()
}

function isSuccessfulSubscriptionStatus(status: WechatSubscriptionStatus | null | undefined) {
  return ['ACTIVE', 'PENDING_ACTIVATION', 'CANCEL_AT_PERIOD_END'].includes(normalizeSubscriptionStatus(status))
}

function isTerminalSubscriptionStatus(status: WechatSubscriptionStatus | null | undefined) {
  return ['CANCELED', 'EXPIRED', 'FAILED'].includes(normalizeSubscriptionStatus(status))
}

function subscriptionStatusText(subscription: WechatSubscription | null) {
  const status = normalizeSubscriptionStatus(subscription?.status)
  if (status === 'SIGNING') return '等待签约或首月支付'
  if (status === 'PENDING_ACTIVATION') return `已预约${subscription?.next_plan_name ? ` ${subscription.next_plan_name}` : '新套餐'}，下周期生效`
  if (status === 'ACTIVE') return '连续包月已开启'
  if (status === 'CANCEL_AT_PERIOD_END') return '自动续费已关闭，权益保留至本期结束'
  if (status === 'CANCELED') return '连续包月已取消'
  if (status === 'EXPIRED') return '连续包月已到期'
  if (status === 'FAILED') return '签约失败'
  return ''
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
  if (isRecurringPlan(plan)) return '开通连续包月'
  if (isAutoRenewOffer(plan)) return '单月购买'
  const orderType = planQuoteOrderType(plan)
  if (orderType.includes('UPGRADE')) return '升级订阅'
  if (orderType.includes('RENEW')) return '续费订阅'
  if (plan.current) return '续费订阅'
  return '购买订阅'
}

function paymentSelectionTitle(selection: PaymentSelection) {
  if (selection.kind === 'membership') return selection.plan.name
  if (selection.productName) return selection.productName
  return `购买 ${formatNumber(selection.lycheeAmount)} 灵感`
}

function paymentSelectionAmountText(selection: PaymentSelection) {
  if (selection.kind === 'membership') {
    return planCheckoutAmountText(selection.plan)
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
  if (
    message.includes('Failed to fetch dynamically imported module')
    || message.includes('Outdated Optimize Dep')
    || message.includes('/qrcode.js')
  ) {
    return '二维码生成失败：本地开发服务的二维码依赖缓存已过期，请重启开发服务后重试'
  }
  const known: Record<string, string> = {
    WECHAT_PAY_NOT_CONFIGURED: '支付暂不可用，请稍后再试',
    PAYMENT_PLAN_NOT_FOUND: '套餐不存在，请刷新后重试',
    PAYMENT_PLAN_FREE_NOT_PURCHASABLE: '免费套餐无需购买',
    MEMBERSHIP_DOWNGRADE_NOT_ALLOWED: '当前会员有效期内不能降级购买',
    PAYMENT_ORDER_NOT_FOUND: '订单不存在，请重新创建订单',
    PAYMENT_ORDER_ALREADY_PAID: '订单已经支付成功，正在刷新权益',
    PAYMENT_LYCHEE_AMOUNT_INVALID: '请输入有效的灵感数量',
    PAYMENT_LYCHEE_PRODUCT_INVALID: '灵感商品已变化，请刷新后重试',
    WECHAT_PAY_PREPAY_FAILED: '微信支付下单失败，请稍后重试',
    WECHAT_SUBSCRIPTION_NOT_CONFIGURED: '连续包月暂未开放，请稍后再试',
    WECHAT_SUBSCRIPTION_REQUIRED: '该套餐已升级为连续包月，请重新选择套餐',
    WECHAT_SUBSCRIPTION_ALREADY_EXISTS: '你已有连续包月协议，请在当前订阅中管理',
    WECHAT_SUBSCRIPTION_PLAN_CHANGE_PENDING: '你已有下周期套餐预约，请勿重复提交',
    INTERNAL_ERROR: '服务器暂时无法创建微信支付订单，请稍后再试',
    UNAUTHORIZED: '登录状态已失效，请重新登录',
  }
  for (const [code, text] of Object.entries(known)) {
    if (message.includes(code)) return text
  }
  return message.replace(/^.*返回\s+\d+:\s*/, '').trim() || '请求失败，请稍后重试'
}

function shouldRefreshProductsAfterPaymentError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return message.includes('PAYMENT_LYCHEE_PRODUCT_INVALID')
}

function redirectToLogin() {
  try {
    sessionStorage.setItem('aha:auth-return-to', `${window.location.pathname}${window.location.search}`)
  } catch {
    // ignore
  }
  window.location.href = '/login'
}

function customLycheeMin(products: LycheeProductsResponse | null) {
  return Math.max(1, products?.custom_min_lychee ?? CUSTOM_LYCHEE_MIN_FALLBACK)
}

function clampCustomLycheeAmount(value: number, products: LycheeProductsResponse | null) {
  const min = customLycheeMin(products)
  const max = products?.custom_max_lychee ?? Number.POSITIVE_INFINITY
  return Math.min(max, Math.max(min, Math.floor(value)))
}

function reconcileLycheeSelection(value: number, products: LycheeProductsResponse) {
  const purchasableProducts = products.fixed_products.filter((product) => product.purchasable)
  const defaultProduct = purchasableProducts.find((product) => product.first_purchase_only)
    ?? purchasableProducts[0]

  if (!Number.isFinite(value) || value <= 0) {
    return defaultProduct?.lychee_amount ?? customLycheeMin(products)
  }

  const selectedProduct = products.fixed_products.find((product) => product.lychee_amount === value)
  if (selectedProduct) {
    return selectedProduct.purchasable
      ? selectedProduct.lychee_amount
      : defaultProduct?.lychee_amount ?? customLycheeMin(products)
  }

  return clampCustomLycheeAmount(value, products)
}

function planTagline(plan: PaymentPlan) {
  const id = plan.plan_id.toUpperCase()
  if (id === 'FREE') return '逛逛Aha！社区作品'
  if (id === 'STARTER') return '体验作品与创作'
  if (id === 'PRO') return '适合创作小作品'
  if (id === 'ADVANCED') return '深度体验Aha！社区与 vibe coding'
  return '按你的体验和创作节奏补充额度'
}

function PlanGlyph({ planId }: { planId: string }) {
  const id = planId.toUpperCase()
  const gradientId = `plan-glyph-${planCssId(planId)}`
  const shadowId = `plan-glyph-shadow-${planCssId(planId)}`

  function glyph() {
    if (id === 'FREE') {
      return (
        <>
          <path d="m24 7.2 4.3 12.5L40.8 24l-12.5 4.3L24 40.8l-4.3-12.5L7.2 24l12.5-4.3Z" />
          <circle className="plan-glyph-jewel" cx="35.8" cy="12.5" r="2.3" />
          <circle className="plan-glyph-jewel" cx="11.8" cy="35.2" r="1.7" />
          <path className="plan-glyph-shine" d="M22.1 13.7 24 9.1l1.8 5.2" />
        </>
      )
    }
    if (id === 'STARTER') {
      return (
        <>
          <path d="M8.5 38.5v-9.2h8.2V22h7.6v-7.2h7.6V8h7.6v30.5Z" />
          <path className="plan-glyph-line" d="m12.1 25.2 8.1-8.1 5 5L36.4 11" />
          <path className="plan-glyph-line" d="M30.7 11h5.7v5.7" />
          <path className="plan-glyph-shine" d="M11.6 33.4h3.1" />
        </>
      )
    }
    if (id === 'PRO') {
      return (
        <>
          <path d="m24 6.8 15 8.6v17.2l-15 8.6-15-8.6V15.4Z" />
          <path className="plan-glyph-line" d="m9 15.4 15 8.7 15-8.7M24 24.1v17.1M16.4 11.1 24 24.1l7.6-13" />
          <path className="plan-glyph-cutout" d="m24 16.5 2.1 5.5 5.5 2.1-5.5 2.1-2.1 5.5-2.1-5.5-5.5-2.1 5.5-2.1Z" />
          <path className="plan-glyph-shine" d="m13 16.2 3.6-2.1" />
        </>
      )
    }
    if (id === 'ADVANCED') {
      return (
        <>
          <circle cx="24" cy="24" r="8.2" />
          <ellipse className="plan-glyph-line" cx="24" cy="24" rx="18.2" ry="7.5" transform="rotate(-24 24 24)" />
          <ellipse className="plan-glyph-line" cx="24" cy="24" rx="18.2" ry="7.5" transform="rotate(58 24 24)" />
          <circle className="plan-glyph-jewel" cx="38.7" cy="13.7" r="2.4" />
          <circle className="plan-glyph-jewel" cx="10.1" cy="33.7" r="1.8" />
          <path className="plan-glyph-shine" d="M21.1 20.4c1.3-1 2.8-1.4 4.3-1.1" />
        </>
      )
    }
    return (
      <>
        <path d="m7.5 20.2 7.2-9.5h18.6l7.2 9.5L24 41Z" />
        <path className="plan-glyph-line" d="m7.5 20.2 10.8.1L24 41l5.8-20.7 10.7-.1M14.7 10.7l3.6 9.6L24 10.7l5.8 9.6 3.5-9.6" />
        <path className="plan-glyph-shine" d="m15.2 14.1 1.5 3.8" />
        <path className="plan-glyph-line" d="M16.2 6.8 14 3.9M31.8 6.8 34 3.9M24 5V1.7" />
      </>
    )
  }

  return (
    <svg className="subscription-plan-glyph" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradientId} x1="9" y1="7" x2="39" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--plan-icon-light)" />
          <stop offset="0.48" stopColor="var(--plan-icon-main)" />
          <stop offset="1" stopColor="var(--plan-icon-dark)" />
        </linearGradient>
        <filter id={shadowId} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodColor="var(--plan-icon-shadow)" floodOpacity=".32" />
        </filter>
      </defs>
      <g className="plan-glyph-body" fill={`url(#${gradientId})`} filter={`url(#${shadowId})`}>
        {glyph()}
      </g>
    </svg>
  )
}

function PlanIcon({ planId }: { planId: string }) {
  return (
    <div className={`subscription-plan-icon plan-${planCssId(planId)}`}>
      <PlanGlyph planId={planId} />
    </div>
  )
}

type OverviewGlyphKind = 'plan' | 'balance' | 'quota' | 'reward'

function OverviewGlyph({ kind }: { kind: OverviewGlyphKind }) {
  return (
    <svg className="subscription-overview-glyph" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      {kind === 'plan' ? (
        <>
          <path className="overview-glyph-surface" d="M6.5 7.5h19v17h-19z" />
          <path className="overview-glyph-line" d="M9.5 5.5v4M22.5 5.5v4M6.5 11.5h19v13h-19z" />
          <path className="overview-glyph-line" d="m11.2 18 3 3 6.7-7" />
        </>
      ) : null}
      {kind === 'balance' ? (
        <>
          <ellipse className="overview-glyph-surface" cx="15" cy="10" rx="8.5" ry="4" />
          <path className="overview-glyph-line" d="M6.5 10v6c0 2.2 3.8 4 8.5 4s8.5-1.8 8.5-4v-6M6.5 16v6c0 2.2 3.8 4 8.5 4 2.3 0 4.4-.4 5.9-1.2" />
          <ellipse className="overview-glyph-line" cx="15" cy="10" rx="8.5" ry="4" />
          <path className="overview-glyph-line" d="m25.5 18 .9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9Z" />
        </>
      ) : null}
      {kind === 'quota' ? (
        <>
          <circle className="overview-glyph-surface" cx="16" cy="16" r="10" />
          <path className="overview-glyph-line" d="M7.6 21.4A10 10 0 1 1 24.4 21" />
          <path className="overview-glyph-line" d="m17.4 8.8-5 8h3.9l-1.7 6.4 5.2-8h-4Z" />
        </>
      ) : null}
      {kind === 'reward' ? (
        <>
          <path className="overview-glyph-surface" d="M6.5 13h19v13h-19z" />
          <path className="overview-glyph-line" d="M6.5 13h19v13h-19zM16 13v13M5 10h22v5H5z" />
          <path className="overview-glyph-line" d="M16 10H9.8c-2.5 0-3.3-3.3-1.1-4.5C11.4 4 14.3 7.4 16 10Zm0 0h6.2c2.5 0 3.3-3.3 1.1-4.5C20.6 4 17.7 7.4 16 10Z" />
        </>
      ) : null}
    </svg>
  )
}

function planMainBenefit(plan: PaymentPlan) {
  if (plan.base_lychee <= 0) return '可浏览作品广场和需求'
  return `每月基础额度 ${formatNumber(plan.base_lychee)} 灵感`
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
  const [user, setUser] = useState<UserMe | null>(null)
  const [plansData, setPlansData] = useState<PaymentPlansResponse | null>(null)
  const [currentSubscription, setCurrentSubscription] = useState<WechatSubscription | null>(null)
  const [lycheeProducts, setLycheeProducts] = useState<LycheeProductsResponse | null>(null)
  const [referral, setReferral] = useState<ReferralInfo | null>(null)
  const [referralLoading, setReferralLoading] = useState(true)
  const [referralAction, setReferralAction] = useState<ReferralAction>(null)
  const [referralCopied, setReferralCopied] = useState(false)
  const [loadingData, setLoadingData] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [customLychee, setCustomLychee] = useState(0)
  const [customInput, setCustomInput] = useState('')
  const [selection, setSelection] = useState<PaymentSelection | null>(null)
  const [paymentStep, setPaymentStep] = useState<PaymentStep>('confirm')
  const [activeOrder, setActiveOrder] = useState<PaymentOrder | null>(null)
  const [activeSubscription, setActiveSubscription] = useState<WechatSubscription | null>(null)
  const [creatingOrder, setCreatingOrder] = useState(false)
  const [cancelingSubscription, setCancelingSubscription] = useState(false)
  const [paymentError, setPaymentError] = useState('')
  const [toast, setToast] = useState<{ text: string; kind: AhaToastKind } | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState('')
  const referralCopiedTimerRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (referralCopiedTimerRef.current !== null) window.clearTimeout(referralCopiedTimerRef.current)
  }, [])

  function showToast(text: string, kind: AhaToastKind = 'status') {
    setToast({ text, kind })
    window.setTimeout(() => setToast(null), 2600)
  }

  const refreshLycheeProducts = useCallback(async () => {
    const nextProducts = await fetchLycheeProducts()
    setLycheeProducts(nextProducts)
    setCustomLychee((current) => reconcileLycheeSelection(current, nextProducts))
    return nextProducts
  }, [])

  const loadAccountAndPaymentData = useCallback(async (options: { silent?: boolean; forceUser?: boolean } = {}) => {
    if (!options.silent) setLoadingData(true)
    if (!options.silent) setReferralLoading(true)
    setLoadError('')
    if (!getToken()) {
      setUser(null)
      setPlansData(null)
      setCurrentSubscription(null)
      setLycheeProducts(null)
      setReferral(null)
      setLoadError('请先登录后再购买订阅或灵感')
      if (!options.silent) setLoadingData(false)
      if (!options.silent) setReferralLoading(false)
      return
    }
    try {
      const [nextUser, nextPlans, nextProducts, nextReferral] = await Promise.all([
        fetchMe({ force: options.forceUser }),
        fetchPaymentPlans(),
        fetchLycheeProducts(),
        fetchMyReferral().catch(() => null),
      ])
      const nextSubscription = nextPlans.plans.some((plan) => plan.auto_renew_configured)
        ? await fetchCurrentWechatSubscription()
        : null
      setUser(nextUser)
      setPlansData(nextPlans)
      setCurrentSubscription(nextSubscription)
      setLycheeProducts(nextProducts)
      setReferral(nextReferral)
      setCustomLychee((current) => reconcileLycheeSelection(current, nextProducts))
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : String(error)
      if (rawMessage.includes('UNAUTHORIZED') || rawMessage.includes('返回 401')) {
        setUser(null)
        setPlansData(null)
        setCurrentSubscription(null)
        setLycheeProducts(null)
        setReferral(null)
      }
      setLoadError(paymentErrorMessage(error))
    } finally {
      if (!options.silent) setLoadingData(false)
      if (!options.silent) setReferralLoading(false)
    }
  }, [])

  const currentPlanId = plansData?.membership?.plan_id ?? ''
  const apiPlans = (plansData?.plans ?? []).filter((plan) => plan.enabled && plan.plan_id.toUpperCase() !== 'FLAGSHIP')
  const wechatReviewMode = Boolean(plansData && !apiPlans.some(isAutoRenewOffer))
  const plans = wechatReviewMode ? createWechatReviewPlans(currentPlanId) : apiPlans
  const apiFixedProducts = (lycheeProducts?.fixed_products ?? []).filter((product) => (
    ['LYCHEE_3000', 'LYCHEE_15000', 'LYCHEE_30000'].includes(product.product_id)
  ))
  const fixedProducts = wechatReviewMode ? WECHAT_REVIEW_LYCHEE_PRODUCTS : apiFixedProducts
  const currentPlan = useMemo(() => (
    plans.find((plan) => plan.plan_id === currentPlanId) ?? plans.find((plan) => plan.current) ?? null
  ), [currentPlanId, plans])
  const currentPlanName = wechatReviewMode ? currentPlan?.name || '免费版' : plansData?.membership?.name || currentPlan?.name || '免费版'
  const lycheeBalance = plansData?.lychee_count ?? user?.lychee_count ?? 0
  const todaySignin = wechatReviewMode ? currentPlan?.daily_reward ?? 0 : plansData?.membership?.daily_reward_amount ?? currentPlan?.daily_reward ?? 0
  const displayUserName = user?.display_name?.trim() || 'Aha！灵光一现用户'
  const expiresAt = plansData?.membership?.expires_at
  const periodEnd = currentSubscription?.current_period_end ?? expiresAt
  const expiresText = periodEnd ? new Date(periodEnd).toLocaleDateString('zh-CN') : '长期有效'
  const currentPlanBaseLychee = currentPlan?.base_lychee ?? 0
  const quotaPercent = currentPlanBaseLychee > 0
    ? Math.min(100, Math.round((lycheeBalance / currentPlanBaseLychee) * 100))
    : lycheeBalance > 0 ? 100 : 0
  const payConfigured = plansData?.wechat_pay_configured ?? false
  const purchaseEnabled = payConfigured && !wechatReviewMode
  const requestedLycheeAmount = customInput ? Number(customInput) : customLychee
  const matchingFixedProduct = fixedProducts.find((product) => product.lychee_amount === Math.floor(requestedLycheeAmount))
    ?? fixedProducts[0]
  const customAmountRaw = matchingFixedProduct?.lychee_amount ?? requestedLycheeAmount
  const customAmountCents = matchingFixedProduct?.amount_cents ?? Math.ceil(customAmountRaw * (lycheeProducts?.cent_per_lychee ?? 1))
  const customAmountText = formatCents(customAmountCents)
  const selectedLycheeAmountText = displayCreditText(matchingFixedProduct?.amount_text ?? customAmountText)
  const selectedProductUnavailableReason = matchingFixedProduct && !matchingFixedProduct.purchasable
    ? matchingFixedProduct.unavailable_reason || '该商品暂不可购买'
    : ''
  const customMin = customLycheeMin(lycheeProducts)
  const customMax = lycheeProducts?.custom_max_lychee ?? null
  const currentSubscriptionStatusText = subscriptionStatusText(currentSubscription)
  const currentSubscriptionStatus = normalizeSubscriptionStatus(currentSubscription?.status)
  const canCancelSubscription = ['ACTIVE', 'PENDING_ACTIVATION'].includes(currentSubscriptionStatus)
  const hasRecurringPlans = plans.some(isRecurringPlan)
  const hasPendingRecurringOffers = plans.some((plan) => isAutoRenewOffer(plan) && !plan.auto_renew_configured)
  const referralRewardLychee = wechatReviewMode ? 1000 : referral?.rewardLycheePerUser ?? 1000

  function goBack() {
    if (window.history.length > 1) {
      window.history.back()
      return
    }
    window.location.href = '/'
  }

  async function ensureReferralInfo() {
    if (referral?.inviteUrl) return referral
    if (referralLoading) {
      showToast('邀请链接正在准备，请稍候')
      return null
    }
    setReferralLoading(true)
    try {
      const nextReferral = await fetchMyReferral()
      setReferral(nextReferral)
      return nextReferral
    } catch (error) {
      showToast(paymentErrorMessage(error) || '邀请信息读取失败，请稍后再试', 'error')
      return null
    } finally {
      setReferralLoading(false)
    }
  }

  async function writeClipboardText(value: string) {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(value)
        return true
      } catch {
        // 在不支持 Clipboard API 的浏览器中继续使用兼容复制。
      }
    }
    const textarea = document.createElement('textarea')
    textarea.value = value
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    textarea.style.pointerEvents = 'none'
    document.body.appendChild(textarea)
    textarea.select()
    textarea.setSelectionRange(0, value.length)
    let copied = false
    try {
      copied = document.execCommand('copy')
    } finally {
      textarea.remove()
    }
    return copied
  }

  function showReferralCopied() {
    setReferralCopied(true)
    if (referralCopiedTimerRef.current !== null) window.clearTimeout(referralCopiedTimerRef.current)
    referralCopiedTimerRef.current = window.setTimeout(() => {
      setReferralCopied(false)
      referralCopiedTimerRef.current = null
    }, 2200)
  }

  async function copyReferralLink(preloadedReferral?: ReferralInfo, manageAction = true) {
    if (manageAction && referralAction) return false
    if (manageAction) setReferralAction('copy')
    const nextReferral = preloadedReferral ?? await ensureReferralInfo()
    if (!nextReferral?.inviteUrl) {
      if (manageAction) setReferralAction(null)
      return false
    }
    try {
      const copied = await writeClipboardText(nextReferral.inviteUrl)
      if (!copied) throw new Error('CLIPBOARD_WRITE_FAILED')
      showReferralCopied()
      showToast('邀请链接已复制')
      void recordAnalyticsEvent({
        eventName: 'REFERRAL_LINK_SHARED',
        pageKey: 'my_referral',
        source: 'copy_link',
      }).catch(() => undefined)
      return true
    } catch {
      showToast('复制失败，请稍后再试', 'error')
      return false
    } finally {
      if (manageAction) setReferralAction(null)
    }
  }

  async function shareReferral() {
    if (referralAction) return
    setReferralAction('share')
    try {
      const nextReferral = await ensureReferralInfo()
      if (!nextReferral?.inviteUrl) return
      if (typeof navigator.share !== 'function') {
        await copyReferralLink(nextReferral, false)
        return
      }
      await navigator.share({
        title: 'Aha！灵光一现',
        text: `邀请好友，双方各得 ${formatNumber(nextReferral.rewardLycheePerUser)} 灵感`,
        url: nextReferral.inviteUrl,
      })
      showToast('邀请已分享')
      void recordAnalyticsEvent({
        eventName: 'REFERRAL_LINK_SHARED',
        pageKey: 'my_referral',
        source: 'system_share',
      }).catch(() => undefined)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      const nextReferral = referral?.inviteUrl ? referral : await ensureReferralInfo()
      if (nextReferral) await copyReferralLink(nextReferral, false)
    } finally {
      setReferralAction(null)
    }
  }

  function openPlanOrder(plan: PaymentPlan) {
    if (!getToken()) {
      redirectToLogin()
      return
    }
    if ((!purchaseEnabled && !wechatReviewMode) || plan.plan_id === 'FREE' || !plan.purchasable) return
    setPaymentError('')
    setActiveOrder(null)
    setActiveSubscription(null)
    setQrDataUrl('')
    setPaymentStep('confirm')
    setSelection({ kind: 'membership', plan })
  }

  function openLycheeOrder(
    lycheeAmount: number,
    amountText: string,
    options: { custom?: boolean; product?: LycheeProduct } = {},
  ) {
    if (!getToken()) {
      redirectToLogin()
      return
    }
    if (!purchaseEnabled && !wechatReviewMode) return
    if (options.product && !options.product.purchasable) {
      showToast(options.product.unavailable_reason || '该商品暂不可购买', 'error')
      return
    }
    const rawAmount = Math.floor(lycheeAmount)
    if (options.custom && rawAmount < customMin) {
      showToast(`自定义灵感数量不能少于 ${formatNumber(customMin)}。`, 'error')
      return
    }
    const nextAmount = options.custom
      ? clampCustomLycheeAmount(rawAmount, lycheeProducts)
      : rawAmount
    setPaymentError('')
    setActiveOrder(null)
    setActiveSubscription(null)
    setQrDataUrl('')
    setPaymentStep('confirm')
    setSelection({
      kind: 'lychee',
      lycheeAmount: nextAmount,
      amountText,
      productId: options.product?.product_id ?? '',
      productName: options.product?.name,
    })
  }

  async function cancelAutoRenew() {
    if (!canCancelSubscription || cancelingSubscription) return
    const confirmed = window.confirm(`关闭后将不再自动扣费，当前权益仍可使用至 ${expiresText}。确认关闭自动续费吗？`)
    if (!confirmed) return
    setCancelingSubscription(true)
    try {
      const canceled = await cancelCurrentWechatSubscription()
      setCurrentSubscription(canceled)
      await loadAccountAndPaymentData({ silent: true, forceUser: true })
      showToast('自动续费已关闭，当前周期权益不受影响')
    } catch (error) {
      showToast(paymentErrorMessage(error), 'error')
    } finally {
      setCancelingSubscription(false)
    }
  }

  async function refreshAfterPaid(order: PaymentOrder) {
    await loadAccountAndPaymentData({ silent: true, forceUser: true })
    window.dispatchEvent(new Event(ACCOUNT_BALANCE_CHANGED_EVENT))
  }

  async function startPayment() {
    if (!selection || creatingOrder) return
    if (!getToken()) {
      redirectToLogin()
      return
    }
    if (wechatReviewMode) {
      setPaymentError('微信支付暂时无法连接，请稍后重试')
      return
    }
    if (!purchaseEnabled) {
      setPaymentError('支付暂不可用，请稍后再试')
      return
    }

    const payChannel: PayChannel = isMobileDevice() ? 'H5' : 'NATIVE'
    setCreatingOrder(true)
    setPaymentError('')
    try {
      if (selection.kind === 'membership' && isRecurringPlan(selection.plan)) {
        const hasExistingSubscription = ['ACTIVE', 'PENDING_ACTIVATION', 'CANCEL_AT_PERIOD_END'].includes(currentSubscriptionStatus)
        const switchingPlan = hasExistingSubscription
          && Boolean(currentSubscription?.plan_id)
          && currentSubscription?.plan_id !== selection.plan.plan_id
        const createdSubscription = switchingPlan
          ? await changeWechatSubscriptionNextPlan(selection.plan.plan_id)
          : await createWechatSubscription(selection.plan.plan_id, payChannel)
        setActiveSubscription(createdSubscription)
        setActiveOrder(null)

        if (isSuccessfulSubscriptionStatus(createdSubscription.status)) {
          await loadAccountAndPaymentData({ silent: true, forceUser: true })
          setPaymentStep('success')
          return
        }

        const redirectUrl = createdSubscription.sign_url || createdSubscription.h5_url
        if (switchingPlan || payChannel === 'H5') {
          if (!redirectUrl) throw new Error('后端没有返回微信签约链接')
          setPaymentStep('redirecting')
          window.location.href = redirectUrl
          return
        }

        if (!createdSubscription.code_url) throw new Error('后端没有返回签约二维码')
        setPaymentStep('qr')
        return
      }

      if (selection.kind === 'lychee' && !selection.productId) {
        throw new Error('PAYMENT_LYCHEE_PRODUCT_INVALID')
      }
      const created = selection.kind === 'membership'
        ? await createMembershipPaymentOrder(selection.plan.plan_id, payChannel)
        : await createLycheePaymentOrder(selection.productId, payChannel)
      setActiveOrder(created)
      setActiveSubscription(null)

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
      if (selection.kind === 'lychee' && shouldRefreshProductsAfterPaymentError(error)) {
        try {
          await refreshLycheeProducts()
        } catch {
          // Keep the order error visible; the next page refresh will retry the product request.
        }
      }
    } finally {
      setCreatingOrder(false)
    }
  }

  function closeDialog() {
    setSelection(null)
    setPaymentStep('confirm')
    setActiveOrder(null)
    setActiveSubscription(null)
    setPaymentError('')
    setQrDataUrl('')
  }

  useEffect(() => {
    loadAccountAndPaymentData()
  }, [loadAccountAndPaymentData])

  useEffect(() => {
    const codeUrl = activeSubscription?.code_url ?? activeOrder?.code_url
    if (paymentStep !== 'qr' || !codeUrl) {
      setQrDataUrl('')
      return undefined
    }
    const qrCodeUrl = codeUrl
    let alive = true
    async function createQrDataUrl() {
      try {
        const QRCode = (await import('qrcode')).default
        const url = await QRCode.toDataURL(qrCodeUrl, {
          width: 360,
          margin: 0,
          color: {
            dark: '#252823',
            light: '#ffffff',
          },
        })
        if (alive) setQrDataUrl(url)
      } catch (error) {
        if (alive) setPaymentError(paymentErrorMessage(error))
      }
    }
    void createQrDataUrl()
    return () => {
      alive = false
    }
  }, [activeOrder?.code_url, activeSubscription?.code_url, paymentStep])

  useEffect(() => {
    if (paymentStep !== 'qr' || !activeSubscription?.subscription_id) return undefined

    let alive = true
    let timeoutId: number | null = null
    const deadline = Date.now() + 5 * 60 * 1000

    async function tick() {
      if (!alive) return
      try {
        const latest = await fetchCurrentWechatSubscription()
        if (!alive) return
        setActiveSubscription(latest)
        setCurrentSubscription(latest)
        if (isSuccessfulSubscriptionStatus(latest.status)) {
          setPaymentError('')
          await loadAccountAndPaymentData({ silent: true, forceUser: true })
          if (alive) setPaymentStep('success')
          return
        }
        if (isTerminalSubscriptionStatus(latest.status)) {
          setPaymentStep('failed')
          setPaymentError(latest.message || subscriptionStatusText(latest) || '签约未完成')
          return
        }
        if (Date.now() >= deadline) {
          setPaymentError('签约确认超时，请稍后刷新页面查看订阅状态')
          return
        }
      } catch (error) {
        if (alive) setPaymentError(paymentErrorMessage(error))
      }
      if (alive) timeoutId = window.setTimeout(tick, 2000)
    }

    void tick()
    return () => {
      alive = false
      if (timeoutId) window.clearTimeout(timeoutId)
    }
  }, [activeSubscription?.subscription_id, loadAccountAndPaymentData, paymentStep])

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
          setPaymentStep('failed')
          setPaymentError(latest.message || paymentStatusText(latest.status))
          return
        }
        if (Date.now() >= deadline) {
          setPaymentError('支付确认超时，请稍后刷新页面查看订单结果')
          return
        }
      } catch (error) {
        if (alive) setPaymentError(paymentErrorMessage(error))
      }
      if (alive) timeoutId = window.setTimeout(tick, 2000)
    }

    tick()
    return () => {
      alive = false
      if (timeoutId) window.clearTimeout(timeoutId)
    }
  }, [activeOrder?.order_id, loadAccountAndPaymentData, paymentStep])

  return (
    <main className="subscription-page">
      {toast ? <AhaToast kind={toast.kind}>{toast.text}</AhaToast> : null}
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

        {loadError ? <AhaToast kind="error" variant="inline">{loadError}</AhaToast> : null}
        {plansData && !payConfigured ? <AhaToast kind="error" variant="inline">支付暂不可用</AhaToast> : null}
        {loadingData ? <SendSpinner className="subscription-loading" label="正在读取账户" showLabel /> : null}

        <div className="subscription-account-panel">
        <section className="subscription-overview-card" aria-label="当前订阅">
          <div className="subscription-overview-plan">
            <span className="subscription-overview-icon is-plan"><OverviewGlyph kind="plan" /></span>
            <div className="subscription-overview-copy">
              <span>当前套餐</span>
              <strong>{currentPlanName}</strong>
              <em>{currentSubscriptionStatusText || `有效期至 ${expiresText}`}</em>
              {canCancelSubscription ? (
                <button type="button" onClick={() => void cancelAutoRenew()} disabled={cancelingSubscription}>
                  {cancelingSubscription ? '正在关闭' : '关闭自动续费'}
                </button>
              ) : null}
            </div>
          </div>
          <div className="subscription-overview-balance">
            <span className="subscription-overview-icon is-balance"><OverviewGlyph kind="balance" /></span>
            <div className="subscription-overview-copy">
              <span>我的灵感余额</span>
              <strong>{formatNumber(lycheeBalance)}</strong>
            </div>
          </div>
          <div className="subscription-overview-quota">
            <span className="subscription-overview-icon is-quota"><OverviewGlyph kind="quota" /></span>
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
            <span className="subscription-overview-icon is-reward"><OverviewGlyph kind="reward" /></span>
            <div className="subscription-overview-copy">
              <span>每日登录奖励</span>
              <strong>+{formatNumber(todaySignin)}</strong>
              <em>已连续签到 7 天</em>
            </div>
          </div>
        </section>

        <section className="subscription-referral-card" aria-label="好友邀请">
          <div className="subscription-referral-main">
            <span className="subscription-referral-icon"><Gift size={24} /></span>
            <div>
              <span>好友邀请</span>
              <h2>邀请好友，双方各得 {formatNumber(referralRewardLychee)} 灵感</h2>
              <p>把专属链接分享给朋友，对方完成注册后奖励会自动到账。</p>
            </div>
          </div>
          <div className="subscription-referral-stats" aria-label="邀请统计">
            <span><Users size={17} /><em>成功邀请</em><strong>{formatNumber(referral?.successfulInviteCount ?? 0)}</strong></span>
            <span><img src="/inspiration.svg" alt="" aria-hidden="true" /><em>累计奖励</em><strong>{formatNumber(referral?.totalEarnedLychee ?? 0)}</strong></span>
          </div>
          <div className="subscription-referral-actions">
            <button type="button" onClick={() => void shareReferral()} disabled={referralLoading || referralAction !== null}>
              <Share2 size={17} />
              <span>{referralLoading ? '正在准备' : referralAction === 'share' ? '正在打开' : '分享邀请'}</span>
            </button>
            <button type="button" onClick={() => void copyReferralLink()} disabled={referralLoading || referralAction !== null}>
              {referralCopied ? <Check size={17} /> : <Copy size={17} />}
              <span>{referralAction === 'copy' ? '复制中' : referralCopied ? '已复制' : '复制链接'}</span>
            </button>
          </div>
        </section>
        </div>

        <section className="subscription-plans-section" aria-label="选择订阅方案">
          <div className="subscription-section-head">
            <div>
              <h2>选择订阅套餐</h2>
              <p className="subscription-section-note">
                {wechatReviewMode
                  ? '付费套餐均为连续包月，按月自动续费，可随时关闭；套餐灵感每个计费周期重置。'
                  : hasRecurringPlans
                    ? '连续包月按月自动续费，可随时关闭；套餐灵感每个计费周期重置。'
                  : hasPendingRecurringOffers
                    ? '连续包月筹备中，当前按钮继续使用单月支付；正式开放后将按月自动续费。'
                    : '会员购买继续使用单月支付。'}
              </p>
            </div>
          </div>

          <div className="subscription-plan-grid">
            {plans.length ? plans.map((plan) => {
              const active = plan.current
              const showRecommended = plan.plan_id === RECOMMENDED_PLAN_ID && currentPlanId !== RECOMMENDED_PLAN_ID
              const changePending = currentSubscriptionStatus === 'PENDING_ACTIVATION'
              const disabled = (!purchaseEnabled && !wechatReviewMode) || plan.plan_id === 'FREE' || !plan.purchasable || (changePending && !plan.current)
              const grantLychee = planQuoteGrantLychee(plan)
              const quoteAmountText = planQuoteAmountText(plan)
              const showQuote = Boolean(plan.quote && planQuoteAmountCents(plan) !== plan.price_cents)
              const recurring = isRecurringPlan(plan)
              const pendingRecurring = isAutoRenewOffer(plan) && !plan.auto_renew_configured
              const showIntroPrice = recurring && plan.intro_eligible && Boolean(plan.intro_price_text)
              const hasExistingSubscription = ['ACTIVE', 'PENDING_ACTIVATION', 'CANCEL_AT_PERIOD_END'].includes(currentSubscriptionStatus)
              const switchingPlan = recurring && hasExistingSubscription && currentSubscription?.plan_id !== plan.plan_id
              return (
                <article className={`subscription-plan-card plan-${planCssId(plan.plan_id)} ${showRecommended ? 'is-recommended' : ''} ${active ? 'is-current' : ''}`} key={plan.plan_id}>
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
                        <strong>{showIntroPrice ? plan.intro_price_text : plan.price_text}</strong>
                        <span>{showIntroPrice ? '首月' : '/ 月'}</span>
                      </>
                    )}
                  </div>
                  {showIntroPrice ? (
                    <p className="subscription-plan-quote">次月起 {plan.price_text}/月 · 自动续费</p>
                  ) : recurring ? (
                    <p className="subscription-plan-quote">连续包月 · 每月 {plan.price_text} 自动续费</p>
                  ) : pendingRecurring ? (
                    <p className="subscription-plan-quote">
                      连续包月筹备中{plan.intro_eligible && plan.intro_price_text ? `：首月 ${plan.intro_price_text}，次月起 ${plan.price_text}/月` : `：${plan.price_text}/月`}
                    </p>
                  ) : showQuote ? (
                    <p className="subscription-plan-quote">本次支付 {quoteAmountText}</p>
                  ) : null}
                  <dl>
                    <div>
                      <dt>{plan.plan_id === 'FREE' ? '新用户首月灵感' : '每月基础灵感'}</dt>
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
                    <div>
                      <dt>可发布应用数</dt>
                      <dd>限时无限量</dd>
                    </div>
                  </dl>
                  {plan.plan_id !== 'FREE' && plan.unavailable_reason ? <p className="subscription-plan-reason">{displayCreditText(plan.unavailable_reason)}</p> : null}
                  {plan.purchasable || active ? (
                    <button type="button" disabled={disabled || active} onClick={() => openPlanOrder(plan)}>
                      {active ? '当前套餐' : changePending && currentSubscription?.next_plan_id === plan.plan_id ? '已预约下周期生效' : switchingPlan ? '预约下周期切换' : planActionText(plan)}
                    </button>
                  ) : null}
                </article>
              )
            }) : (
              <div className="subscription-inline-state">
                {loadingData ? '正在读取套餐' : '暂无可用套餐'}
              </div>
            )}
          </div>
          <div className="subscription-renewal-disclosure">
            <div>
              <strong>连续包月说明</strong>
              <span>首月按优惠价支付，次月起按套餐标准月费自动续费。用户可在本页订阅管理或微信支付中关闭自动续费，关闭后当前已付周期继续有效。</span>
            </div>
            <a href="/legal/paid-service-agreement" target="_blank" rel="noreferrer">《付费及自动续费协议》</a>
          </div>
        </section>

        <section className="subscription-custom-buy" aria-label="购买灵感">
          <div className="subscription-custom-copy">
            <p className="subscription-eyebrow">固定灵感包</p>
            <h2>单独购买灵感</h2>
            <p>购买后计入永久灵感，不随订阅到期失效。</p>
          </div>
          <div className="subscription-custom-panel">
            <div className="subscription-custom-options">
              {fixedProducts.length ? fixedProducts.map((product) => (
                <button
                  type="button"
                  className={[
                    matchingFixedProduct?.product_id === product.product_id ? 'is-active' : '',
                  ].filter(Boolean).join(' ')}
                  key={product.product_id}
                  onClick={() => {
                    setCustomLychee(product.lychee_amount)
                    setCustomInput('')
                  }}
                  disabled={!payConfigured || !product.purchasable}
                  title={!product.purchasable ? product.unavailable_reason || '该商品暂不可购买' : undefined}
                >
                  <img src="/inspiration.svg" alt="" aria-hidden="true" />
                  <span className="subscription-custom-product-copy">
                    <span className="subscription-custom-product-heading">
                      <strong className="subscription-custom-product-name">{product.name}</strong>
                    </span>
                    <span className="subscription-custom-product">
                      <strong className="subscription-custom-number">{formatNumber(product.lychee_amount)}</strong>
                      <span>灵感</span>
                    </span>
                    {!product.purchasable && product.unavailable_reason ? (
                      <small className="subscription-custom-product-reason">{product.unavailable_reason}</small>
                    ) : null}
                  </span>
                  <em>{displayCreditText(product.amount_text)}</em>
                </button>
              )) : (
                <span className="subscription-inline-state">
                  {loadingData ? '正在读取灵感包' : '暂无可用灵感包，请检查后端商品配置'}
                </span>
              )}
            </div>
            {matchingFixedProduct ? (
              <div className="subscription-custom-summary">
                <div className="subscription-custom-summary-copy">
                  <span>应付金额</span>
                  <strong>{selectedLycheeAmountText}</strong>
                  {selectedProductUnavailableReason ? <small>{selectedProductUnavailableReason}</small> : null}
                </div>
                <button
                  type="button"
                  onClick={() => openLycheeOrder(customAmountRaw, selectedLycheeAmountText, {
                    product: matchingFixedProduct,
                  })}
                  disabled={(!purchaseEnabled && !wechatReviewMode) || !matchingFixedProduct.purchasable || Boolean(selectedProductUnavailableReason)}
                >
                  {selectedProductUnavailableReason ? '不可购买' : '购买灵感'}
                </button>
              </div>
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
            <p>选择合适的计划，获得更多灵感和创作资源，把你的想法变成精彩的 AI 作品。</p>
            <div className="subscription-hero-points" aria-label="订阅适用场景">
              <span>AI 作品</span>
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
                <article className={`subscription-plan-card plan-${planCssId(plan.plan_id)} ${showRecommended ? 'is-recommended' : ''} ${active ? 'is-current' : ''}`} key={plan.plan_id}>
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
                <span className="subscription-inline-state">
                  {loadingData ? '正在读取灵感包' : '暂无可用灵感包，请检查后端商品配置'}
                </span>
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

      {selection ? (
        <PaymentDialog
          activeOrder={activeOrder}
          activeSubscription={activeSubscription}
          close={closeDialog}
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
  activeSubscription,
  close,
  creating,
  errorMessage,
  qrDataUrl,
  selection,
  startPayment,
  step,
}: {
  activeOrder: PaymentOrder | null
  activeSubscription: WechatSubscription | null
  close: () => void
  creating: boolean
  errorMessage: string
  qrDataUrl: string
  selection: PaymentSelection
  startPayment: () => void
  step: PaymentStep
}) {
  const [paidAgreementAccepted, setPaidAgreementAccepted] = useState(false)
  const title = activeSubscription?.plan_name || activeOrder?.plan_name || paymentSelectionTitle(selection)
  const amountText = activeSubscription?.amount_text || activeOrder?.amount_text || paymentSelectionAmountText(selection)
  const grantLychee = activeOrder?.grant_lychee_amount ?? paymentSelectionGrantLychee(selection)
  const recurring = selection.kind === 'membership' && isRecurringPlan(selection.plan)

  return (
    <div className="subscription-payment-overlay" role="dialog" aria-modal="true" aria-label="微信支付">
      <section className="subscription-payment-dialog">
        <header>
          <div>
            <span>微信支付</span>
            <h2>{step === 'success' ? recurring ? '订阅设置已更新' : '购买成功' : step === 'failed' ? '支付未完成' : '确认订单'}</h2>
          </div>
          <button type="button" onClick={close} aria-label="关闭支付弹窗"><X size={20} /></button>
        </header>

        {step === 'success' ? (
          <div className="subscription-payment-success">
            <span><Check size={30} /></span>
            <strong>权益已更新</strong>
            <p>
              {selection.kind === 'lychee'
                ? `已到账 ${formatNumber(grantLychee)} 永久灵感，账户余额已刷新。`
                : recurring
                  ? `${subscriptionStatusText(activeSubscription) || '连续包月已开通'}，订阅状态和灵感余额已刷新。`
                  : '订单已支付成功，订阅状态和灵感余额已刷新。'}
            </p>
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
                {recurring ? (
                  <>
                    <li>{selection.plan.intro_eligible && selection.plan.intro_price_text ? `首月 ${selection.plan.intro_price_text}，` : ''}次月起每月 {selection.plan.price_text} 自动续费</li>
                    <li>套餐灵感在每个新计费周期重置，不结转</li>
                    <li>可在订阅管理中关闭自动续费，当前已付周期继续有效</li>
                  </>
                ) : null}
              </ul>
            ) : (
              <ul className="subscription-order-list">
                <li>支付成功后增加 <span className="subscription-serif-number">{formatNumber(selection.lycheeAmount)}</span> 灵感</li>
                <li>充值灵感为永久余额，不会过期</li>
                <li>充值不会改变订阅等级和到期时间</li>
              </ul>
            )}

            {activeSubscription || activeOrder ? (
              <p className="subscription-payment-status">
                {activeSubscription
                  ? `签约状态：${subscriptionStatusText(activeSubscription) || activeSubscription.status}`
                  : `订单状态：${paymentStatusText(activeOrder?.status)}`}
                {(activeSubscription?.message || activeOrder?.message) ? `，${activeSubscription?.message || activeOrder?.message}` : ''}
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
                <p>{recurring ? '请使用微信扫码完成首月支付并开通自动续费，完成后页面会自动刷新。' : '请使用微信扫码支付，支付完成后页面会自动刷新权益状态。'}</p>
              </div>
            ) : null}

            {step === 'redirecting' ? (
              <p className="subscription-payment-status">正在跳转到微信{recurring ? '签约与支付' : '支付'}页面</p>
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
                <a href="/legal/paid-service-agreement" target="_blank" rel="noreferrer">《付费及自动续费协议》</a>
              </div>
              {step === 'confirm' || step === 'failed' ? (
                <button type="button" onClick={startPayment} disabled={!paidAgreementAccepted || creating}>
                  {creating ? '正在创建订单' : step === 'failed' ? '重新支付' : recurring ? '确认开通连续包月' : '微信支付'}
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
