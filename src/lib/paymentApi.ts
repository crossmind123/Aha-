import { apiFetch } from './api'

export type PayChannel = 'H5' | 'NATIVE'

export type PaymentOrderStatus =
  | 'CREATED'
  | 'PREPAY'
  | 'PAID'
  | 'CLOSED'
  | 'FAILED'
  | 'ABNORMAL'
  | (string & {})

export type PaymentProductType = 'MEMBERSHIP' | 'LYCHEE_TOPUP' | (string & {})

export type PaymentOrderType =
  | 'NEW_SUBSCRIPTION'
  | 'RENEWAL'
  | 'UPGRADE'
  | 'UPGRADE_RENEWAL'
  | 'UPGRADE_PRORATED'
  | 'LYCHEE_TOPUP'
  | (string & {})

export type PaymentMembership = {
  plan_id: string
  name: string
  rank: number
  active: boolean
  started_at: string | null
  expires_at: string | null
  daily_reward_amount: number
}

export type PaymentPlanQuote = {
  order_type: PaymentOrderType
  orderType?: PaymentOrderType
  amount_cents: number
  amountCents?: number
  amount_text: string
  amountText?: string
  grant_lychee_amount: number
  grantLycheeAmount?: number
  remaining_seconds: number | null
  remainingSeconds?: number | null
  total_period_seconds: number | null
  totalPeriodSeconds?: number | null
}

export type PaymentPlan = {
  plan_id: string
  name: string
  rank: number
  price_cents: number
  price_text: string
  intro_price_cents: number | null
  intro_price_text: string | null
  intro_eligible: boolean
  billing_type: string
  auto_renew_configured: boolean
  base_grant_policy: string
  base_lychee: number
  daily_reward: number
  cost_usd_quota: number
  enabled: boolean
  current: boolean
  purchasable: boolean
  unavailable_reason: string | null
  quote: PaymentPlanQuote | null
}

export type PaymentPlansResponse = {
  membership: PaymentMembership
  lychee_count: number
  wechat_pay_configured: boolean
  plans: PaymentPlan[]
}

export type LycheeProduct = {
  product_id: string
  name: string
  lychee_amount: number
  amount_cents: number
  amount_text: string
  first_purchase_only: boolean
  purchasable: boolean
  unavailable_reason: string | null
}

export type LycheeProductsResponse = {
  exchange_rate_text: string
  cent_per_lychee: number
  fixed_products: LycheeProduct[]
  custom_enabled: boolean
  custom_min_lychee: number
  custom_max_lychee: number | null
}

export type PaymentOrder = {
  order_id: string
  out_trade_no: string
  product_type: PaymentProductType
  plan_id: string | null
  plan_name: string | null
  order_type: PaymentOrderType
  pay_channel: PayChannel
  status: PaymentOrderStatus
  amount_cents: number
  amount_text: string
  lychee_amount: number | null
  grant_lychee_amount: number | null
  daily_reward_amount: number
  membership_started_at: string | null
  membership_expires_at: string | null
  expires_at: string | null
  paid_at: string | null
  h5_url: string | null
  code_url: string | null
  message: string | null
}

export type WechatSubscriptionStatus =
  | 'NONE'
  | 'SIGNING'
  | 'PENDING_ACTIVATION'
  | 'ACTIVE'
  | 'CANCEL_AT_PERIOD_END'
  | 'CANCELED'
  | 'EXPIRED'
  | 'FAILED'
  | (string & {})

