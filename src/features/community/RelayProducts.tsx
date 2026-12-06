import { useEffect, useRef, useState } from 'react'
import { Boxes, Layers3 } from 'lucide-react'
import {
  createSubscriptionOrder, fetchRelayCatalog, fetchRelayEntitlements, relayUserError,
  type ComputeOverview, type PlanProduct, type RelayCatalog, type RelayEntitlement, type RelayOrder, type RelayPlan,
} from '../../lib/communityComputeApi'
import { relayMoney, relayPaidMoney } from '../../lib/relayMoney'
import { relayPoints, sourceName } from '../../lib/relayProducts'
import type { UserError } from '../../lib/userError'
import { RelayInlineError, RelayOrderCard, relayDate } from './RelayOrderCard'
import { CommunityServicePixel } from './CommunityServicePixel'

export function useRelayProducts(enabled: boolean, linked: boolean, revision: number) {
  const [catalog, setCatalog] = useState<RelayCatalog | null>(null)
  const [entitlements, setEntitlements] = useState<RelayEntitlement[] | null>(null)
  const [catalogError, setCatalogError] = useState<UserError | null>(null)
  const [entitlementsError, setEntitlementsError] = useState<UserError | null>(null)
  useEffect(() => {
    if (!enabled) return
    const abort = new AbortController()
    setCatalogError(null)
    fetchRelayCatalog(abort.signal).then(
      (data) => { if (!abort.signal.aborted) setCatalog(data) },
      (err) => { if (!abort.signal.aborted) { setCatalog(null); setCatalogError(relayUserError(err, '暂时无法读取在售商品。')) } },
    )
    return () => abort.abort()
  }, [enabled, linked, revision])
  useEffect(() => {
    if (!enabled || !linked) return
    const abort = new AbortController()
    setEntitlementsError(null)
    fetchRelayEntitlements(abort.signal).then(
      (data) => { if (!abort.signal.aborted) setEntitlements(data) },
      (err) => { if (!abort.signal.aborted) { setEntitlements(null); setEntitlementsError(relayUserError(err, '暂时无法读取我的算力权益。')) } },
    )
    return () => abort.abort()
  }, [enabled, linked, revision])
  return { catalog, entitlements, catalogError, entitlementsError }
}

type Products = ReturnType<typeof useRelayProducts>
const productTypes: PlanProduct[] = ['traffic_pack', 'token_plan']
const titleFor = (kind: PlanProduct) => kind === 'traffic_pack' ? '流量包' : 'Token Plan'
const quotaFor = (ent: RelayEntitlement) => ent.monthly ?? ent.weekly ?? ent.daily
const channelName = (channel: string) => channel === 'wallet' ? '钱包余额' : channel === 'wxpay' ? '微信支付' : '支付宝'

export function RelayAssets({ overview, products, charge, onSelect, onRetry }: {
  overview: ComputeOverview; products: Products; charge: number; onSelect: (product: PlanProduct | 'recharge') => void; onRetry: () => void
}) {
  return <section aria-label="我的算力资产" className="relay-asset-grid">
    <article className="relay-asset-card" data-source="wallet" data-service-pixel-trigger="">
      <div className="relay-asset-title"><CommunityServicePixel kind="battery" charge={charge} /><h2>按量钱包</h2></div>
      <strong>{relayMoney(overview.balance, overview.balance_unit)}</strong>
      <p>充值 ¥1 到账 ¥1，可按量调用或购买算力套餐。</p>
      <button type="button" className="community-button" onClick={() => onSelect('recharge')}>充值钱包</button>
    </article>
    {productTypes.map((kind) => {
      const owned = products.entitlements?.filter((entry) => entry.product_type === kind)
      const offers = products.catalog?.plans.filter((entry) => entry.product_type === kind)
      const Icon = kind === 'traffic_pack' ? Boxes : Layers3
      return <article key={kind} className="relay-asset-card" data-source={kind}>
        <div className="relay-asset-title"><Icon aria-hidden="true" /><h2>我的{titleFor(kind)}</h2></div>
        <strong>{owned?.length && owned.every((item) => quotaFor(item)?.remaining_points != null) ? relayPoints(owned.reduce((n, item) => n + quotaFor(item)!.remaining_points, 0)) : owned?.length ? `${owned.length} 份权益` : owned ? '未开通' : '—'}</strong>
        <p>{owned?.length === 1 ? `剩余算力 · ${relayDate(owned[0].expires_at)} 到期` : owned?.length ? `${owned.length} 份有效权益，按 Key 分别扣点` : offers?.length ? `${offers.length} 款可选 · ${relayPaidMoney(Math.min(...offers.map((p) => p.pay_amount_cents)) / 100, 'CNY')} 起` : '查看可用额度与有效期'}</p>
        <button type="button" className="community-button" onClick={() => onSelect(kind)}>查看{titleFor(kind)}</button>
      </article>
    })}
    {products.entitlementsError || products.catalogError ? <div className="relay-asset-error">
      <RelayInlineError error={(products.entitlementsError ?? products.catalogError)!} /><button type="button" className="community-button" onClick={onRetry}>重新读取</button>
    </div> : null}
  </section>
}

