import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowRight, Check, ChevronRight, Layers3, Package, WalletCards, X } from 'lucide-react'
import {
  createSubscriptionOrder, fetchRelayCatalog, fetchRelayEntitlements, relayUserError,
  type ComputeOverview, type PlanProduct, type RelayCatalog, type RelayEntitlement, type RelayOrder, type RelayPlan,
} from '../../lib/communityComputeApi'
import { relayMoney, relayPaidMoney } from '../../lib/relayMoney'
import { relayModelCopy, relayPoints, relayRateLabel } from '../../lib/relayProducts'
import type { UserError } from '../../lib/userError'
import { RelayInlineError, RelayOrderCard, relayDate } from './RelayOrderCard'
import { modelFamily } from './RelayModelCatalog'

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

export function RelayAssets({ overview, products, onSelect, onRetry }: {
  overview: ComputeOverview; products: Products; onSelect: (page: 'plans' | 'recharge') => void; onRetry: () => void
}) {
  return <section aria-label="我的算力资产" className="relay-asset-grid">
    <article className="relay-wallet-hero">
      <div className="relay-asset-title"><WalletCards aria-hidden="true" size={19} /><h2>钱包余额</h2></div>
      <strong title={relayMoney(overview.balance, overview.balance_unit)}>{overview.balance != null && overview.balance > 0 && overview.balance < .01 ? '< ¥0.01' : relayPaidMoney(overview.balance, 'CNY')}</strong>
      <button type="button" className="community-button is-primary" onClick={() => onSelect('recharge')}>充值钱包<ArrowRight aria-hidden="true" size={15} /></button>
      <span aria-hidden="true" className="relay-wallet-art"><i /><i /></span>
    </article>
    <div className="relay-asset-list">
    {productTypes.map((kind) => {
      const owned = products.entitlements?.filter((entry) => entry.product_type === kind)
      const offers = products.catalog?.plans.filter((entry) => entry.product_type === kind)
      const Icon = kind === 'traffic_pack' ? Package : Layers3
      const remaining = owned?.length && owned.every((item) => quotaFor(item)?.remaining_points != null)
        ? relayPoints(owned.reduce((n, item) => n + quotaFor(item)!.remaining_points, 0))
        : owned?.length ? `${owned.length} 份权益` : owned ? '未开通' : '—'
      return <button key={kind} type="button" className="relay-asset-row" data-source={kind} aria-label={`查看${titleFor(kind)}`} onClick={() => onSelect('plans')}>
        <span className="relay-asset-symbol"><Icon size={19} aria-hidden="true" /></span>
        <span className="relay-asset-info"><b>{titleFor(kind)}</b><small>{owned?.length === 1 ? `${relayDate(owned[0].expires_at)} 到期` : owned?.length ? `${owned.length} 份有效权益` : offers?.length ? `${relayPaidMoney(Math.min(...offers.map((p) => p.pay_amount_cents)) / 100, 'CNY')} 起` : ''}</small></span>
        <strong>{remaining}</strong><ChevronRight size={16} aria-hidden="true" />
      </button>
    })}
    </div>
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

export function RelayProductPage({ products, linked, balance, userId, onAccount, onKey, onRefresh, onChange }: {
  products: Products; linked: boolean; balance: number | null; userId: string; onAccount: () => void
  onKey: (group: number) => void; onRefresh: () => void; onChange: (order: RelayOrder) => void
}) {
  const [orderId, setOrderId] = useState('')
  const [initial, setInitial] = useState<RelayOrder>()
  const [confirmedPlan, setConfirmedPlan] = useState<RelayPlan>()
  const [error, setError] = useState<UserError | null>(null)
  const [busy, setBusy] = useState(false)
  const [checkout, setCheckout] = useState<{ planId: number; channel: string } | null>(null)
  const pending = useRef<AbortController | null>(null)
  const storage = useRef('')
  useEffect(() => () => pending.current?.abort(), [])
  const offers = products.catalog?.plans.filter((plan) => plan.product_type === 'traffic_pack' || plan.product_type === 'token_plan')
  const owned = products.entitlements?.filter((ent) => ent.product_type === 'traffic_pack' || ent.product_type === 'token_plan')

  async function buy(plan: RelayPlan, channel: string) {
    if (pending.current || !linked || !products.catalog?.enabled || !plan.payment_methods.includes(channel)) return
    const abort = new AbortController()
    pending.current = abort
    setError(null)
    setBusy(true)
    const slot = `aha:relay:plan-order:${encodeURIComponent(userId)}:${plan.plan_id}:${channel}`
    try {
      let intent = sessionStorage.getItem(slot)
      if (!intent) {
        const catalog = await fetchRelayCatalog(abort.signal)
        if (abort.signal.aborted) return
        const offer = catalog.plans.find((item) => item.plan_id === plan.plan_id)
        if (!catalog.enabled || !offer || !offer.payment_methods.includes(channel)
          || offer.group_id !== plan.group_id || offer.rate_multiplier !== plan.rate_multiplier || offer.quota_points !== plan.quota_points
          || (plan.model_allowlist ?? []).some((model) => !offer.model_allowlist?.includes(model))
          || offer.validity_days !== plan.validity_days || offer.pay_currency !== plan.pay_currency
          || offer.pay_amount_cents !== plan.pay_amount_cents || offer.wallet_price_cents !== plan.wallet_price_cents
          || offer.purchase_state === 'pending' || offer.purchase_state === 'purchased') {
          setCheckout(null)
          setError({ code: 'RELAY_OFFER_UPDATED', status: null, errorId: null, message: '套餐信息已更新，请查看最新价格和权益。' })
          onRefresh()
          return
        }
        intent = crypto.randomUUID()
        sessionStorage.setItem(slot, intent)
      }
      storage.current = slot
      const order = await createSubscriptionOrder(plan.plan_id, channel, intent, abort.signal, channel === 'wallet' ? plan.wallet_price_cents : undefined)
      if (abort.signal.aborted) return
      setConfirmedPlan(plan)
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
        setCheckout(null)
        onRefresh()
      }
    } finally {
      pending.current = null
      if (!abort.signal.aborted) setBusy(false)
    }
  }
  if (orderId) return <section className="relay-stack">
    <RelayOrderCard key={orderId} orderId={orderId} initial={initial} planQuote={initial ? confirmedPlan : undefined}
      title={initial && confirmedPlan?.group_id === initial.group_id ? confirmedPlan?.name : undefined} subscription onUpdate={(order) => {
      if (storage.current && !['PENDING', 'PAID', 'RECHARGING'].includes(order.status)) sessionStorage.removeItem(storage.current)
      onChange(order)
    }} />
    <button className="community-button" type="button" onClick={() => { setOrderId(''); setInitial(undefined); setCheckout(null); onRefresh() }}>返回算力套餐</button>
  </section>
  return <div className="relay-stack">
    {linked && (products.entitlementsError || !owned || owned.length > 0) && <section className="relay-stack" aria-label="我的套餐">
      <h2>我的套餐</h2>
      {linked && products.entitlementsError ? <RelayInlineError error={products.entitlementsError} />
        : linked && !owned ? <p role="status">正在读取我的权益。</p> : owned?.length ? owned.map((item) => <EntitlementCard key={item.id} item={item} onKey={onKey} />)
          : null}
    </section>}
    {products.catalogError ? <RelayInlineError error={products.catalogError} /> : !offers ? <p role="status">正在读取在售商品。</p> : null}
    {products.catalogError || products.entitlementsError ? <button type="button" className="community-button" onClick={onRefresh}>重新读取商品与权益</button> : null}
    {offers?.length === 0 ? <p>暂无在售套餐。</p> : null}
    {offers && offers.length > 0 && <h2 className="relay-section-title">在售套餐</h2>}
    <div className="relay-shop-grid">{offers?.map((plan) => {
      const isOpen = checkout?.planId === plan.plan_id
      const channel = isOpen ? checkout.channel : ''
      const wallet = channel === 'wallet'
      const cents = wallet ? plan.wallet_price_cents : plan.pay_amount_cents
      const shortBalance = wallet && (balance == null || cents == null || balance < cents / 100)
      const renew = !plan.once_per_user && owned?.some((ent) => ent.group_id === plan.group_id)
      const kind = plan.product_type === 'token_plan' ? 'token_plan' : 'traffic_pack'
      const OfferIcon = kind === 'token_plan' ? Layers3 : Package
      return <article key={plan.plan_id} className="relay-card relay-offer" data-source={kind} data-tier={plan.rate_multiplier}>
        <div className="relay-offer-head"><span className="relay-offer-type"><span className="relay-offer-icon"><OfferIcon size={20} aria-hidden="true" /></span>{titleFor(kind)}</span><span className="relay-fold">{relayRateLabel(plan.rate_multiplier)}</span></div>
        <h3>{plan.name}</h3>
        <div className="relay-offer-price"><strong>{relayPaidMoney(plan.pay_amount_cents / 100, plan.pay_currency)}</strong><span> / {plan.validity_days} 天</span></div>
        <div className="relay-offer-quota"><span>可用算力</span><strong className="relay-allowance">{relayPoints(plan.quota_points)}</strong></div>
        {plan.model_allowlist?.length ? <ul className="relay-model-chips" aria-label="适用模型">{plan.model_allowlist.map((model) => <li key={model} data-family={modelFamily(model)} title={model}>{relayModelCopy[model.toLowerCase()]?.[0] ?? model}</li>)}</ul> : null}
        {plan.once_per_user && <small>每个账号限购一次</small>}
        <div className="relay-offer-action">{!linked ? <button className="community-button" onClick={onAccount}>开通或绑定账号</button>
          : plan.purchase_state === 'pending' && plan.pending_order_id ? <button className="community-button" onClick={() => { storage.current = ''; setInitial(undefined); setOrderId(String(plan.pending_order_id)) }}>继续待付款订单</button>
          : plan.purchase_state === 'purchased' ? <span className="compute-tag"><Check size={13} aria-hidden="true" /> 已购买</span>
          : products.catalog?.enabled && plan.payment_methods.length ? <Dialog.Root open={isOpen} onOpenChange={(open) => {
            if (pending.current) return
            setError(null)
            const first = plan.payment_methods.find((method) => method !== 'wallet' || (plan.wallet_price_cents != null && balance != null && balance >= plan.wallet_price_cents / 100))
            setCheckout(open ? { planId: plan.plan_id, channel: first ?? plan.payment_methods[0] } : null)
          }}>
            <Dialog.Trigger asChild><button type="button" disabled={busy} className="community-button is-primary" aria-label={`购买${plan.name}`}>{renew ? '续期' : '购买'}<ArrowRight size={14} aria-hidden="true" /></button></Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="relay-dialog-overlay" />
              <Dialog.Content className="relay-checkout">
                <Dialog.Close asChild><button className="relay-icon-button relay-dialog-close" aria-label="关闭购买窗口" disabled={busy}><X size={17} /></button></Dialog.Close>
                <Dialog.Title>{plan.name}</Dialog.Title>
                <Dialog.Description>{relayPoints(plan.quota_points)} · {plan.validity_days} 天 · {relayRateLabel(plan.rate_multiplier)}</Dialog.Description>
                {renew && <p>续期 {plan.validity_days} 天，当前周期的额度照常使用。</p>}
                <fieldset disabled={busy}><legend>支付方式</legend>{plan.payment_methods.map((method) =>
                  <label className="relay-pay-option" key={method}><input type="radio" name={`pay-${plan.plan_id}`} value={method} checked={channel === method} onChange={() => { setError(null); setCheckout({ planId: plan.plan_id, channel: method }) }} /><span>{channelName(method)}</span>{method === 'wallet' && <small>余额 {relayPaidMoney(balance, 'CNY')}</small>}</label>
                )}</fieldset>
                <div className="relay-pay-total"><span>应付</span><strong>{relayPaidMoney(cents == null ? null : cents / 100, plan.pay_currency)}</strong></div>
                {shortBalance && <p role="status">余额不足，可先充值或选择其他支付方式。</p>}
                {error && <RelayInlineError error={error} />}
                <button type="button" className="relay-confirm-payment" disabled={busy || shortBalance || !plan.payment_methods.includes(channel)} onClick={() => void buy(plan, channel)}>{busy ? '正在下单' : wallet ? '确认用余额支付' : '生成支付订单'}</button>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root> : <span>暂不可购买</span>}</div>
      </article>
    })}</div>
    {error && !checkout ? <RelayInlineError error={error} /> : null}
  </div>
}
