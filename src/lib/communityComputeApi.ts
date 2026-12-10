import { apiFetch } from './api'
import { toUserError } from './userError'

export const COMPUTE_BALANCE_CHANGED = 'aha:compute-balance-changed'
export const relaySite = 'https://aiapi.aha-idea.com'
export const relayApiBase = `${relaySite}/v1`

export type ComputeOverview = {
  linked: boolean
  balance: number | null
  balance_unit: string
  today_actual_cost?: number
  today_points?: number
  today_requests?: number
  today_tokens?: number
  recharge_enabled: boolean
  redeem_enabled: boolean
  relay_api_base_url?: string
  link_url?: string
}

export type RelayPage<T> = { items: T[]; total: number; page: number; page_size: number; pages: number }
export type RelayProduct = 'wallet' | 'traffic_pack' | 'token_plan' | 'subscription' | 'unknown'
export type PlanProduct = 'traffic_pack' | 'token_plan'
export type RelayPlan = {
  model_rates?: Record<string, number>
  plan_id: number
  group_id: number
  product_type: RelayProduct
  name: string
  pay_amount_cents: number
  quota_points: number
  wallet_price_cents?: number
  pay_currency: string
  validity_days: number
  rate_multiplier: number
  daily_limit_usd?: number | null
  weekly_limit_usd?: number | null
  monthly_limit_usd?: number | null
  model_allowlist: string[] | null
  payment_methods: string[]
  once_per_user?: boolean
  purchase_state?: 'pending' | 'available' | 'purchased'
  pending_order_id?: number
}
export type RelayCatalog = { enabled: boolean; plans: RelayPlan[] }
export type RelayQuota = { limit_points: number; used_points: number; remaining_points: number; resets_at: string | null }
export type RelayEntitlement = {
  id: number
  group_id: number
  group_name: string
  product_type: RelayProduct
  status: string
  starts_at: string
  expires_at: string
  daily: RelayQuota | null
  weekly: RelayQuota | null
  monthly: RelayQuota | null
}
export type RelayUsage = {
  id: number
  model: string
  response_model?: string
  input_tokens: number
  output_tokens: number
  cache_creation_tokens: number
  cache_read_tokens: number
  image_count: number
  actual_cost: number
  charged_points?: number
  billing_group_name?: string
  billing_source?: RelayProduct
  billing_type?: number
  billing_group_id?: number | null
  subscription_id?: number | null
  api_key_id?: number
  created_at: string
}

export type RelayPaymentMethod = {
  payment_type: string
  display_name?: string
  currency: string
  fee_rate: number
  daily_limit: number
  single_min: number
  single_max: number
}
export type RelayRechargeOptions = {
  enabled: boolean
  global_min: number
  global_max: number
  methods: Record<string, RelayPaymentMethod>
}
export type RelayQuote = {
  amount_cents: number
  pay_amount_cents: number
  pay_currency: string
  credit_amount: number
  bonus_amount: number
  balance_unit: string
}
export type RelayOrder = {
  order_id: number
  order_type?: 'balance' | 'subscription'
  product_type?: RelayProduct
  plan_id?: number
  group_id?: number
  validity_days?: number
  status: string
  pay_amount: number
  pay_currency: string
  credit_amount?: number
  bonus_amount?: number
  balance_unit?: string
  payment_type: string
  created_at: string
  expires_at?: string | null
  paid_at?: string | null
  completed_at?: string | null
  qr_code?: string
  pay_url?: string
}
export type RelayRedemption = {
  id: number
  type: string
  value: number
  status: string
  used_at?: string | null
  created_at: string
  validity_days: number
}

export type RelayKey = {
  id: string | number
  name: string
  masked_key: string
  group_id: number
  product_type?: RelayProduct
  status: string
  created_at?: string
  total_actual_cost?: number
  total_points?: number
}
export type RelayModel = {
  official_rate?: number
  id: string
  display_name: string
  status: string
  group_id: number
  group_name: string
  group_type: string
  product_type?: RelayProduct
  platform: string
  rate_multiplier: number
  current_peak_multiplier: number
  pricing?: unknown
  points_per_million?: { input?: number; output?: number; cached_input?: number } | null
  image_rate_independent: boolean
  image_rate_multiplier: number
  video_rate_independent: boolean
  video_rate_multiplier: number
}
export type RelayReferral = {
  invite_link?: string
  invite_url?: string
  invite_code?: string
  invited_count?: number
  rules?: string | string[]
  records?: { id?: string | number; amount?: number; status?: string; created_at?: string }[]
}

