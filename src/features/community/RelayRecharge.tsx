import { relayMoney, relayPaidMoney } from '../../lib/relayMoney'
import { useEffect, useRef, useState } from 'react'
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
  const [amount, setAmount] = useState(intent ? String(intent.amountCents / 100) : '')
  const [channel, setChannel] = useState(intent?.paymentType ?? '')
  const [quote, setQuote] = useState<RelayQuote | null>(intent?.quote ?? null)
  const [quoteChannel, setQuoteChannel] = useState(intent?.paymentType ?? '')
  const [options, setOptions] = useState<RelayRechargeOptions | null>(null)
  const [optionsError, setOptionsError] = useState<UserError | null>(null)
  const [error, setError] = useState<UserError | null>(null)
  const [busy, setBusy] = useState<'quote' | 'order'>()
  const [revision, setRevision] = useState(0)
  const activeRequest = useRef<AbortController | null>(null)
  const rechargeEnabled = overview.recharge_enabled

  useEffect(() => () => activeRequest.current?.abort(), [])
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
  const shortcuts = presets?.filter((preset) => allowed(preset.amountCents / 100)) ?? []
  const amountCents = cents(amount)
  const checkoutEnabled = Boolean(rechargeEnabled && options?.enabled && method)
  const currentIntent = intent?.paymentType === paymentType && intent.amountCents === amountCents ? intent : null
  const currentQuote = quote?.amount_cents === amountCents && quoteChannel === paymentType ? quote : null

  function refreshOptions() {
    setQuote(null)
    setRevision((value) => value + 1)
  }

  async function checkout(mode: 'quote' | 'order') {
    if (!checkoutEnabled || activeRequest.current) return
    setError(null)
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0 || !allowed(amountCents / 100)) {
      setError(relayUserError(new Error('请输入可用范围内的充值金额，最多保留两位小数。'), '充值金额无效。'))
      return
    }
    if (mode === 'order' && !currentQuote) return
    const request = new AbortController()
    activeRequest.current = request
    setBusy(mode)
    let opening = false
    try {
      if (mode === 'quote') {
        const nextQuote = await fetchRelayQuote(amountCents, paymentType, request.signal)
        if (!request.signal.aborted) {
          setQuote(nextQuote)
          setQuoteChannel(paymentType)
        }
        return
      }
      if (!currentQuote) return
      const draft = currentIntent ? { ...currentIntent, quote: currentQuote } : {
        amountCents, paymentType, openAccount: !overview.linked, idempotencyKey: crypto.randomUUID(), quote: currentQuote,
      }
      window.sessionStorage.setItem(storageKey, JSON.stringify(draft))
      setIntent(draft)
      opening = draft.openAccount
      if (draft.orderId) {
        setOrderId(draft.orderId)
        return
      }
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
      const detail = relayUserError(reason, mode === 'quote' ? '无法读取充值报价。' : '暂时无法确认下单结果，请重试原订单。')
      setError(detail)
      if (['RELAY_PAYMENT_METHOD_UNAVAILABLE', 'INVALID_AMOUNT'].includes(detail.code)) refreshOptions()
      if (opening || detail.code === 'RELAY_ACCOUNT_UNLINKED') onOverviewChange()
    } finally {
      if (activeRequest.current === request) activeRequest.current = null
      if (!request.signal.aborted) setBusy(undefined)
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

  if (orderId) return <section className="relay-stack">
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
      <form className="relay-stack" onSubmit={(event) => { event.preventDefault(); void checkout('quote') }}>
        {shortcuts.length ? <div className="relay-actions" role="group" aria-label="充值快捷金额">
          {shortcuts.map(({ amountCents: value, badge }, index) => <button className="community-button" type="button" aria-pressed={amountCents === value}
            key={`${value}:${index}`} disabled={Boolean(busy)} onClick={() => { setAmount(String(value / 100)); setQuote(null) }}>
            {value / 100} 元{badge ? ` · ${badge}` : ''}
          </button>)}
        </div> : null}
        <div className="community-filters">
          <label className="community-field">充值金额（元）<input value={amount} onChange={(event) => { setAmount(event.target.value); setQuote(null) }} inputMode="decimal" required disabled={Boolean(busy)} /></label>
          <label className="community-field">支付方式<select value={paymentType} onChange={(event) => { setChannel(event.target.value); setQuote(null) }} disabled={Boolean(busy)}>
            {methods.map((item) => <option key={item.payment_type} value={item.payment_type}>{item.display_name || (item.payment_type === 'wxpay' ? '微信支付' : item.payment_type === 'alipay' ? '支付宝' : item.payment_type)}</option>)}
          </select></label>
          <button className="community-button" type="submit" disabled={Boolean(busy)}>{busy === 'quote' ? '正在获取报价' : '获取充值报价'}</button>
        </div>
      </form>
      {currentQuote ? <div className="relay-status">
        <dl className="relay-metrics">
          <div><dt>人民币应付</dt><dd>{relayPaidMoney(currentQuote.pay_amount_cents / 100, currentQuote.pay_currency)}</dd></div>
          <div><dt>到账面额</dt><dd>{relayMoney(currentQuote.credit_amount, currentQuote.balance_unit)}</dd></div>
          {currentQuote.bonus_amount > 0 ? <div><dt>赠送面额</dt><dd>{relayMoney(currentQuote.bonus_amount, currentQuote.balance_unit)}</dd></div> : null}
        </dl>
        <button className="community-button is-primary" type="button" disabled={Boolean(busy)} onClick={() => void checkout('order')}>
          {busy === 'order' ? '正在确认订单' : currentIntent ? '继续原订单' : overview.linked ? '确认下单' : '开通并充值'}
        </button>
      </div> : null}
    </> : null}
    {intent?.orderId ? <button className="community-button" type="button" onClick={() => setOrderId(intent.orderId!)}>查询原订单 {intent.orderId}</button> : null}
    {error ? <RelayInlineError error={error} /> : null}
  </section>
}