export type WechatSubscription = {
  subscription_id: string | null
  plan_id: string | null
  plan_name: string | null
  status: WechatSubscriptionStatus
  auto_renew: boolean
  introductory: boolean
  amount_cents: number
  amount_text: string
  current_period_start: string | null
  current_period_end: string | null
  next_plan_id: string | null
  next_plan_name: string | null
  h5_url: string | null
  code_url: string | null
  sign_url: string | null
  message: string | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function cleanText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function cleanNumber(value: unknown, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function cleanBoolean(value: unknown, fallback = false) {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    if (normalized === 'true' || normalized === '1') return true
    if (normalized === 'false' || normalized === '0' || normalized === '') return false
  }
  return fallback
}

function paymentText(record: Record<string, unknown>, camelKey: string, snakeKey: string, fallback = '') {
  return cleanText(record[camelKey] ?? record[snakeKey]) || fallback
}

function paymentNumber(record: Record<string, unknown>, camelKey: string, snakeKey: string, fallback = 0) {
  return cleanNumber(record[camelKey] ?? record[snakeKey], fallback)
}

function paymentNullableNumber(record: Record<string, unknown>, camelKey: string, snakeKey: string) {
  const value = record[camelKey] ?? record[snakeKey]
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function paymentNullableText(record: Record<string, unknown>, camelKey: string, snakeKey: string) {
  return cleanText(record[camelKey] ?? record[snakeKey]) || null
}

function paymentBoolean(record: Record<string, unknown>, camelKey: string, snakeKey: string, fallback = false) {
  return cleanBoolean(record[camelKey] ?? record[snakeKey], fallback)
}

function mapPaymentMembership(value: unknown): PaymentMembership {
  const record = isRecord(value) ? value : {}
  return {
    plan_id: paymentText(record, 'planId', 'plan_id', 'FREE'),
    name: paymentText(record, 'name', 'name', '免费版'),
    rank: paymentNumber(record, 'rank', 'rank'),
    active: paymentBoolean(record, 'active', 'active'),
    started_at: paymentNullableText(record, 'startedAt', 'started_at'),
    expires_at: paymentNullableText(record, 'expiresAt', 'expires_at'),
    daily_reward_amount: paymentNumber(record, 'dailyRewardAmount', 'daily_reward_amount'),
  }
}

function mapPaymentPlan(value: unknown): PaymentPlan | null {
  if (!isRecord(value)) return null
  const planId = paymentText(value, 'planId', 'plan_id')
  if (!planId) return null
  const quoteRecord = isRecord(value.quote) ? value.quote : null
  const priceCents = paymentNumber(value, 'priceCents', 'price_cents')
  return {
    plan_id: planId,
    name: paymentText(value, 'name', 'name', planId),
    rank: paymentNumber(value, 'rank', 'rank'),
    price_cents: priceCents,
    price_text: paymentText(value, 'priceText', 'price_text', `¥${priceCents / 100}`),
    intro_price_cents: paymentNullableNumber(value, 'introPriceCents', 'intro_price_cents'),
    intro_price_text: paymentNullableText(value, 'introPriceText', 'intro_price_text'),
    intro_eligible: paymentBoolean(value, 'introEligible', 'intro_eligible'),
    billing_type: paymentText(value, 'billingType', 'billing_type'),
    auto_renew_configured: paymentBoolean(value, 'autoRenewConfigured', 'auto_renew_configured'),
    base_grant_policy: paymentText(value, 'baseGrantPolicy', 'base_grant_policy'),
    base_lychee: paymentNumber(value, 'baseLychee', 'base_lychee'),
    daily_reward: paymentNumber(value, 'dailyReward', 'daily_reward'),
    cost_usd_quota: paymentNumber(value, 'costUsdQuota', 'cost_usd_quota'),
    enabled: paymentBoolean(value, 'enabled', 'enabled', true),
    current: paymentBoolean(value, 'current', 'current'),
    purchasable: paymentBoolean(value, 'purchasable', 'purchasable'),
    unavailable_reason: paymentNullableText(value, 'unavailableReason', 'unavailable_reason'),
    quote: quoteRecord ? {
      order_type: paymentText(quoteRecord, 'orderType', 'order_type') as PaymentOrderType,
      amount_cents: paymentNumber(quoteRecord, 'amountCents', 'amount_cents', priceCents),
      amount_text: paymentText(quoteRecord, 'amountText', 'amount_text'),
      grant_lychee_amount: paymentNumber(quoteRecord, 'grantLycheeAmount', 'grant_lychee_amount'),
      remaining_seconds: paymentNullableNumber(quoteRecord, 'remainingSeconds', 'remaining_seconds'),
      total_period_seconds: paymentNullableNumber(quoteRecord, 'totalPeriodSeconds', 'total_period_seconds'),
    } : null,
  }
}

function mapLycheeProduct(value: unknown): LycheeProduct | null {
  if (!isRecord(value)) return null
  const lycheeAmount = paymentNumber(value, 'lycheeAmount', 'lychee_amount')
  const inferredProductId = [3000, 15000, 30000].includes(lycheeAmount) ? `LYCHEE_${lycheeAmount}` : ''
  const productId = paymentText(value, 'productId', 'product_id', inferredProductId)
  if (!['LYCHEE_3000', 'LYCHEE_15000', 'LYCHEE_30000'].includes(productId)) return null
  return {
    product_id: productId,
    name: paymentText(value, 'name', 'name', `${lycheeAmount} 灵感`),
    lychee_amount: lycheeAmount,
    amount_cents: paymentNumber(value, 'amountCents', 'amount_cents'),
    amount_text: paymentText(value, 'amountText', 'amount_text'),
    first_purchase_only: paymentBoolean(value, 'firstPurchaseOnly', 'first_purchase_only'),
    purchasable: paymentBoolean(value, 'purchasable', 'purchasable'),
    unavailable_reason: paymentNullableText(value, 'unavailableReason', 'unavailable_reason'),
  }
}

function mapPaymentOrder(value: unknown): PaymentOrder {
  const record = isRecord(value) ? value : {}
  return {
    order_id: paymentText(record, 'orderId', 'order_id'),
    out_trade_no: paymentText(record, 'outTradeNo', 'out_trade_no'),
    product_type: paymentText(record, 'productType', 'product_type') as PaymentProductType,
    plan_id: paymentNullableText(record, 'planId', 'plan_id'),
    plan_name: paymentNullableText(record, 'planName', 'plan_name'),
    order_type: paymentText(record, 'orderType', 'order_type') as PaymentOrderType,
    pay_channel: paymentText(record, 'payChannel', 'pay_channel') as PayChannel,
    status: paymentText(record, 'status', 'status') as PaymentOrderStatus,
    amount_cents: paymentNumber(record, 'amountCents', 'amount_cents'),
    amount_text: paymentText(record, 'amountText', 'amount_text'),
    lychee_amount: paymentNullableNumber(record, 'lycheeAmount', 'lychee_amount'),
    grant_lychee_amount: paymentNullableNumber(record, 'grantLycheeAmount', 'grant_lychee_amount'),
    daily_reward_amount: paymentNumber(record, 'dailyRewardAmount', 'daily_reward_amount'),
    membership_started_at: paymentNullableText(record, 'membershipStartedAt', 'membership_started_at'),
    membership_expires_at: paymentNullableText(record, 'membershipExpiresAt', 'membership_expires_at'),
    expires_at: paymentNullableText(record, 'expiresAt', 'expires_at'),
    paid_at: paymentNullableText(record, 'paidAt', 'paid_at'),
    h5_url: paymentNullableText(record, 'h5Url', 'h5_url'),
    code_url: paymentNullableText(record, 'codeUrl', 'code_url'),
    message: paymentNullableText(record, 'message', 'message'),
  }
}

function mapWechatSubscription(value: unknown): WechatSubscription {
  const record = isRecord(value) ? value : {}
  const nextPlanValue = record.nextPlan ?? record.next_plan
  const nextPlanRecord = isRecord(nextPlanValue) ? nextPlanValue : {}
  return {
    subscription_id: paymentNullableText(record, 'subscriptionId', 'subscription_id'),
    plan_id: paymentNullableText(record, 'planId', 'plan_id'),
    plan_name: paymentNullableText(record, 'planName', 'plan_name'),
    status: paymentText(record, 'status', 'status', 'NONE') as WechatSubscriptionStatus,
    auto_renew: paymentBoolean(record, 'autoRenew', 'auto_renew'),
    introductory: paymentBoolean(record, 'introductory', 'introductory'),
    amount_cents: paymentNumber(record, 'amountCents', 'amount_cents'),
    amount_text: paymentText(record, 'amountText', 'amount_text'),
    current_period_start: paymentNullableText(record, 'currentPeriodStart', 'current_period_start'),
    current_period_end: paymentNullableText(record, 'currentPeriodEnd', 'current_period_end'),
    next_plan_id: paymentNullableText(record, 'nextPlanId', 'next_plan_id')
      ?? paymentNullableText(nextPlanRecord, 'planId', 'plan_id'),
    next_plan_name: paymentNullableText(record, 'nextPlanName', 'next_plan_name')
      ?? paymentNullableText(nextPlanRecord, 'name', 'name'),
    h5_url: paymentNullableText(record, 'h5Url', 'h5_url'),
    code_url: paymentNullableText(record, 'codeUrl', 'code_url'),
    sign_url: paymentNullableText(record, 'signUrl', 'sign_url'),
    message: paymentNullableText(record, 'message', 'message'),
  }
}

export async function fetchPaymentPlans(): Promise<PaymentPlansResponse> {
  const value = await apiFetch('/api/pay/plans', { cache: 'no-store' })
  const record = isRecord(value) ? value : {}
  const plans = Array.isArray(record.plans) ? record.plans.map(mapPaymentPlan).filter((plan): plan is PaymentPlan => Boolean(plan)) : []
  return {
    membership: mapPaymentMembership(record.membership),
    lychee_count: paymentNumber(record, 'lycheeCount', 'lychee_count'),
    wechat_pay_configured: paymentBoolean(record, 'wechatPayConfigured', 'wechat_pay_configured'),
    plans,
  }
}

export async function fetchLycheeProducts(): Promise<LycheeProductsResponse> {
  const value = await apiFetch('/api/pay/lychee-products', { cache: 'no-store' })
  const record = isRecord(value) ? value : {}
  const productsValue = record.fixedProducts ?? record.fixed_products
  const fixedProducts = Array.isArray(productsValue)
    ? productsValue.map(mapLycheeProduct).filter((product): product is LycheeProduct => Boolean(product))
    : []
  return {
    exchange_rate_text: paymentText(record, 'exchangeRateText', 'exchange_rate_text'),
    cent_per_lychee: paymentNumber(record, 'centPerLychee', 'cent_per_lychee', 1),
    fixed_products: fixedProducts,
    custom_enabled: paymentBoolean(record, 'customEnabled', 'custom_enabled'),
    custom_min_lychee: paymentNumber(record, 'customMinLychee', 'custom_min_lychee', 1),
    custom_max_lychee: paymentNullableNumber(record, 'customMaxLychee', 'custom_max_lychee'),
  }
}

export async function createMembershipPaymentOrder(planId: string, payChannel: PayChannel): Promise<PaymentOrder> {
  const value = await apiFetch('/api/pay/orders', {
    method: 'POST',
    cache: 'no-store',
    body: JSON.stringify({ plan_id: planId, pay_channel: payChannel }),
  })
  return mapPaymentOrder(value)
}

export async function createLycheePaymentOrder(productId: string, payChannel: PayChannel): Promise<PaymentOrder> {
  const value = await apiFetch('/api/pay/lychee-orders', {
    method: 'POST',
    cache: 'no-store',
    body: JSON.stringify({ productId, payChannel }),
  })
  return mapPaymentOrder(value)
}

export async function createWechatSubscription(planId: string, payChannel: PayChannel): Promise<WechatSubscription> {
  const value = await apiFetch('/api/pay/wechat/subscriptions', {
    method: 'POST',
    cache: 'no-store',
    body: JSON.stringify({ planId, payChannel }),
  })
  return mapWechatSubscription(value)
}

export async function fetchCurrentWechatSubscription(): Promise<WechatSubscription> {
  return mapWechatSubscription(await apiFetch('/api/pay/wechat/subscriptions/current', { cache: 'no-store' }))
}

export async function changeWechatSubscriptionNextPlan(planId: string): Promise<WechatSubscription> {
  const value = await apiFetch('/api/pay/wechat/subscriptions/current/next-plan', {
    method: 'PATCH',
    cache: 'no-store',
    body: JSON.stringify({ planId }),
  })
  return mapWechatSubscription(value)
}

export async function cancelCurrentWechatSubscription(): Promise<WechatSubscription> {
  const value = await apiFetch('/api/pay/wechat/subscriptions/current', {
    method: 'DELETE',
    cache: 'no-store',
  })
  return mapWechatSubscription(value)
}

export async function fetchPaymentOrder(orderId: string): Promise<PaymentOrder> {
  return mapPaymentOrder(await apiFetch(`/api/pay/orders/${encodeURIComponent(orderId)}`, { cache: 'no-store' }))
}

export async function closePaymentOrder(orderId: string): Promise<PaymentOrder> {
  const value = await apiFetch(`/api/pay/orders/${encodeURIComponent(orderId)}/close`, {
    method: 'POST',
    cache: 'no-store',
  })
  return mapPaymentOrder(value)
}
