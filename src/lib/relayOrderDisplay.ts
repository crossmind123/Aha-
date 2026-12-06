import type { RelayOrder, RelayPlan } from './communityComputeApi'
import { sourceName } from './relayProducts'

const dateTime = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' })
export function relayDate(value?: string | null) {
  const time = value ? Date.parse(value) : NaN
  return Number.isFinite(time) ? dateTime.format(time) : '—'
}

const statuses: Record<string, string> = {
  PENDING: '待付款', PAID: '已付款，等待入账', RECHARGING: '正在入账', COMPLETED: '已到账',
  EXPIRED: '已过期', CANCELLED: '已取消', FAILED: '支付失败', REFUND_REQUESTED: '已申请退款',
  REFUNDING: '退款处理中', REFUND_PENDING: '待退款', PARTIALLY_REFUNDED: '已部分退款',
  REFUNDED: '已退款', REFUND_FAILED: '退款失败',
}
export const activeOrderStatuses = new Set(['PENDING', 'PAID', 'RECHARGING', 'REFUND_REQUESTED', 'REFUNDING', 'REFUND_PENDING'])
export const relayOrderSettled = (status: string) => ['COMPLETED', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(status)
export const orderDeadlinePassed = (order: RelayOrder) => Boolean(order.expires_at && Date.parse(order.expires_at) <= Date.now())

export function orderStatusLabel(order: RelayOrder) {
  if (order.status === 'PENDING' && orderDeadlinePassed(order)) return '付款时限已过'
  if (order.status === 'PENDING' && order.payment_type === 'wallet') return '等待扣款确认'
  if (order.status === 'COMPLETED' && order.order_type === 'subscription') return '权益已开通'
  return statuses[order.status] ?? '状态待核实'
}

export function orderTone(order: RelayOrder) {
  if (order.status === 'COMPLETED') return 'success'
  if (order.status === 'PENDING' && !orderDeadlinePassed(order)) return 'pending'
  if (order.status === 'FAILED' || order.status === 'REFUND_FAILED') return 'failure'
  if (order.status !== 'PENDING' && activeOrderStatuses.has(order.status)) return 'processing'
  return 'quiet'
}

export function orderTitle(order: RelayOrder, plans: RelayPlan[] = []) {
  if (order.order_type !== 'subscription') return '钱包充值'
  const plan = plans.find((p) => p.plan_id === order.plan_id && p.group_id === order.group_id)
  return plan?.name || sourceName(order.product_type ?? 'subscription')
}

export function orderPaymentMethod(method: string) {
  const names: Record<string, string> = { wxpay: '微信支付', wechat: '微信支付', alipay: '支付宝', wallet: '钱包余额' }
  return names[method] ?? method
}