const relayErrorMessages: Record<string, string> = {
  RELAY_WALLET_INSUFFICIENT: '钱包余额不足，请先充值。',
  RELAY_PLAN_PRICE_CHANGED: '套餐价格已调整，请重新核对后购买。',
  RELAY_UNAVAILABLE: '该算力功能暂未开放。',
  RELAY_ACCOUNT_UNLINKED: '请先开通中转账号或绑定已有账号。',
  RELAY_ACCOUNT_DISABLED: '请到中转站确认账号状态。',
  RELAY_ACCOUNT_BINDING_CONFLICT: '请到中转站确认账号绑定关系。',
  RELAY_RECHARGE_DISABLED: '算力充值暂未开放。',
  RELAY_REDEEM_DISABLED: '算力兑换暂未开放。',
  RELAY_SSO_DISABLED: 'Aha 账号授权暂未开放。',
  RELAY_PAYMENT_METHOD_UNAVAILABLE: '该支付方式当前不可用，请重新选择并获取报价。',
  INVALID_AMOUNT: '该金额当前不可用，请核对充值金额并重新获取报价。',
  RELAY_CHECKOUT_CONFLICT: '请在我的订单核对原订单与充值金额。',
  ORDER_NOT_FOUND: '当前账号下没有找到这笔订单。',
  PLAN_ORDER_PENDING: '已有一笔待付款订单，请继续原订单。',
  PLAN_PURCHASE_LIMIT_REACHED: '当前账号已经领取过这份限购权益。',
  GROUP_NOT_ALLOWED: '该账号当前无法使用这个分组，请核对权益和有效期。',
  PLAN_NOT_AVAILABLE: '该商品当前不可购买，请刷新商品信息。',
  REDEEM_CODE_NOT_FOUND: '没有找到该兑换码。',
  REDEEM_CODE_USED: '该兑换码已使用。',
  REDEEM_CODE_EXPIRED: '该兑换码已过期。',
  REDEEM_CODE_LOCKED: '兑换请求过多，请稍后重试。',
  RELAY_OIDC_REQUEST_EXPIRED: '授权请求已过期，请前往中转站重新发起。',
}

export function relayUserError(error: unknown, message: string) {
  const detail = toUserError(error, message)
  return {
    ...detail,
    message: relayErrorMessages[detail.code] ?? (
      detail.status === 404 ? message : detail.status === 429 ? '操作过于频繁，请稍后重试。' : detail.message
    ),
  }
}

export function relayHttpsUrl(value?: string | null, expectedOrigin?: string) {
  if (!value) return undefined
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password && (!expectedOrigin || url.origin === expectedOrigin)
      ? url
      : undefined
  } catch {
    return undefined
  }
}

function request<T>(path: string, init: Parameters<typeof apiFetch>[1] = {}) {
  return apiFetch(`/api/relay${path}`, { auth: true, cache: 'no-store', timeoutMs: 15_000, ...init }) as Promise<T>
}

function post<T>(path: string, data: object, init: Parameters<typeof apiFetch>[1] = {}) {
  return request<T>(path, { method: 'POST', body: JSON.stringify(data), ...init })
}

async function paged<T>(path: string, page: number, signal: AbortSignal, filters: Record<string, string> = {}) {
  const query = new URLSearchParams({ page: String(page), page_size: '20', ...filters })
  const data = await request<RelayPage<T>>(`${path}?${query}`, { signal })
  if (!Array.isArray(data?.items) || !Number.isInteger(data.pages)) throw new Error('列表响应格式有误')
  return data
}

function overview(data: ComputeOverview) {
  if (typeof data?.linked !== 'boolean' || (data.linked && !Number.isFinite(data.balance))) throw new Error('算力总览数据暂不可用')
  return data
}

function checkoutOrder(order: RelayOrder, subscription = false) {
  if (!Number.isSafeInteger(order?.order_id) || order.order_id <= 0 || !order.status
    || !Number.isFinite(order.pay_amount)
    || (subscription ? order.order_type !== 'subscription' || !Number.isSafeInteger(order.plan_id)
      : order.order_type === 'subscription' || !Number.isFinite(order.credit_amount))) throw new Error('订单响应格式有误，请在我的订单核对')
  return order
}

