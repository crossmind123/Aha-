import { useEffect, useState } from 'react'
import { ArrowRight, ChevronRight, Layers3, Package, WalletCards } from 'lucide-react'
import { fetchRelayCatalog, fetchRelayEntitlements, relayUserError, type ComputeOverview, type PlanProduct, type RelayCatalog, type RelayEntitlement } from '../../lib/communityComputeApi'
import { relayMoney, relayPaidMoney } from '../../lib/relayMoney'
import { relayPoints } from '../../lib/relayProducts'
import { relayDate } from '../../lib/relayOrderDisplay'
import { RelayInlineError } from './RelayInlineError'
import type { UserError } from '../../lib/userError'

export function useRelayProducts(enabled: boolean, linked: boolean, revision: number) {
  const [catalog, setCatalog] = useState<RelayCatalog | null>(null)
  const [entitlements, setEntitlements] = useState<RelayEntitlement[] | null>(null)
  const [catalogError, setCatalogError] = useState<UserError | null>(null)
  const [entitlementsError, setEntitlementsError] = useState<UserError | null>(null)
  useEffect(() => {
    if (!enabled) return
    const abort = new AbortController()
    setCatalogError(null)
    queueMicrotask(() => {
      if (abort.signal.aborted) return
      fetchRelayCatalog(abort.signal).then(
        (data) => { if (!abort.signal.aborted) setCatalog(data) },
        (err) => { if (!abort.signal.aborted) { setCatalog(null); setCatalogError(relayUserError(err, '暂时无法读取在售商品。')) } },
      )
    })
    return () => abort.abort()
  }, [enabled, revision])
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

export type Products = ReturnType<typeof useRelayProducts>
const productTypes: PlanProduct[] = ['traffic_pack', 'token_plan']
export const titleFor = (kind: PlanProduct) => kind === 'traffic_pack' ? '流量包' : 'Token Plan'
export const quotaFor = (ent: RelayEntitlement) => ent.monthly ?? ent.weekly ?? ent.daily

export function RelayAssets({ overview, products, onSelect, onRetry }: {
  overview?: ComputeOverview; products: Products; onSelect: (page: 'plans' | 'recharge') => void; onRetry: () => void
}) {
  return <section aria-label="我的算力资产" className="relay-asset-grid">
    <article className="relay-wallet-hero">
      <div className="relay-asset-title"><WalletCards aria-hidden="true" size={19} /><h2>钱包余额</h2></div>
      <strong title={relayMoney(overview?.balance, overview?.balance_unit)}>{overview?.balance != null && overview.balance > 0 && overview.balance < .01 ? '< ¥0.01' : relayPaidMoney(overview?.balance, 'CNY')}</strong>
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
