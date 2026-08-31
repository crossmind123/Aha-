import type { LycheeProduct, PaymentPlan } from './paymentApi'

const REVIEW_PLAN_DEFINITIONS = [
  { planId: 'FREE', name: '免费版', rank: 0, priceCents: 0, priceText: '¥0', introPriceCents: null, introPriceText: null, baseLychee: 1000 },
  { planId: 'STARTER', name: '轻量版', rank: 1, priceCents: 2900, priceText: '¥29', introPriceCents: 990, introPriceText: '¥9.9', baseLychee: 9000 },
  { planId: 'PRO', name: '进阶版', rank: 2, priceCents: 5900, priceText: '¥59', introPriceCents: 3900, introPriceText: '¥39', baseLychee: 18000 },
  { planId: 'ADVANCED', name: '旗舰版', rank: 3, priceCents: 17900, priceText: '¥179', introPriceCents: 8900, introPriceText: '¥89', baseLychee: 54000 },
] as const

export function createWechatReviewPlans(currentPlanId: string): PaymentPlan[] {
  return REVIEW_PLAN_DEFINITIONS.map((definition) => {
    const free = definition.planId === 'FREE'
    const introductory = !free && definition.introPriceCents !== null && definition.introPriceText !== null
    return {
      plan_id: definition.planId,
      name: definition.name,
      rank: definition.rank,
      price_cents: definition.priceCents,
      price_text: definition.priceText,
      intro_price_cents: definition.introPriceCents,
      intro_price_text: definition.introPriceText,
      intro_eligible: introductory,
      billing_type: free ? 'FREE' : 'AUTO_RENEW',
      auto_renew_configured: !free,
      base_grant_policy: free ? 'NEW_USER_FIRST_30_DAYS' : 'EACH_BILLING_CYCLE',
      base_lychee: definition.baseLychee,
      daily_reward: 200,
      cost_usd_quota: 0,
      enabled: true,
      current: definition.planId === currentPlanId,
      purchasable: !free,
      unavailable_reason: free ? '免费套餐无需购买' : null,
      quote: introductory ? {
        order_type: 'NEW_SUBSCRIPTION',
        amount_cents: definition.introPriceCents,
        amount_text: definition.introPriceText,
        grant_lychee_amount: definition.baseLychee,
        remaining_seconds: null,
        total_period_seconds: null,
      } : null,
    }
  })
}

export const WECHAT_REVIEW_LYCHEE_PRODUCTS: LycheeProduct[] = [
  {
    product_id: 'LYCHEE_3000',
    name: '永久灵感',
    lychee_amount: 3000,
    amount_cents: 1000,
    amount_text: '¥10',
    first_purchase_only: false,
    purchasable: true,
    unavailable_reason: null,
  },
  {
    product_id: 'LYCHEE_15000',
    name: '永久灵感',
    lychee_amount: 15000,
    amount_cents: 5000,
    amount_text: '¥50',
    first_purchase_only: false,
    purchasable: true,
    unavailable_reason: null,
  },
  {
    product_id: 'LYCHEE_30000',
    name: '永久灵感',
    lychee_amount: 30000,
    amount_cents: 9800,
    amount_text: '¥98',
    first_purchase_only: false,
    purchasable: true,
    unavailable_reason: null,
  },
]