export const fetchComputeOverview = async (signal?: AbortSignal) => overview(await request<ComputeOverview>('/overview', { signal }))
export const openComputeAccount = async (signal?: AbortSignal) => overview(await post<ComputeOverview>('/account/open', {}, { signal }))
export const fetchRelayUsage = (page: number, signal: AbortSignal, filters: Record<string, string>) => paged<RelayUsage>('/usage', page, signal, filters)
export const fetchRelayOptions = (signal: AbortSignal) => request<RelayRechargeOptions>('/recharge/options', { signal })
export const fetchRelayOrders = (page: number, signal: AbortSignal) => paged<RelayOrder>('/recharge/orders', page, signal)
export const fetchRelayOrder = async (orderId: string, signal: AbortSignal) => checkoutOrder(await request<RelayOrder>(`/recharge/orders/${encodeURIComponent(orderId)}`, { signal }))
export async function fetchRelayCatalog(signal: AbortSignal) {
  const catalog = await request<RelayCatalog>('/subscription/plans', { signal })
  if (!Array.isArray(catalog?.plans) || typeof catalog.enabled !== 'boolean') throw new Error('套餐目录响应格式有误')
  return catalog
}
export async function fetchRelayEntitlements(signal: AbortSignal) {
  const response = await request<{ items: RelayEntitlement[] }>('/subscriptions', { signal })
  if (!Array.isArray(response?.items)) throw new Error('算力权益响应格式有误')
  return response.items
}
export const fetchSubscriptionOrders = (page: number, signal: AbortSignal) => paged<RelayOrder>('/subscription/orders', page, signal)
export const fetchSubscriptionOrder = async (id: string, signal: AbortSignal) =>
  checkoutOrder(await request<RelayOrder>(`/subscription/orders/${encodeURIComponent(id)}`, { signal }), true)
export const cancelSubscriptionOrder = async (id: string, signal: AbortSignal) =>
  checkoutOrder(await post<RelayOrder>(`/subscription/orders/${encodeURIComponent(id)}/cancel`, {}, { signal }), true)
export const createSubscriptionOrder = async (planId: number, channel: string, intent: string, signal: AbortSignal, expectedCents?: number) =>
  checkoutOrder(await post<RelayOrder>('/subscription/orders', { plan_id: planId, payment_type: channel, expected_amount_cents: expectedCents },
    { headers: { 'Idempotency-Key': intent }, signal }), true)
export const fetchRelayRedemptions = (page: number, signal: AbortSignal) => paged<RelayRedemption>('/redeem/history', page, signal)
export const redeemComputeCode = (code: string, signal: AbortSignal) => post<RelayRedemption>('/redeem', { code }, { signal })

export async function fetchRelayQuote(amountCents: number, paymentType: string, signal: AbortSignal) {
  const data = await post<RelayQuote>('/recharge/quote', { amount_cents: amountCents, payment_type: paymentType }, { signal })
  if (data?.amount_cents !== amountCents || data.pay_currency !== 'CNY' || !Number.isSafeInteger(data.pay_amount_cents)
    || data.pay_amount_cents < 0 || !Number.isFinite(data.credit_amount) || !Number.isFinite(data.bonus_amount)
    || (data.balance_unit !== 'USD' && data.balance_unit !== 'CNY')) {
    throw new Error('报价响应无效，请重新获取报价')
  }
  return data
}

export async function createRelayOrder(input: {
  amountCents: number
  paymentType: string
  openAccount: boolean
  idempotencyKey: string
}, signal: AbortSignal) {
  const order = await post<RelayOrder>('/recharge/orders', {
    amount_cents: input.amountCents,
    payment_type: input.paymentType,
    ...(input.openAccount ? { open_account: true } : {}),
  }, { headers: { 'Idempotency-Key': input.idempotencyKey }, signal })
  return checkoutOrder(order)
}

export const fetchRelayKeys = (page: number, signal: AbortSignal) => paged<RelayKey>('/keys', page, signal)
export async function fetchRelayModels(signal: AbortSignal) {
  const data = await request<{ items: RelayModel[] }>('/models', { signal })
  if (!Array.isArray(data?.items)) throw new Error('模型列表响应格式有误')
  return data.items
}
export const createRelayKey = (name: string, groupId: number, signal: AbortSignal) =>
  post<{ key: string }>('/keys', { name, group_id: groupId }, { signal })
export const deleteRelayKey = (id: RelayKey['id'], signal: AbortSignal) => request<unknown>(`/keys/${encodeURIComponent(id)}`, { method: 'DELETE', signal })
export const fetchRelayReferral = (signal: AbortSignal) => request<RelayReferral>('/referral', { signal, suppressAuthClear: true })

export async function approveRelayRequest(requestId: string, signal: AbortSignal) {
  const path = new URL('/api/relay/oidc/approve', window.location.origin)
  const data = await apiFetch(path.href, {
    auth: true,
    method: 'POST',
    credentials: 'same-origin',
    redirect: 'error',
    cache: 'no-store',
    timeoutMs: 15_000,
    body: JSON.stringify({ request_id: requestId }),
    signal,
  }) as { redirect_url?: string } | null
  const redirect = relayHttpsUrl(data?.redirect_url)
  if (!redirect || ![relaySite, 'https://ai.lychee-memoir.cn'].includes(redirect.origin)
    || redirect.pathname !== '/api/v1/auth/oauth/oidc/callback') throw new Error('授权返回地址有误，请重新发起授权')
  return redirect.href
}
