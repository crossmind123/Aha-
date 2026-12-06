import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ChevronRight, Layers3, Package, ReceiptText, RefreshCw, WalletCards, X } from 'lucide-react'
import {
  fetchRelayCatalog, fetchRelayOrders, fetchSubscriptionOrders, relayUserError,
  type RelayOrder, type RelayPlan,
} from '../../lib/communityComputeApi'
import { relayPaidMoney } from '../../lib/relayMoney'
import { orderDeadlinePassed, orderPaymentMethod, orderStatusLabel, orderTitle, orderTone, relayDate } from '../../lib/relayOrderDisplay'
import type { UserError } from '../../lib/userError'
import { RelayInlineError, RelayOrderCard } from './RelayOrderCard'
import './RelayOrders.css'

type Source = 'balance' | 'subscription'
export type OrderFilter = 'all' | Source
const filters = [['all', '全部'], ['balance', '钱包充值'], ['subscription', '套餐购买']] as const
const sources: Source[] = ['balance', 'subscription']
const pageSize = 20
type Feed = { page: number; pages: number; items: RelayOrder[] }
const orderKey = (o: RelayOrder) => `${o.order_type}:${o.order_id}`
const createdAt = (o: RelayOrder) => Date.parse(o.created_at) || 0

export function RelayOrdersModule({ filter, onFilter, onOrderChange }: {
  filter: OrderFilter; onFilter: (filter: OrderFilter) => void; onOrderChange: (order: RelayOrder) => void
}) {
  const [generation, setGeneration] = useState(0)
  const [loading, setLoading] = useState(true)
  return <section className="relay-order-history" aria-label="订单记录">
    <header className="relay-history-header"><h2>我的订单</h2>
      <button type="button" className="relay-order-icon" onClick={() => setGeneration((n) => n + 1)} disabled={loading} aria-label="刷新订单列表" title="刷新订单列表"><RefreshCw size={17} aria-hidden="true" /></button>
    </header>
    <div className="relay-source-picker" role="group" aria-label="订单类型">
      {filters.map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => { if (filter !== id) onFilter(id) }}>{label}</button>)}
    </div>
    <OrderFeed key={`${filter}:${generation}`} filter={filter} onBusy={setLoading} onOrderChange={onOrderChange} />
  </section>
}

