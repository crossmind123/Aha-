import { relayMoney, relayPaidMoney } from '../../lib/relayMoney'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Check, Copy, RefreshCw } from 'lucide-react'
import { UserErrorMeta } from '../../components/UserErrorMeta'
import { cancelSubscriptionOrder, fetchRelayOrder, fetchSubscriptionOrder, relayHttpsUrl, relayUserError, type RelayOrder, type RelayPlan, type RelayQuote } from '../../lib/communityComputeApi'
import { activeOrderStatuses, orderDeadlinePassed, orderPaymentMethod, orderStatusLabel, orderTitle, orderTone, relayDate } from '../../lib/relayOrderDisplay'
import type { UserError } from '../../lib/userError'
import './RelayOrders.css'
export { relayDate, relayOrderSettled } from '../../lib/relayOrderDisplay'

export function RelayInlineError({ error }: { error: UserError }) {
  return <div className="relay-status" role="alert"><p>{error.message}</p><UserErrorMeta errorId={error.errorId} /></div>
}

export function RelayOrderCard({ orderId, initial, quote, planQuote, title, subscription = false, onUpdate, showDestination = false }: {
  orderId: string
  subscription?: boolean
  initial?: RelayOrder
  quote?: RelayQuote
  planQuote?: RelayPlan
  title?: string
  showDestination?: boolean
  onUpdate?: (order: RelayOrder) => void
}) {
  const [order, setOrder] = useState(initial)
  const [error, setError] = useState<UserError | null>(null)
  const [revision, setRevision] = useState(0)
  const [paused, setPaused] = useState(false)
  const [confirmedTerms, setConfirmedTerms] = useState('')
  const [qr, setQr] = useState<{ input: string; src: string }>()
  const [qrError, setQrError] = useState('')
  const [cancelConfirm, setCancelConfirm] = useState(false)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const keepButton = useRef<HTMLButtonElement>(null)
  const restoreCancelFocus = useRef(false)
  useEffect(() => {
    if (cancelConfirm) keepButton.current?.focus()
    else if (restoreCancelFocus.current) {
      restoreCancelFocus.current = false
      cancelButton.current?.focus()
    }
  }, [cancelConfirm])
  const [cancelError, setCancelError] = useState<UserError | null>(null)
  const [manualRefresh, setManualRefresh] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const knownOrder = useRef(initial)
  const poll = useRef<AbortController | null>(null)
  const cancelRequest = useRef<AbortController | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const notify = useEffectEvent((value: RelayOrder) => onUpdate?.(value))
  useEffect(() => () => cancelRequest.current?.abort(), [])

  async function cancel() {
    if (!subscription || !order || order.status !== 'PENDING' || cancelRequest.current) return
    const request = new AbortController()
    poll.current?.abort()
    cancelRequest.current = request
    setCancelling(true)
    setCancelError(null)
    try {
      const value = await cancelSubscriptionOrder(orderId, request.signal)
      if (request.signal.aborted) return
      knownOrder.current = value
      setOrder(value)
      onUpdate?.(value)
    } catch (reason) {
      if (!request.signal.aborted) setCancelError(relayUserError(reason, '请刷新确认订单状态。'))
    } finally {
      cancelRequest.current = null
      if (!request.signal.aborted) {
        setCancelling(false)
        setCancelConfirm(false)
        setRevision((n) => n + 1)
      }
    }
  }

  useEffect(() => {
    const request = new AbortController()
    poll.current = request
    const startedAt = Date.now()
    let timer: number | undefined
    let consecutiveFailures = 0
    let expiryChecked = false
    let checking = false
    let explicitCheck = revision > 0
    let current = knownOrder.current
    setError(null)
    setPaused(false)

    function schedule(delay: number) {
      if (request.signal.aborted) return
      if (Date.now() - startedAt + delay > 20 * 60_000) {
        setPaused(true)
        return
      }
      timer = window.setTimeout(() => void check(), delay)
    }

    function nextCheck() {
      if (current && !activeOrderStatuses.has(current.status)) return
      const expiresAt = current?.status === 'PENDING' && current.expires_at ? Date.parse(current.expires_at) : NaN
      if (Number.isFinite(expiresAt)) {
        if (Date.now() >= expiresAt && expiryChecked) {
          setPaused(true)
          return
        }
        schedule(Math.min(4000, Math.max(0, expiresAt - Date.now())))
      } else {
        schedule(4000)
      }
    }

    async function check() {
      if (document.hidden || checking || cancelRequest.current) return
      checking = true
      explicitCheck = false
      if (current?.status === 'PENDING' && current.expires_at && Date.now() >= Date.parse(current.expires_at)) expiryChecked = true
      try {
        const latest = await (subscription ? fetchSubscriptionOrder : fetchRelayOrder)(orderId, request.signal)
        if (request.signal.aborted) return
        consecutiveFailures = 0
        setOrder(latest)
        setError(null)
        if (latest.status !== current?.status) notify(latest)
        current = latest
        knownOrder.current = latest
        nextCheck()
      } catch (reason) {
        if (request.signal.aborted) return
        const detail = relayUserError(reason, '无法查询这笔订单。')
        setError(detail)
        const retryable = detail.status === null || detail.status === 429 || (detail.status ?? 0) >= 500
        if (retryable && ++consecutiveFailures <= 5) schedule(Math.min(30_000, 4000 * 2 ** consecutiveFailures))
      } finally {
        checking = false
        if (!request.signal.aborted) setManualRefresh(false)
      }
    }

    function visibility() {
      window.clearTimeout(timer)
      if (!document.hidden && (!current || explicitCheck || activeOrderStatuses.has(current.status))) void check()
    }
    document.addEventListener('visibilitychange', visibility)
    if (initial && !explicitCheck) nextCheck()
    else void check()
    return () => {
      request.abort()
      if (poll.current === request) poll.current = null
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [initial, orderId, revision, subscription])

  const terms = order ? [order.pay_amount, order.pay_currency, order.credit_amount, order.bonus_amount, order.balance_unit, order.plan_id, order.group_id, order.validity_days].join(':') : ''
  const rechargeChanged = Boolean(order && quote && (
    Math.round(order.pay_amount * 100) !== quote.pay_amount_cents
    || order.pay_currency !== quote.pay_currency || order.balance_unit !== quote.balance_unit
    || order.credit_amount !== quote.credit_amount || order.bonus_amount !== quote.bonus_amount
  ))
  const planChanged = Boolean(order && planQuote && (
    Math.round(order.pay_amount * 100) !== planQuote.pay_amount_cents || order.pay_currency !== planQuote.pay_currency
    || order.plan_id !== planQuote.plan_id || order.group_id !== planQuote.group_id || order.validity_days !== planQuote.validity_days
  ))
  const needsConfirmation = (rechargeChanged || planChanged) && terms !== confirmedTerms
  const expired = Boolean(order && orderDeadlinePassed(order))
  const [, renderDeadline] = useState(0)
  useEffect(() => {
    if (order?.status !== 'PENDING' || !order.expires_at || expired) return
    const remaining = Date.parse(order.expires_at) - Date.now()
    if (!Number.isFinite(remaining)) return
    const timer = window.setTimeout(() => renderDeadline((n) => n + 1), Math.max(1, Math.min(remaining + 1, 2_147_483_647)))
    return () => window.clearTimeout(timer)
  }, [order?.status, order?.expires_at, expired])
  const mayPay = order?.status === 'PENDING' && order.payment_type !== 'wallet' && !needsConfirmation && !expired && !error && !cancelConfirm && !cancelling
  const qrInput = mayPay ? order?.qr_code : undefined
  const cashier = mayPay ? relayHttpsUrl(order?.pay_url) : undefined

  useEffect(() => {
    if (!qrInput) return
    let active = true
    setQrError('')
    async function generate(code: string) {
      try {
        const { default: QRCode } = await import('qrcode')
        const src = await QRCode.toDataURL(code, { width: 240, margin: 2 })
        if (active) setQr({ input: code, src })
      } catch {
        if (active) setQrError('暂时无法生成二维码，请刷新订单后重试。')
      }
    }
    void generate(qrInput)
    return () => { active = false }
  }, [qrInput, revision])

  const destination = !subscription ? ['recharge', '查看钱包']
    : order?.product_type === 'token_plan' ? ['token_plan', '查看我的 Token Plan']
    : order?.product_type === 'traffic_pack' ? ['traffic_pack', '查看我的流量包'] : ['dashboard', '查看我的算力']
  async function copyOrderId() {
    try { await navigator.clipboard.writeText(orderId); setCopyStatus('已复制') }
    catch { setCopyStatus('可选中订单号复制') }
  }
  function refresh() {
    setCancelError(null)
    setManualRefresh(true)
    setRevision((n) => n + 1)
  }

  return <article className="relay-receipt" aria-label="订单信息">
    {error && <RelayInlineError error={error} />}
    {cancelError && <RelayInlineError error={cancelError} />}
    {!order && !error && <p role="status">正在查询订单…</p>}
    {order && <>
      <header className="relay-receipt-header">
        <h2>{title || orderTitle(order)}</h2>
        <strong>{relayPaidMoney(order.pay_amount, order.pay_currency)}</strong>
        <span role="status" className="relay-order-status" data-tone={orderTone(order)}>{orderStatusLabel(order)}</span>
      </header>
      {order.status === 'PENDING' && !expired && needsConfirmation && !cancelConfirm && <div className="relay-order-notice">
        <p>订单金额或权益与刚才的报价有变，请核对后继续付款。</p>
        <button type="button" className="community-button is-primary" onClick={() => setConfirmedTerms(terms)}>确认付款信息</button>
      </div>}
      {mayPay && <div className="relay-receipt-payment">
        {qrInput && qr?.input === qrInput && <figure><img src={qr.src} alt="订单支付二维码" width="176" height="176" />
          <figcaption>{order.payment_type === 'wxpay' ? '使用微信扫码支付' : order.payment_type === 'alipay' ? '使用支付宝扫码支付' : '扫码支付'}</figcaption></figure>}
        {qrInput && qr?.input !== qrInput && !qrError && <p role="status">正在生成二维码…</p>}
        {qrError && <p role="status">{qrError}</p>}
        {cashier && <a href={cashier.href} className="community-button is-primary">打开收银台</a>}
        {!qrInput && !cashier && <p role="status">这笔订单暂未提供支付入口。可以刷新状态，或返回原下单页面继续。</p>}
      </div>}
      <dl className="relay-receipt-facts">
        <div><dt>订单号</dt><dd><span>#{orderId}</span><button type="button" className="relay-order-icon" aria-label="复制订单号" title="复制订单号" onClick={() => void copyOrderId()}>{copyStatus === '已复制' ? <Check size={14} /> : <Copy size={14} />}</button></dd></div>
        {order.payment_type && <div><dt>支付方式</dt><dd>{orderPaymentMethod(order.payment_type)}</dd></div>}
        {subscription && order.validity_days != null && <div><dt>权益时长</dt><dd>{order.validity_days} 天</dd></div>}
        {!subscription && order.credit_amount != null && <div><dt>{order.status === 'COMPLETED' ? '到账面额' : '充值面额'}</dt><dd>{relayMoney(order.credit_amount, order.balance_unit)}</dd></div>}
        {(order.bonus_amount ?? 0) > 0 && <div><dt>赠送面额</dt><dd>{relayMoney(order.bonus_amount, order.balance_unit)}</dd></div>}
        {order.created_at && <div><dt>下单时间</dt><dd>{relayDate(order.created_at)}</dd></div>}
        {order.paid_at && <div><dt>付款时间</dt><dd>{relayDate(order.paid_at)}</dd></div>}
        {order.completed_at && <div><dt>{subscription ? '开通时间' : '到账时间'}</dt><dd>{relayDate(order.completed_at)}</dd></div>}
        {order.status === 'PENDING' && order.expires_at && <div><dt>付款截止</dt><dd>{relayDate(order.expires_at)}</dd></div>}
      </dl>
      {copyStatus && <small role="status">{copyStatus}</small>}
      {order.status === 'PENDING' && expired && <p className="relay-order-hint">如已付款，请刷新这笔订单查看到账结果。</p>}
      {paused && !expired && <p className="relay-order-hint">自动查询已暂停，可以手动刷新状态。</p>}
      {showDestination && order.status === 'COMPLETED' && <a href={`/compute#relay-${destination[0]}`} className="community-button is-primary relay-receipt-destination">{destination[1]}</a>}
    </>}
    {cancelConfirm && order?.status === 'PENDING' && !expired
      ? <div className="relay-cancel-confirm" role="group" aria-label="确认取消订单"><p>确定取消这笔待付款订单？</p>
        <button ref={keepButton} type="button" className="community-button" disabled={cancelling} onClick={() => { restoreCancelFocus.current = true; setCancelConfirm(false) }}>保留订单</button>
        <button type="button" className="community-button relay-cancel-final" disabled={cancelling} onClick={() => void cancel()}>{cancelling ? '正在取消…' : '确认取消'}</button>
      </div>
      : <footer className="relay-receipt-actions">
        {(error || cancelError || !order || activeOrderStatuses.has(order.status) || ['EXPIRED', 'CANCELLED', 'FAILED'].includes(order.status)) &&
          <button className="community-button" type="button" onClick={refresh} disabled={manualRefresh || cancelling}><RefreshCw size={14} aria-hidden="true" />{manualRefresh ? '正在刷新…' : '刷新订单状态'}</button>}
        {subscription && order?.status === 'PENDING' && !expired &&
          <button ref={cancelButton} type="button" className="relay-order-text" onClick={() => setCancelConfirm(true)}>取消订单</button>}
      </footer>}
  </article>
}
