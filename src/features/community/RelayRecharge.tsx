import { relayMoney, relayPaidMoney } from '../../lib/relayMoney'
import { useEffect, useRef, useState } from 'react'
import * as RadioGroup from '@radix-ui/react-radio-group'
import { ArrowRight, Check, CreditCard, LoaderCircle, ScanLine } from 'lucide-react'
import {
  createRelayOrder, fetchRelayOptions, fetchRelayQuote, relayUserError,
  type ComputeOverview, type RelayOrder, type RelayPaymentMethod, type RelayQuote, type RelayRechargeOptions,
} from '../../lib/communityComputeApi'
import type { UserError } from '../../lib/userError'
import type { RechargePreset } from '../../lib/communityContentApi'
import { RelayInlineError, RelayOrderCard } from './RelayOrderCard'

type CheckoutIntent = {
  amountCents: number
  paymentType: string
  openAccount: boolean
  idempotencyKey: string
  quote: RelayQuote
  orderId?: string
}

const pendingStatuses = ['PENDING', 'PAID', 'RECHARGING']

function savedCheckout(key: string) {
  try {
    const raw = window.sessionStorage.getItem(key)
    if (!raw) return null
    const entry = JSON.parse(raw) as CheckoutIntent
    if (!Number.isSafeInteger(entry.amountCents) || entry.amountCents <= 0 || typeof entry.paymentType !== 'string'
      || typeof entry.openAccount !== 'boolean' || !/^[\w-]{16,100}$/.test(entry.idempotencyKey)
      || entry.quote?.amount_cents !== entry.amountCents || entry.quote?.pay_currency !== 'CNY'
      || (entry.orderId !== undefined && !/^[1-9]\d{0,19}$/.test(entry.orderId))) return null
    return entry
  } catch {
    return null
  }
}

function cents(value: string) {
  const amount = value.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(amount)) return NaN
  const [whole, decimal = ''] = amount.split('.')
  return Number(whole) * 100 + Number(decimal.padEnd(2, '0'))
}

function amountRange(options: RelayRechargeOptions | null, method: RelayPaymentMethod | undefined) {
  return {
    min: Math.max(options?.global_min || 0, method?.single_min || 0),
    max: Math.min(options?.global_max || Infinity, method?.single_max || Infinity),
  }
}

