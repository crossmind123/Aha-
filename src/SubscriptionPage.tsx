import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Copy, Gift, X } from 'lucide-react'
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
  createLycheePaymentOrder,
  createMembershipPaymentOrder,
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
} from './lib/paymentApi'
import { SendSpinner } from './SendSpinner'
import { AhaToast, type AhaToastKind } from './AhaToast'
import { isMobileClassDevice } from './lib/device'
import { getApiErrorCode, getApiErrorStatus, toUserError, type UserError } from './lib/userError'

import { MembershipPlans } from './features/subscription/MembershipPlans'
import { InspirationTopUp } from './features/subscription/InspirationTopUp'
import { InspirationIcon, SubscriptionIcon } from './features/subscription/SubscriptionIcon'
import { clampCustomLycheeAmount, customLycheeMin, reconcileLycheeSelection, visibleTopUpProducts } from './features/subscription/subscriptionProducts'
import './features/subscription/subscription-page.css'

type PaymentStep = 'confirm' | 'qr' | 'redirecting' | 'success' | 'failed'

type PaymentSelection =
  | { kind: 'membership'; plan: PaymentPlan }
  | {
      kind: 'lychee'
      lycheeAmount: number
      amountText: string
      productName?: string
      productId?: string
    }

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

function isMobileDevice() {
  return isMobileClassDevice()
}

function normalizeStatus(status: PaymentOrderStatus | null | undefined) {
  return String(status ?? '').trim().toUpperCase()
}

function isTerminalPaymentStatus(status: PaymentOrderStatus | null | undefined) {
  return ['PAID', 'CLOSED', 'FAILED', 'ABNORMAL'].includes(normalizeStatus(status))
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

function paymentSelectionTitle(selection: PaymentSelection) {
  if (selection.kind === 'membership') return selection.plan.name
  if (selection.productName) return selection.productName
  return `购买 ${formatNumber(selection.lycheeAmount)} 灵感`
}

function paymentSelectionAmountText(selection: PaymentSelection) {
  if (selection.kind === 'membership') {
    return formatCents(selection.plan.price_cents)
  }
  return selection.amountText
}

function paymentSelectionGrantLychee(selection: PaymentSelection) {
  if (selection.kind === 'membership') {
    return selection.plan.base_lychee
  }
  return selection.lycheeAmount
}

function paymentErrorMessage(error: unknown) {
  const code = getApiErrorCode(error)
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
    PAYMENT_NEWCOMER_PACKAGE_ALREADY_PURCHASED: '你已经购买过新人体验包',
    PAYMENT_NEWCOMER_PACKAGE_ORDER_PENDING: '你已有一笔待支付的新人体验包订单',
    WECHAT_PAY_PREPAY_FAILED: '微信支付下单失败，请稍后重试',
    INTERNAL_ERROR: '服务器暂时无法创建微信支付订单，请稍后再试',
    UNAUTHORIZED: '登录状态已失效，请重新登录',
  }
  for (const [knownCode, text] of Object.entries(known)) {
    if (code === knownCode || message.includes(knownCode)) return text
  }
  return toUserError(error, '请求失败，请稍后重试').message
}

function shouldRefreshProductsAfterPaymentError(error: unknown) {
  const code = getApiErrorCode(error)
  const message = error instanceof Error ? error.message : String(error)
  return code === 'PAYMENT_NEWCOMER_PACKAGE_ALREADY_PURCHASED'
    || code === 'PAYMENT_NEWCOMER_PACKAGE_ORDER_PENDING'
    || message.includes('PAYMENT_NEWCOMER_PACKAGE_ALREADY_PURCHASED')
    || message.includes('PAYMENT_NEWCOMER_PACKAGE_ORDER_PENDING')
}

function paymentUserError(error: unknown) {
  return {
    ...toUserError(error, '请求失败，请稍后重试'),
    message: paymentErrorMessage(error),
  }
}