function OrderFeed({ filter, onBusy, onOrderChange }: {
  filter: OrderFilter; onBusy: (busy: boolean) => void; onOrderChange: (order: RelayOrder) => void
}) {
  const feeds = useRef(new Map<Source, Feed>())
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  const [rows, setRows] = useState<RelayOrder[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [busy, setBusy] = useState(true)
  const [errors, setErrors] = useState<{ source: Source; error: UserError }[]>([])
  const [plans, setPlans] = useState<RelayPlan[]>([])
  const [selected, setSelected] = useState<RelayOrder | null>(null)
  const opener = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (filter === 'balance') return
    const request = new AbortController()
    fetchRelayCatalog(request.signal).then((catalog) => {
      if (!request.signal.aborted) setPlans(catalog.plans)
    }).catch(() => { /* Historical orders can always be identified by type and number. */ })
    return () => request.abort()
  }, [filter])

  useEffect(() => {
    const request = new AbortController()
    setBusy(true)
    onBusy(true)
    const active = filter === 'all' ? sources : [filter]
    // The two endpoints paginate independently. Read up to N pages per source before
    // displaying the first N merged pages, so an older row cannot displace an unseen newer one.
    async function read(source: Source) {
      let feed = feeds.current.get(source)
      for (let next = (feed?.page ?? 0) + 1; next <= page && (!feed || next <= feed.pages); next++) {
        const batch = await (source === 'balance' ? fetchRelayOrders : fetchSubscriptionOrders)(next, request.signal)
        if (request.signal.aborted) return
        const extra = batch.items.map((o) => ({ ...o, order_type: source }))
        feed = { page: next, pages: batch.pages, items: [...(feed?.items ?? []), ...extra] }
        feeds.current.set(source, feed)
      }
    }
    Promise.allSettled(active.map(read)).then((results) => {
      if (request.signal.aborted) return
      const failures = results.flatMap((result, i) => result.status === 'rejected'
        ? [{ source: active[i], error: relayUserError(result.reason, '暂时无法读取订单。') }] : [])
      const unique = new Map<string, RelayOrder>()
      for (const source of active) for (const order of feeds.current.get(source)?.items ?? []) unique.set(orderKey(order), order)
      const merged = [...unique.values()].sort((a, b) => createdAt(b) - createdAt(a) || b.order_id - a.order_id)
      setRows((previous) => failures.length && page > 1 && previous.length ? previous : merged.slice(0, page * pageSize))
      setHasMore(merged.length > page * pageSize || active.some((s) => {
        const feed = feeds.current.get(s)
        return feed && feed.page < feed.pages
      }))
      setErrors(failures)
      setBusy(false)
      onBusy(false)
    })
    return () => request.abort()
  }, [filter, page, revision, onBusy])
  function update(latest: RelayOrder) {
    const source = selected?.order_type
    if (!source) return
    const replace = (o: RelayOrder) => o.order_type === source && o.order_id === latest.order_id
      ? { ...o, status: latest.status, expires_at: latest.expires_at, paid_at: latest.paid_at, completed_at: latest.completed_at } : o
    const feed = feeds.current.get(source)
    if (feed) feed.items = feed.items.map(replace)
    setRows((previous) => previous.map(replace))
    if (selected?.status !== latest.status) {
      setSelected((previous) => previous ? replace(previous) : null)
      onOrderChange(latest)
    }
  }
  // A tab can stay open past a payment deadline without another list request.
  const [, renderDeadline] = useState(0)
  const nextDeadline = Math.min(...rows.filter((o) => o.status === 'PENDING').map((o) => Date.parse(o.expires_at ?? '')).filter((ms) => ms > Date.now()))
  useEffect(() => {
    if (!Number.isFinite(nextDeadline)) return
    const timer = window.setTimeout(() => renderDeadline((n) => n + 1), Math.max(1, Math.min(nextDeadline - Date.now() + 1, 2_147_483_647)))
    return () => window.clearTimeout(timer)
  }, [nextDeadline])

  return <>
    {errors.map(({ source, error }) => <div key={source} className="relay-order-error"><strong>{source === 'balance' ? '充值订单' : '套餐订单'}读取失败</strong>
      <RelayInlineError error={error} /><button type="button" className="community-button" onClick={() => setRevision((n) => n + 1)} disabled={busy}>重试</button></div>)}
    <Dialog.Root open={selected !== null} onOpenChange={(open) => { if (!open) setSelected(null) }}>
      {rows.length > 0 && <ul className="relay-history-list" aria-label="订单列表" aria-busy={busy}>
        {rows.map((order) => {
          const name = orderTitle(order, plans)
          const Icon = order.order_type === 'balance' ? WalletCards : order.product_type === 'traffic_pack' ? Package : Layers3
          const payable = order.status === 'PENDING' && order.payment_type !== 'wallet' && !orderDeadlinePassed(order)
          const action = payable ? '继续支付' : '查看详情'
          const detail = [orderPaymentMethod(order.payment_type), order.order_type === 'subscription' && order.validity_days ? `${order.validity_days} 天` : null].filter(Boolean).join(' · ')
          return <li key={orderKey(order)}>
            <span className="relay-history-symbol" data-source={order.product_type}><Icon size={19} aria-hidden="true" /></span>
            <div className="relay-history-product"><strong>{name}</strong><small>{detail}</small></div>
            <div className="relay-history-time"><time dateTime={order.created_at}>{relayDate(order.created_at)}</time><small>订单 #{order.order_id}</small></div>
            <div className="relay-history-amount"><strong>{relayPaidMoney(order.pay_amount, order.pay_currency)}</strong><span className="relay-order-status" data-tone={orderTone(order)}>{orderStatusLabel(order)}</span></div>
            <button type="button" className={payable ? 'relay-history-action is-pay' : 'relay-history-action'} aria-label={`${action}，订单 ${order.order_id}`} onClick={(event) => { opener.current = event.currentTarget; setSelected(order) }}>{action}<ChevronRight size={14} aria-hidden="true" /></button>
          </li>
        })}
      </ul>}
      {selected && <Dialog.Portal><Dialog.Overlay className="relay-dialog-overlay" />
        <Dialog.Content className="relay-checkout relay-order-dialog" aria-describedby={undefined} onCloseAutoFocus={(event) => { event.preventDefault(); opener.current?.focus() }}>
          <div className="relay-order-dialog-head"><Dialog.Title>订单详情</Dialog.Title>
            <Dialog.Close asChild><button type="button" className="relay-order-icon" aria-label="关闭订单详情"><X size={18} aria-hidden="true" /></button></Dialog.Close></div>
          <RelayOrderCard key={orderKey(selected)} orderId={String(selected.order_id)} title={orderTitle(selected, plans)}
            subscription={selected.order_type === 'subscription'} onUpdate={update} showDestination />
        </Dialog.Content></Dialog.Portal>}
    </Dialog.Root>
    {!rows.length && busy && <p role="status" className="relay-order-empty">正在读取订单…</p>}
    {!rows.length && !busy && !errors.length && <div className="relay-order-empty"><ReceiptText size={24} aria-hidden="true" /><p>{filter === 'all' ? '还没有订单' : filter === 'balance' ? '还没有钱包充值订单' : '还没有套餐订单'}</p></div>}
    {hasMore && !errors.length && <button className="community-button relay-order-more" type="button" onClick={() => setPage((n) => n + 1)} disabled={busy}>{busy ? '正在读取…' : '显示更多订单'}</button>}
  </>
}