export function RelayRecharge({ userId, overview, presets, onOverviewChange, onOrderChange }: {
  userId: string
  overview: ComputeOverview
  presets?: RechargePreset[]
  onOverviewChange: () => void
  onOrderChange: (order: RelayOrder) => void
}) {
  const storageKey = `aha:relay-checkout:${userId}`
  const [intent, setIntent] = useState(() => savedCheckout(storageKey))
  const [orderId, setOrderId] = useState(intent?.orderId ?? '')
  const [initialOrder, setInitialOrder] = useState<RelayOrder>()
  const [amount, setAmount] = useState(intent ? String(intent.amountCents / 100) : '20')
  const [channel, setChannel] = useState(intent?.paymentType ?? '')
  const [quote, setQuote] = useState<RelayQuote | null>(null)
  const [quoteChannel, setQuoteChannel] = useState(intent?.paymentType ?? '')
  const [options, setOptions] = useState<RelayRechargeOptions | null>(null)
  const [optionsError, setOptionsError] = useState<UserError | null>(null)
  const [error, setError] = useState<UserError | null>(null)
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const activeRequest = useRef<AbortController | null>(null)
  const receipt = useRef<HTMLElement>(null)
  const rechargeEnabled = overview.recharge_enabled

  useEffect(() => () => activeRequest.current?.abort(), [])
  useEffect(() => {
    if (!orderId || !receipt.current) return
    const panel = receipt.current
    panel.focus({ preventScroll: true })
    if (panel.getBoundingClientRect().top > window.innerHeight / 2) panel.scrollIntoView({ block: 'start' })
  }, [orderId])
  useEffect(() => {
    if (!rechargeEnabled) return
    const request = new AbortController()
    setOptionsError(null)
    setOptions(null)
    fetchRelayOptions(request.signal).then(
      (value) => { if (!request.signal.aborted) setOptions(value) },
      (reason) => { if (!request.signal.aborted) setOptionsError(relayUserError(reason, '暂时无法读取充值选项。')) },
    )
    return () => request.abort()
  }, [rechargeEnabled, revision])

  const methods = Object.values(options?.methods ?? {}).filter((method) => method.currency === 'CNY' && method.payment_type)
  const method = methods.find((item) => item.payment_type === channel) ?? methods[0]
  const paymentType = method?.payment_type ?? ''
  const range = amountRange(options, method)
  const allowed = (value: number) => value >= range.min && value <= range.max
  const shortcuts = [...new Set(presets?.map((preset) => preset.amountCents) ?? [500, 2000, 5000, 10000])]
    .filter((value) => Number.isSafeInteger(value) && value > 0 && allowed(value / 100))
  const amountCents = cents(amount)
  const checkoutEnabled = Boolean(rechargeEnabled && options?.enabled && method)
  const currentIntent = intent?.paymentType === paymentType && intent.amountCents === amountCents ? intent : null
  const currentQuote = quote?.amount_cents === amountCents && quoteChannel === paymentType ? quote : null

  function refreshOptions() {
    setQuote(null)
    setRevision((value) => value + 1)
  }

  async function checkout() {
    if (!checkoutEnabled || activeRequest.current) return
    setError(null)
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0 || !allowed(amountCents / 100)) {
      setError(relayUserError(new Error('请输入可用范围内的充值金额，最多保留两位小数。'), '充值金额无效。'))
      return
    }
    if (currentIntent?.orderId) {
      setOrderId(currentIntent.orderId)
      return
    }
    const request = new AbortController()
    activeRequest.current = request
    setBusy(true)
    let opening = false
    try {
      // After an ambiguous submission, retry the saved intent against the same order.
      const nextQuote = currentIntent?.quote ?? await fetchRelayQuote(amountCents, paymentType, request.signal)
      if (request.signal.aborted) return
      const atFaceValue = nextQuote.pay_amount_cents === amountCents && nextQuote.credit_amount === amountCents / 100 && nextQuote.bonus_amount === 0
      const confirmed = currentQuote && currentQuote.pay_amount_cents === nextQuote.pay_amount_cents &&
        currentQuote.credit_amount === nextQuote.credit_amount && currentQuote.bonus_amount === nextQuote.bonus_amount
      if (!currentIntent && (currentQuote ? !confirmed : !atFaceValue)) {
        setQuote(nextQuote)
        setQuoteChannel(paymentType)
        return
      }
      const draft = currentIntent ?? {
        amountCents, paymentType, openAccount: !overview.linked, idempotencyKey: crypto.randomUUID(), quote: nextQuote,
      }
      window.sessionStorage.setItem(storageKey, JSON.stringify(draft))
      setIntent(draft)
      opening = draft.openAccount
      const order = await createRelayOrder(draft, request.signal)
      if (request.signal.aborted) return
      const saved = { ...draft, orderId: String(order.order_id) }
      window.sessionStorage.setItem(storageKey, JSON.stringify(saved))
      setIntent(saved)
      setInitialOrder(order)
      setOrderId(saved.orderId)
      onOrderChange(order)
      if (opening) onOverviewChange()
    } catch (reason) {
      if (request.signal.aborted) return
      const detail = relayUserError(reason, '暂时无法发起充值，请重试。')
      setError(detail)
      if (['RELAY_PAYMENT_METHOD_UNAVAILABLE', 'INVALID_AMOUNT'].includes(detail.code)) refreshOptions()
      if (opening || detail.code === 'RELAY_ACCOUNT_UNLINKED') onOverviewChange()
    } finally {
      if (activeRequest.current === request) activeRequest.current = null
      if (!request.signal.aborted) setBusy(false)
    }
  }

  function closeOrder() {
    if (initialOrder && !pendingStatuses.includes(initialOrder.status)) {
      window.sessionStorage.removeItem(storageKey)
      setIntent(null)
      setQuote(null)
    }
    setOrderId('')
    setInitialOrder(undefined)
  }

  function changeAmount(value: string) {
    setAmount(value)
    setQuote(null)
    setError(null)
  }

  if (orderId) return <section className="relay-stack relay-topup-receipt" aria-label="充值订单" ref={receipt} tabIndex={-1}>
    <RelayOrderCard key={orderId} orderId={orderId} initial={initialOrder} quote={intent?.quote} onUpdate={(order) => {
      onOrderChange(order)
      if (!pendingStatuses.includes(order.status)) {
        window.sessionStorage.removeItem(storageKey)
        setIntent(null)
        setQuote(null)
      }
    }} />
    <button className="community-button" type="button" onClick={closeOrder}>返回充值</button>
  </section>

  return <section className="relay-card">
    <h2>余额充值</h2>
    {!rechargeEnabled || options?.enabled === false ? <p>算力充值暂未开放。</p> : null}
    {rechargeEnabled && optionsError ? <>
      <RelayInlineError error={optionsError} />
      <button className="community-button" type="button" onClick={refreshOptions}>重新读取充值选项</button>
    </> : null}
    {rechargeEnabled && !options && !optionsError ? <p role="status">正在读取充值选项。</p> : null}
    {options?.enabled && !method ? <p>暂无可用的人民币支付方式。</p> : null}
    {checkoutEnabled ? <>
      {!overview.linked ? <p>可以开通新账号并充值。已有中转账号时，请先选择绑定已有账号。</p> : null}
      <form className="relay-topup-form" onSubmit={(event) => { event.preventDefault(); void checkout() }}>
        <div className="relay-topup-inputs">
          {shortcuts.length > 0 && <RadioGroup.Root className="relay-amounts" aria-label="充值快捷金额" value={String(amountCents)} disabled={busy} onValueChange={(v) => changeAmount(String(Number(v) / 100))}>
            {shortcuts.map((v) => <RadioGroup.Item type="button" key={v} value={String(v)} aria-label={`${v / 100} 元`}>
              <span className="relay-amount-unit">¥</span>{v / 100}<RadioGroup.Indicator className="relay-picked"><Check size={12} /></RadioGroup.Indicator>
            </RadioGroup.Item>)}
          </RadioGroup.Root>}
          <label className="community-field">充值金额（元）<input value={amount} onChange={(e) => changeAmount(e.target.value)} inputMode="decimal" required disabled={busy} /></label>
          <fieldset className="relay-methods"><legend>支付方式</legend><RadioGroup.Root value={paymentType} aria-label="支付方式" disabled={busy} onValueChange={(v) => { setChannel(v); setQuote(null); setError(null) }}>
            {methods.map((item) => <RadioGroup.Item type="button" key={item.payment_type} value={item.payment_type}>
              {item.payment_type === 'wxpay' ? <ScanLine size={17} /> : <CreditCard size={17} />}
              {item.display_name || (item.payment_type === 'wxpay' ? '微信支付' : item.payment_type === 'alipay' ? '支付宝' : item.payment_type)}
              <RadioGroup.Indicator><Check size={14} /></RadioGroup.Indicator>
            </RadioGroup.Item>)}
          </RadioGroup.Root></fieldset>
        </div>
        <div className="relay-topup-total">
          <span>本次到账</span>
          <strong>{relayMoney(currentQuote?.credit_amount ?? (amountCents > 0 ? amountCents / 100 : null))}</strong>
          {currentQuote && <p role="status">本次应付 {relayPaidMoney(currentQuote.pay_amount_cents / 100, 'CNY')}{currentQuote.bonus_amount > 0 && `，其中赠送面额 ${relayMoney(currentQuote.bonus_amount)}`}。请确认后支付。</p>}
          <button className="community-button is-primary" type="submit" disabled={busy || !Number.isSafeInteger(amountCents) || amountCents <= 0 || !allowed(amountCents / 100)}>
            {busy ? <><LoaderCircle className="relay-spinner" size={16} />正在准备支付</> : <>{currentIntent?.orderId ? '继续支付' : currentIntent ? '重试原订单' : !overview.linked ? '开通并充值' : currentQuote ? '确认支付' : '立即充值'}<ArrowRight size={16} /></>}
          </button>
        </div>
      </form>
    </> : null}
    {intent?.orderId && (!currentIntent || !checkoutEnabled) && <button className="community-button" type="button" onClick={() => setOrderId(intent.orderId!)}>查看上次充值订单</button>}
    {error ? <RelayInlineError error={error} /> : null}
  </section>
}