function redirectToLogin() {
  try {
    sessionStorage.setItem('aha:auth-return-to', `${window.location.pathname}${window.location.search}`)
  } catch {
    // ignore
  }
  window.location.href = '/login'
}

export function SubscriptionPage() {
  const [activeTab, setActiveTab] = useState<'plans' | 'topup'>('plans')
  const [user, setUser] = useState<UserMe | null>(null)
  const [plansData, setPlansData] = useState<PaymentPlansResponse | null>(null)
  const [lycheeProducts, setLycheeProducts] = useState<LycheeProductsResponse | null>(null)
  const [referral, setReferral] = useState<ReferralInfo | null>(null)
  const [referralLoading, setReferralLoading] = useState(true)
  const [referralCopying, setReferralCopying] = useState(false)
  const [referralCopied, setReferralCopied] = useState(false)
  const [loadingData, setLoadingData] = useState(true)
  const [loadError, setLoadError] = useState<string | UserError>('')
  const [customLychee, setCustomLychee] = useState(0)
  const [customInput, setCustomInput] = useState('')
  const [selection, setSelection] = useState<PaymentSelection | null>(null)
  const [paymentStep, setPaymentStep] = useState<PaymentStep>('confirm')
  const [activeOrder, setActiveOrder] = useState<PaymentOrder | null>(null)
  const [creatingOrder, setCreatingOrder] = useState(false)
  const [paymentError, setPaymentError] = useState<string | UserError>('')
  const [toast, setToast] = useState<{ error: string | UserError; kind: AhaToastKind } | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState('')
  const referralCopiedTimerRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (referralCopiedTimerRef.current !== null) window.clearTimeout(referralCopiedTimerRef.current)
  }, [])

  function showToast(error: string | UserError, kind: AhaToastKind = 'status') {
    setToast({ error, kind })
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
      setLycheeProducts(null)
      setReferral(null)
      setLoadError('请先登录后再购买会员或灵感')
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
      setUser(nextUser)
      setPlansData(nextPlans)
      setLycheeProducts(nextProducts)
      setReferral(nextReferral)
      setCustomLychee((current) => reconcileLycheeSelection(current, nextProducts))
    } catch (error) {
      if (getApiErrorStatus(error) === 401 || getApiErrorCode(error) === 'UNAUTHORIZED') {
        setUser(null)
        setPlansData(null)
        setLycheeProducts(null)
        setReferral(null)
      }
      setLoadError(paymentUserError(error))
    } finally {
      if (!options.silent) setLoadingData(false)
      if (!options.silent) setReferralLoading(false)
    }
  }, [])

  const plans = plansData?.plans ?? []
  const fixedProducts = visibleTopUpProducts(lycheeProducts)
  const currentPlanId = plansData?.membership?.plan_id ?? ''
  const currentPlan = useMemo(() => (
    plans.find((plan) => plan.plan_id === currentPlanId) ?? plans.find((plan) => plan.current) ?? null
  ), [currentPlanId, plans])
  const currentPlanName = plansData?.membership?.name || currentPlan?.name || '免费版'
  const lycheeBalance = plansData?.lychee_count ?? user?.lychee_count ?? 0
  const todaySignin = plansData?.membership?.daily_reward_amount ?? currentPlan?.daily_reward ?? 0
  const expiresAt = plansData?.membership?.expires_at
  const expiresText = expiresAt ? new Date(expiresAt).toLocaleDateString('zh-CN') : '长期有效'
  const payConfigured = plansData?.wechat_pay_configured ?? false
  const customAmountRaw = customInput ? Number(customInput) : customLychee
  const customAmountCents = Math.ceil(customAmountRaw * (lycheeProducts?.cent_per_lychee ?? 1))
  const customAmountText = formatCents(customAmountCents)
  const matchingFixedProduct = fixedProducts.find((product) => product.lychee_amount === Math.floor(customAmountRaw))
  const selectedLycheeAmountText = displayCreditText(matchingFixedProduct?.amount_text ?? customAmountText)
  const selectedProductUnavailableReason = matchingFixedProduct && !matchingFixedProduct.purchasable
    ? matchingFixedProduct.unavailable_reason || '该商品暂不可购买'
    : ''
  const customMin = customLycheeMin(lycheeProducts)
  const customMax = lycheeProducts?.custom_max_lychee ?? null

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
      showToast(paymentUserError(error), 'error')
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

  async function copyReferralLink() {
    if (referralCopying) return false
    setReferralCopying(true)
    const nextReferral = await ensureReferralInfo()
    if (!nextReferral?.inviteUrl) {
      setReferralCopying(false)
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
      setReferralCopying(false)
    }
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

  function openLycheeOrder(
    lycheeAmount: number,
    amountText: string,
    options: { custom?: boolean; product?: LycheeProduct } = {},
  ) {
    if (!Number.isFinite(lycheeAmount) || lycheeAmount <= 0) {
      showToast('请选择充值档位或输入数量')
      return
    }
    if (!getToken()) {
      redirectToLogin()
      return
    }
    if (!payConfigured) return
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
    setQrDataUrl('')
    setPaymentStep('confirm')
    setSelection({
      kind: 'lychee',
      lycheeAmount: nextAmount,
      amountText,
      productName: options.product?.name,
      productId: options.product?.product_id,
    })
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
        : await createLycheePaymentOrder(
            selection.productId
              ? { productId: selection.productId }
              : { lycheeAmount: selection.lycheeAmount },
            payChannel,
          )
      setActiveOrder(created)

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
      setPaymentError(paymentUserError(error))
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
    setPaymentError('')
    setQrDataUrl('')
  }

  useEffect(() => {
    loadAccountAndPaymentData()
  }, [loadAccountAndPaymentData])

  useEffect(() => {
    if (paymentStep !== 'qr' || !activeOrder?.code_url) {
      setQrDataUrl('')
      return undefined
    }
    let alive = true
    async function createQrDataUrl() {
      try {
        const QRCode = (await import('qrcode')).default
        const url = await QRCode.toDataURL(activeOrder?.code_url ?? '', {
          width: 360,
          margin: 0,
          color: {
            dark: '#252823',
            light: '#ffffff',
          },
        })
        if (alive) setQrDataUrl(url)
      } catch (error) {
        if (alive) setPaymentError(paymentUserError(error))
      }
    }
    void createQrDataUrl()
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
          setPaymentStep('failed')
          setPaymentError(latest.message || paymentStatusText(latest.status))
          return
        }
        if (Date.now() >= deadline) {
          setPaymentError('支付确认超时，请稍后刷新页面查看订单结果')
          return
        }
      } catch (error) {
        if (alive) setPaymentError(paymentUserError(error))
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
    <main className="subscription-page subscription-redesign">
      {toast ? <AhaToast kind={toast.kind} error={toast.error} /> : null}
      <a className="subscription-brand" href="/" aria-label="回到主页">
        <img className="brand-logo" src="/aha-logo-horizontal.svg" alt="Aha！灵光一现" />
      </a>
      <button className="account-back subscription-route-back" type="button" onClick={goBack} aria-label="返回">
        <SubscriptionIcon icon={ChevronLeft} size={22} />
        <strong>返回</strong>
      </button>

      <section className="membership-shell" aria-label="会员与灵感">
        {loadError ? (
          <AhaToast kind="error" error={loadError} actions={
            <button type="button" onClick={() => getToken() ? void loadAccountAndPaymentData() : redirectToLogin()}>
              {getToken() ? '重新加载' : '去登录'}
            </button>
          } />
        ) : null}
        {plansData && !payConfigured ? <AhaToast kind="error" variant="inline">支付暂不可用</AhaToast> : null}
        {loadingData ? <SendSpinner className="subscription-loading" label="正在读取账户" showLabel /> : null}

        <section className="membership-account" aria-label="当前账户" aria-busy={loadingData}>
          <div className="membership-balance">
            <span className="membership-balance-icon"><InspirationIcon size={27} /></span>
            <div><span>我的余额</span><strong className="aha-inspiration-number">{plansData && !loadError ? formatNumber(lycheeBalance) : '—'}</strong></div>
          </div>
          <div className="membership-current"><span>当前会员</span><strong>{plansData && !loadError ? currentPlanName : '—'}</strong></div>
          <span className="membership-expiry">{plansData && !loadError ? (expiresAt ? `有效期至 ${expiresText}` : expiresText) : '账户信息待更新'}</span>
          <div className="membership-reward"><span>每日登录</span><strong className="aha-inspiration-number">{plansData && !loadError ? `+${formatNumber(todaySignin)}` : '—'}</strong><InspirationIcon /></div>
        </section>

        <div className="membership-catalog-heading">
          <div className="membership-tabs" role="tablist" aria-label="购买类型">
            {(['plans', 'topup'] as const).map((tab, index) => (
              <button key={tab} type="button" role="tab" id={`membership-tab-${tab}`}
                aria-controls={`membership-panel-${tab}`} aria-selected={activeTab === tab} tabIndex={activeTab === tab ? 0 : -1}
                onClick={() => setActiveTab(tab)} onKeyDown={(event) => {
                  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
                  event.preventDefault()
                  const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - index
                  setActiveTab(nextIndex === 0 ? 'plans' : 'topup')
                  event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]?.focus()
                }}>
                {tab === 'plans' ? '会员套餐' : '灵感充值'}
              </button>
            ))}
          </div>
          <p>{activeTab === 'plans' ? '付费会员一次性购买 · 有效期30天' : '充值灵感 · 永久有效'}</p>
        </div>

        <section id="membership-panel-plans" role="tabpanel" aria-labelledby="membership-tab-plans" hidden={activeTab !== 'plans'} tabIndex={0}>
          <MembershipPlans plans={plans} currentPlanId={currentPlanId} loading={loadingData}
            payConfigured={payConfigured && !loadError && !loadingData} onSelect={openPlanOrder} />
        </section>
        <section id="membership-panel-topup" role="tabpanel" aria-labelledby="membership-tab-topup" hidden={activeTab !== 'topup'} tabIndex={0}>
          <InspirationTopUp products={lycheeProducts} loading={loadingData} payConfigured={payConfigured && !loadError && !loadingData}
            customInput={customInput} selectedAmount={customLychee} amountText={selectedLycheeAmountText} unavailableReason={selectedProductUnavailableReason}
            onSelectProduct={(product) => { setCustomLychee(product.lychee_amount); setCustomInput('') }}
            onCustomInput={(value) => { setCustomInput(value); setCustomLychee(value ? Number(value) : 0) }}
            onPurchase={() => openLycheeOrder(customAmountRaw, selectedLycheeAmountText, { custom: Boolean(customInput), product: matchingFixedProduct })} />
        </section>

        <section className="membership-referral" aria-label="好友邀请">
          <span className="membership-referral-icon"><SubscriptionIcon icon={Gift} size={27} strokeWidth={1.6} motion="swing" /></span>
          <div className="membership-referral-copy">
            <h2>{referral ? <>邀请好友，双方各得 <span className="aha-inspiration-number">{formatNumber(referral.rewardLycheePerUser)}</span> <InspirationIcon /></> : '邀请好友，一起收获灵感'}</h2>
            <p>好友完成注册后，奖励自动到账。</p>
            <details className="membership-referral-details">
              <summary>邀请记录</summary>
              <p>{referral ? <>成功邀请 {formatNumber(referral.successfulInviteCount)} 人 · 累计奖励 <span className="aha-inspiration-number">{formatNumber(referral.totalEarnedLychee)}</span> <InspirationIcon size={14} /></> : '暂未获取邀请记录'}</p>
            </details>
          </div>
          <div className="membership-referral-actions">
            <button type="button" onClick={() => void copyReferralLink()} disabled={referralLoading || referralCopying}>
              <SubscriptionIcon icon={referralCopied ? Check : Copy} size={16} motion={referralCopied ? 'check' : 'nudge'} />
              {referralCopying ? '复制中' : referralCopied ? '已复制' : '复制链接'}
            </button>
          </div>
        </section>
      </section>


      {selection ? (
        <PaymentDialog
          activeOrder={activeOrder}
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
  close,
  creating,
  errorMessage,
  qrDataUrl,
  selection,
  startPayment,
  step,
}: {
  activeOrder: PaymentOrder | null
  close: () => void
  creating: boolean
  errorMessage: string | UserError
  qrDataUrl: string
  selection: PaymentSelection
  startPayment: () => void
  step: PaymentStep
}) {
  const [paidAgreementAccepted, setPaidAgreementAccepted] = useState(false)
  const title = activeOrder?.plan_name || paymentSelectionTitle(selection)
  const amountText = activeOrder?.amount_text || paymentSelectionAmountText(selection)
  const grantLychee = activeOrder?.grant_lychee_amount ?? paymentSelectionGrantLychee(selection)
  const normalizedPaymentError = errorMessage ? toUserError(errorMessage) : null

  return (
    <div className="subscription-payment-overlay" role="dialog" aria-modal="true" aria-label="微信支付">
      <section className="subscription-payment-dialog">
        <header>
          <div>
            <span>微信支付</span>
            <h2>{step === 'success' ? '购买成功' : step === 'failed' ? '支付未完成' : '确认订单'}</h2>
          </div>
          <button type="button" onClick={close} aria-label="关闭支付弹窗"><SubscriptionIcon icon={X} size={20} /></button>
        </header>

        {step === 'success' ? (
          <div className="subscription-payment-success">
            <span><SubscriptionIcon icon={Check} size={30} motion="check" /></span>
            <strong>权益已更新</strong>
            <p>
              {selection.kind === 'lychee'
                ? <>已到账 <span className="aha-inspiration-number">{formatNumber(grantLychee)}</span> <InspirationIcon />，永久有效，账户余额已刷新。</>
                : '订单已支付成功，会员状态和灵感余额已刷新。'}
            </p>
            <button type="button" onClick={close}>完成</button>
          </div>
        ) : (
          <>
            <div className="subscription-order-card">
              <div>
                <span>订单内容</span>
                <strong>{selection.kind === 'lychee' && !selection.productName && !activeOrder?.plan_name ? <>购买 <span className="aha-inspiration-number">{formatNumber(selection.lycheeAmount)}</span> <InspirationIcon /></> : title}</strong>
              </div>
              <em>{amountText}</em>
            </div>

            {selection.kind === 'membership' ? (
              <ul className="subscription-order-list">
                <li>本次将发放 <span className="subscription-serif-number aha-inspiration-number">{formatNumber(grantLychee)}</span> <InspirationIcon /></li>
                <li>会员有效期内每日登录领取 <span className="subscription-serif-number aha-inspiration-number">{formatNumber(selection.plan.daily_reward)}</span> <InspirationIcon />，当日有效</li>
              </ul>
            ) : (
              <ul className="subscription-order-list">
                <li>支付成功后增加 <span className="subscription-serif-number aha-inspiration-number">{formatNumber(selection.lycheeAmount)}</span> <InspirationIcon /></li>
                <li>充值灵感为永久余额，不会过期</li>
                <li>充值不会改变会员等级和到期时间</li>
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

            {normalizedPaymentError ? (
              <AhaToast kind="error" error={normalizedPaymentError} />
            ) : null}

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
                  <SubscriptionIcon icon={ChevronRight} size={18} />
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
