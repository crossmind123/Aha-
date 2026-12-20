import type { RelayModel, RelayProduct, RelayUsage } from './communityComputeApi'

const pointFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 })

const deepSeekFlash = 'deepseek-v4.1-flash-1214'
const deepSeekAlias = 'deepseek-v4.1-flash-1017'

// 1017 remains callable for existing clients, but now resolves to 1214.
export function visibleRelayModelIds(ids: string[]) {
  const visible = new Set(ids)
  if (visible.has(deepSeekFlash)) visible.delete(deepSeekAlias)
  return [...visible]
}

export const relayModelCopy: Partial<Record<string, [string, string]>> = {
  [deepSeekFlash]: ['DeepSeek V4.1 Flash 1214', '适合日常问答、代码辅助和批量文本处理。'],
  [deepSeekAlias]: ['DeepSeek V4.1 Flash 1214（兼容入口）', '此入口实际调用 1214 版本。'],
  'glm-5.2': ['GLM-5.2', '适合代码辅助、文档整理和多步推理。'],
  'glm-5.3': ['GLM-5.3', '适合复杂指令、长文撰写和需要多步分析的任务。'],
  'glm-5.3-flash': ['GLM-5.3 Flash', '适合摘要、分类和高频交互。'],
  hy4: ['混元 Hy4', '适合中文对话、内容创作和文档分析。'],
  'hy4-flash': ['混元 Hy4 Flash', '适合短文本改写、信息提取和实时问答。'],
}

export function relayPoints(amount?: number | null) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—'
  if (amount > 0 && amount < 1) return '<1 点'
  return `${pointFormat.format(amount)} 点`
}

export function relayRateLabel(rate: number) {
  if (rate === 1) return '官方原价'
  return Number.isFinite(rate) ? `官方价 ${Number((rate * 10).toFixed(2))} 折` : ''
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

const numberFormat = new Intl.NumberFormat('zh-CN')
export const relayNumber = (value?: number | null) => value != null && Number.isFinite(value) ? numberFormat.format(value) : '—'