function EntitlementCard({ item, onKey }: { item: RelayEntitlement; onKey: (id: number) => void }) {
  const quota = quotaFor(item)
  const expired = Date.parse(item.expires_at) <= Date.now()
  return <article className="relay-card relay-entitlement" data-source={item.product_type}>
    <div className="relay-asset-title"><h3>{item.group_name}</h3><span className="compute-tag">{expired ? '已到期' : '使用中'}</span></div>
    <dl className="relay-metrics">
      <div><dt>剩余算力</dt><dd>{relayPoints(quota?.remaining_points)}</dd></div>
      <div><dt>本期已用</dt><dd>{relayPoints(quota?.used_points)}</dd></div>
      <div><dt>本期额度</dt><dd>{relayPoints(quota?.limit_points)}</dd></div>
      <div><dt>到期时间</dt><dd>{relayDate(item.expires_at)}</dd></div>
    </dl>
    {quota && quota.limit_points > 0 ? <progress aria-label="已使用额度" max={quota.limit_points} value={quota.used_points} /> : null}
    <button type="button" className="community-button" disabled={expired || item.status !== 'active' || Boolean(quota && quota.remaining_points <= 0)} onClick={() => onKey(item.group_id)}>创建此权益的 Key</button>
  </article>
}

export function RelayProductPage({ kind, products, linked, balance, userId, onAccount, onKey, onRefresh, onChange }: {
  kind: PlanProduct; products: Products; linked: boolean; balance: number | null; userId: string; onAccount: () => void
  onKey: (group: number) => void; onRefresh: () => void; onChange: (order: RelayOrder) => void
}) {
  const [orderId, setOrderId] = useState('')
  const [initial, setInitial] = useState<RelayOrder>()
  const [error, setError] = useState<UserError | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmPlan, setConfirmPlan] = useState<number | null>(null)
  const pending = useRef<AbortController | null>(null)
  const storage = useRef('')
  useEffect(() => () => pending.current?.abort(), [])
  const offers = products.catalog?.plans.filter((plan) => plan.product_type === kind)
  const owned = products.entitlements?.filter((ent) => ent.product_type === kind)

  async function buy(plan: RelayPlan, channel: string) {
    if (pending.current || !linked || !products.catalog?.enabled || !plan.payment_methods.includes(channel)) return
    const abort = new AbortController()
    pending.current = abort
    setError(null)
    setBusy(true)
    const slot = `aha:relay:plan-order:${encodeURIComponent(userId)}:${plan.plan_id}:${channel}`
    try {
      const intent = sessionStorage.getItem(slot) || crypto.randomUUID()
      sessionStorage.setItem(slot, intent)
      storage.current = slot
      const order = await createSubscriptionOrder(plan.plan_id, channel, intent, abort.signal, channel === 'wallet' ? plan.wallet_price_cents : undefined)
      if (abort.signal.aborted) return
      setInitial(order)
      setOrderId(String(order.order_id))
      if (!['PENDING', 'PAID', 'RECHARGING'].includes(order.status)) sessionStorage.removeItem(slot)
      onChange(order)
    } catch (reason) {
      if (abort.signal.aborted) return
      const detail = relayUserError(reason, '请重试原订单，或在我的订单中查看。')
      setError(detail)
      if (['PLAN_ORDER_PENDING', 'PLAN_PURCHASE_LIMIT_REACHED', 'PLAN_NOT_AVAILABLE', 'RELAY_PAYMENT_METHOD_UNAVAILABLE', 'RELAY_PLAN_PRICE_CHANGED', 'RELAY_WALLET_INSUFFICIENT'].includes(detail.code)) {
        sessionStorage.removeItem(slot)
        setConfirmPlan(null)
        onRefresh()
      }
    } finally {
      pending.current = null
      if (!abort.signal.aborted) setBusy(false)
    }
  }
  if (orderId) return <section className="relay-stack">
    <RelayOrderCard key={orderId} orderId={orderId} initial={initial} subscription onUpdate={(order) => {
      if (storage.current && !['PENDING', 'PAID', 'RECHARGING'].includes(order.status)) sessionStorage.removeItem(storage.current)
      onChange(order)
    }} />
    <button className="community-button" type="button" onClick={() => { setOrderId(''); setInitial(undefined); onRefresh() }}>返回{titleFor(kind)}</button>
  </section>
  return <div className="relay-stack">
    <section className="relay-stack" aria-label={`我的${titleFor(kind)}`}>
      <h2>我的{titleFor(kind)}</h2>
      {linked && products.entitlementsError ? <RelayInlineError error={products.entitlementsError} />
        : linked && !owned ? <p role="status">正在读取我的权益。</p> : owned?.length ? owned.map((item) => <EntitlementCard key={item.id} item={item} onKey={onKey} />)
          : <p>{linked ? '当前没有有效权益。' : '开通或绑定中转账号后即可购买。'}</p>}
    </section>
    {products.catalogError ? <RelayInlineError error={products.catalogError} /> : !offers ? <p role="status">正在读取在售商品。</p> : null}
    {products.catalogError || products.entitlementsError ? <button type="button" className="community-button" onClick={onRefresh}>重新读取商品与权益</button> : null}
    {offers?.length === 0 ? <p>暂无在售{titleFor(kind)}。</p> : null}
    <div className="relay-shop-grid">{offers?.map((plan) => <article key={plan.plan_id} className="relay-card relay-offer" data-source={kind}>
      <h3>{plan.name}</h3>
      <div className="relay-offer-price"><strong>{relayPaidMoney(plan.pay_amount_cents / 100, plan.pay_currency)}</strong><span> / {plan.validity_days} 天</span></div>
      <dl className="relay-metrics">
        <div><dt>套餐额度</dt><dd>{relayPoints(plan.quota_points)}</dd></div>
        <div><dt>调用计价</dt><dd>官方目录价的 {new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 2 }).format(plan.rate_multiplier)}</dd></div>
        {plan.once_per_user ? <div><dt>购买次数</dt><dd>每个中转账号限购一次</dd></div> : null}
      </dl>
      {plan.model_allowlist?.length ? <div><h4>适用模型</h4><div className="relay-model-chips">{plan.model_allowlist.map((model) => <code key={model}>{model}</code>)}</div></div> : null}
      {owned?.some((ent) => ent.group_id === plan.group_id) && !plan.once_per_user ? <p>再次购买将续期 {plan.validity_days} 天，当前周期额度照常使用。</p> : null}
      <div className="relay-actions">{!linked ? <button className="community-button is-primary" onClick={onAccount}>开通或绑定账号</button>
        : plan.purchase_state === 'pending' && plan.pending_order_id ? <button className="community-button" onClick={() => { storage.current = ''; setInitial(undefined); setOrderId(String(plan.pending_order_id)) }}>继续待付款订单</button>
          : plan.purchase_state === 'purchased' ? <span className="compute-tag">已购买</span>
            : products.catalog?.enabled && plan.payment_methods.length ? plan.payment_methods.map((channel) => <button key={channel} disabled={busy} className={`community-button ${channel === 'wallet' ? 'is-primary' : ''}`} onClick={() => channel === 'wallet' ? setConfirmPlan(plan.plan_id) : void buy(plan, channel)}>{busy ? '正在创建订单' : `${channelName(channel)}购买${sourceName(kind)}`}</button>)
              : <span>当前暂不可购买</span>}</div>
      {confirmPlan === plan.plan_id && plan.wallet_price_cents != null ? <div className="relay-wallet-confirm" role="group" aria-label="确认钱包支付">
        <p>从钱包支付 <strong>{relayPaidMoney(plan.wallet_price_cents / 100, 'CNY')}</strong> 购买「{plan.name}」。当前余额 {relayMoney(balance, 'CNY')}。</p>
        <button type="button" className="community-button is-primary" disabled={busy || balance === null || balance < plan.wallet_price_cents / 100} onClick={() => void buy(plan, 'wallet')}>{balance !== null && balance < plan.wallet_price_cents / 100 ? '余额不足，请先充值钱包' : '确认用余额支付'}</button>
        <button type="button" className="community-button" disabled={busy} onClick={() => setConfirmPlan(null)}>取消</button>
      </div> : null}
    </article>)}</div>
    {error ? <RelayInlineError error={error} /> : null}
  </div>
}
