import { relayMoney, relayPaidMoney } from '../../lib/relayMoney'
import { sourceName } from '../../lib/relayProducts'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { UserErrorMeta } from '../../components/UserErrorMeta'
import { cancelSubscriptionOrder, fetchRelayOrder, fetchSubscriptionOrder, relayHttpsUrl, relayUserError, type RelayOrder, type RelayQuote } from '../../lib/communityComputeApi'
import type { UserError } from '../../lib/userError'

const dateTime = new Intl.DateTimeFormat('zh-CN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai',
})
const statuses: Record<string, string> = {
  PENDING: '待支付', PAID: '已支付，等待入账', RECHARGING: '正在入账', COMPLETED: '已到账',
  EXPIRED: '已过期', CANCELLED: '已取消', FAILED: '支付失败', REFUND_REQUESTED: '已申请退款',
  REFUNDING: '退款处理中', REFUND_PENDING: '待退款', PARTIALLY_REFUNDED: '已部分退款',
  REFUNDED: '已退款', REFUND_FAILED: '退款失败',
}
const activeStatuses = new Set(['PENDING', 'PAID', 'RECHARGING', 'REFUND_REQUESTED', 'REFUNDING', 'REFUND_PENDING'])
export const relayOrderStatus = (status: string) => statuses[status] ?? status
export const relayOrderSettled = (status: string) => ['COMPLETED', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(status)
export const relayDate = (value?: string | null) => {
  const date = value ? new Date(value) : null
  return date && Number.isFinite(date.valueOf()) ? dateTime.format(date) : '—'
}
export function RelayInlineError({ error }: { error: UserError }) {
  return <div className="relay-status" role="alert"><p>{error.message}</p><UserErrorMeta errorId={error.errorId} /></div>
}

export function RelayOrderCard({ orderId, initial, quote, subscription = false, onUpdate }: {
  orderId: string
  subscription?: boolean
  initial?: RelayOrder
  quote?: RelayQuote
  onUpdate?: (order: RelayOrder) => void
}) {
  const [order, setOrder] = useState(initial)
  const [error, setError] = useState<UserError | null>(null)
  const [revision, setRevision] = useState(0)
  const [paused, setPaused] = useState(false)
  const [confirmedTerms, setConfirmedTerms] = useState('')
  const [qr, setQr] = useState<{ input: string; src: string }>()
  const [qrError, setQrError] = useState('')
  const knownOrder = useRef(initial)
  const cancelRequest = useRef<AbortController | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const notify = useEffectEvent((value: RelayOrder) => onUpdate?.(value))
  useEffect(() => () => cancelRequest.current?.abort(), [])

  async function cancel() {
    if (!subscription || !order || order.status !== 'PENDING' || cancelRequest.current) return
    const request = new AbortController()
    cancelRequest.current = request
    setCancelling(true)
    try {
      const value = await cancelSubscriptionOrder(orderId, request.signal)
      if (request.signal.aborted) return
      knownOrder.current = value
      setOrder(value)
      onUpdate?.(value)
      setRevision((n) => n + 1)
    } catch (reason) {
      if (!request.signal.aborted) setError(relayUserError(reason, '请刷新确认订单状态。'))
    } finally {
      cancelRequest.current = null
      if (!request.signal.aborted) setCancelling(false)
    }
  }

  useEffect(() => {
    const request = new AbortController()
    const startedAt = Date.now()
    let timer: number | undefined
    let consecutiveFailures = 0
    let expiryChecked = false
    let checking = false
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
      if (current && !activeStatuses.has(current.status)) return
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
      }
    }

    function visibility() {
      window.clearTimeout(timer)
      if (!document.hidden && (!current || activeStatuses.has(current.status))) void check()
    }
    document.addEventListener('visibilitychange', visibility)
    if (initial && revision === 0) nextCheck()
    else void check()
    return () => {
      request.abort()
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [initial, orderId, revision, subscription])

  const terms = order ? [order.pay_amount, order.pay_currency, order.credit_amount, order.bonus_amount, order.balance_unit, order.plan_id, order.validity_days].join(':') : ''
  const changed = Boolean(order && quote && (
    Math.round(order.pay_amount * 100) !== quote.pay_amount_cents
    || order.pay_currency !== quote.pay_currency || order.balance_unit !== quote.balance_unit
    || order.credit_amount !== quote.credit_amount || order.bonus_amount !== quote.bonus_amount
  ))
  const needsConfirmation = order?.status === 'PENDING' && (!quote || changed) && terms !== confirmedTerms
  const expired = Boolean(order?.expires_at && Date.now() >= Date.parse(order.expires_at))
  const mayPay = order?.status === 'PENDING' && !needsConfirmation && !expired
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

  return (
    <div className="relay-card relay-order-card">
      <h2>{subscription ? '算力权益订单' : '钱包充值订单'} {orderId}</h2>
      {error ? <RelayInlineError error={error} /> : null}
      {order ? <>
        <span className="compute-tag" data-tone={relayOrderSettled(order.status) ? 'success' : 'active'}>{subscription && order.status === 'COMPLETED' ? '权益已开通' : relayOrderStatus(order.status)}</span>
        <dl className="relay-metrics">
          {subscription ? <div><dt>购买权益</dt><dd>{sourceName(order.product_type ?? 'subscription')}</dd></div> : null}
          <div><dt>应付金额</dt><dd>{relayPaidMoney(order.pay_amount, order.pay_currency)}</dd></div>
          {subscription ? <div><dt>权益期限</dt><dd>{order.validity_days} 天</dd></div> : <div><dt>到账面额</dt><dd>{relayMoney(order.credit_amount, order.balance_unit)}</dd></div>}
          {(order.bonus_amount ?? 0) > 0 ? <div><dt>赠送面额</dt><dd>{relayMoney(order.bonus_amount, order.balance_unit)}</dd></div> : null}
          <div><dt>有效期至</dt><dd>{relayDate(order.expires_at)}</dd></div>
        </dl>
        {needsConfirmation && !expired ? <div className="relay-status">
          <p>{subscription ? '请核对应付金额和权益期限后继续付款。' : changed ? '支付服务更新了报价，请确认上方的金额与到账额度后继续付款。' : '请确认应付金额与到账额度后继续付款。'}</p>
          <button type="button" className="community-button is-primary" onClick={() => setConfirmedTerms(terms)}>确认付款信息</button>
        </div> : null}
        {mayPay ? <div className="relay-payment">
          {qrInput && qr?.input === qrInput ? <img src={qr.src} alt="订单支付二维码" /> : null}
          {qrError ? <p role="status">{qrError}</p> : null}
          {cashier ? <a href={cashier.href} className="community-button is-primary">打开收银台</a> : null}
          {!qrInput && !cashier ? <p role="status">正在获取支付信息。</p> : null}
        </div> : null}
        {['EXPIRED', 'CANCELLED', 'FAILED'].includes(order.status) || (expired && order.status === 'PENDING')
          ? <p>如果已经付款，请继续查询原订单。</p> : null}
        {paused ? <p>自动查询已停止，可以继续手动查询这笔订单。</p> : null}
      </> : !error ? <p role="status">正在查询订单。</p> : null}
      <button className="community-button" type="button" onClick={() => setRevision((value) => value + 1)}>刷新订单状态</button>
      {subscription && order?.status === 'PENDING' ? <button className="community-button" type="button" disabled={cancelling} onClick={() => void cancel()}>{cancelling ? '正在取消' : '取消待付款订单'}</button> : null}
    </div>
  )
}
