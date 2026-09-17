import type { PaymentPlan } from '../../lib/paymentApi'
import { InspirationIcon } from './SubscriptionIcon'

function planTagline(planId: string) {
  const taglines: Record<string, string> = {
    FREE: '轻松探索 Aha 社区作品',
    STARTER: '轻量体验与日常创作',
    PRO: '持续创作更多小作品',
    ADVANCED: '深度体验应用创作',
  }
  return taglines[planId.toUpperCase()] ?? '按你的创作节奏补充额度'
}

export function MembershipPlans({ plans, currentPlanId, payConfigured, loading, onSelect }: {
  plans: PaymentPlan[]
  currentPlanId: string
  payConfigured: boolean
  loading: boolean
  onSelect: (plan: PaymentPlan) => void
}) {
  const visiblePlans = plans
    .filter((plan) => plan.plan_id.toUpperCase() !== 'FLAGSHIP')
    .sort((a, b) => Number(b.plan_id.toUpperCase() === 'FREE') - Number(a.plan_id.toUpperCase() === 'FREE'))

  return (
    <div className="membership-plan-grid" aria-label="选择会员套餐" aria-busy={loading}>
      {visiblePlans.length ? visiblePlans.map((plan) => {
        const isFree = plan.plan_id.toUpperCase() === 'FREE'
        const current = plan.current || plan.plan_id === currentPlanId
        const recommended = plan.plan_id === 'PRO' && currentPlanId !== 'PRO'
        const price = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 }).format(plan.price_cents / 100)
        return (
          <article className={`membership-plan ${recommended ? 'is-recommended' : ''}`} key={plan.plan_id}>
            <header className="membership-plan-heading">
              <h2>{plan.name}</h2>
              {current ? <span className="membership-plan-badge is-current">当前会员</span> : recommended ? <span className="membership-plan-badge">推荐</span> : null}
            </header>
            <p className="membership-plan-description">{planTagline(plan.plan_id)}</p>
            <div className="membership-plan-price">
              <strong><small>¥</small>{price}</strong><span>{isFree ? '长期有效' : '/30天'}</span>
            </div>
            <div className="membership-plan-benefits">
              <div className="membership-plan-grant">
                <strong className="aha-inspiration-number">{plan.base_lychee.toLocaleString('zh-CN')}</strong><InspirationIcon />
                <small>{isFree ? '基础额度' : '购买后发放'}</small>
              </div>
              <dl><div><dt>每日登录奖励</dt><dd><span className="aha-inspiration-number">+{plan.daily_reward.toLocaleString('zh-CN')}</span><InspirationIcon size={14} /></dd></div></dl>
            </div>
            {!isFree && plan.unavailable_reason ? <p className="membership-plan-reason">{plan.unavailable_reason.replace(/荔枝/g, '灵感')}</p> : null}
            <button type="button" className="membership-plan-select" disabled={isFree || !payConfigured || !plan.purchasable} onClick={() => onSelect(plan)}>
              {isFree ? (current ? '当前方案' : '免费方案') : !plan.purchasable ? '暂不可购买' : current ? '再次购买' : `选择${plan.name}`}
            </button>
          </article>
        )
      }) : <p className="membership-empty" role="status">{loading ? '正在读取套餐…' : '暂无可用套餐'}</p>}
    </div>
  )
}
