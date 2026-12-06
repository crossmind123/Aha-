import type { RelayModel, RelayProduct, RelayUsage } from './communityComputeApi'

const pointFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 })

export function relayPoints(amount?: number | null) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—'
  if (amount > 0 && amount < 1) return '<1 点'
  return `${pointFormat.format(amount)} 点`
}

export function sourceName(source?: RelayProduct) {
  switch (source) {
    case 'wallet': return '按量钱包'
    case 'traffic_pack': return '流量包'
    case 'token_plan': return 'Token Plan'
    case 'subscription': return '订阅权益'
    default: return '来源未记录'
  }
}

export function usageSource(item: Pick<RelayUsage, 'billing_type' | 'billing_source'>) {
  if (item.billing_type === 0) return 'wallet'
  if (item.billing_type === 1) {
    return item.billing_source === 'traffic_pack' || item.billing_source === 'token_plan' ? item.billing_source : 'subscription'
  }
  return 'unknown'
}

export function modelProduct(model: RelayModel): RelayProduct {
  return model.product_type ?? (model.group_type === 'standard' ? 'wallet' : model.group_type === 'subscription' ? 'subscription' : 'unknown')
}
