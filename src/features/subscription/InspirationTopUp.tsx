import { Check } from 'lucide-react'
import { AhaToast } from '../../AhaToast'
import type { LycheeProduct, LycheeProductsResponse } from '../../lib/paymentApi'
import { InspirationIcon, SubscriptionIcon } from './SubscriptionIcon'
import { visibleTopUpProducts } from './subscriptionProducts'

export function InspirationTopUp({ products, loading, payConfigured, customInput, selectedAmount, amountText, unavailableReason, onSelectProduct, onCustomInput, onPurchase }: {
  products: LycheeProductsResponse | null
  loading: boolean
  payConfigured: boolean
  customInput: string
  selectedAmount: number
  amountText: string
  unavailableReason: string
  onSelectProduct: (product: LycheeProduct) => void
  onCustomInput: (value: string) => void
  onPurchase: () => void
}) {
  const fixedProducts = visibleTopUpProducts(products)
  const min = Math.max(1, products?.custom_min_lychee ?? 100)
  const max = products?.custom_max_lychee
  const hasSelection = Boolean(customInput) || fixedProducts.some((product) => product.lychee_amount === selectedAmount && product.purchasable)
  const customAmount = Number(customInput)
  const customError = customInput && (customAmount < min || (max != null && customAmount > max))
    ? (max != null ? `请输入 ${min}–${max} 之间的整数` : `灵感数量不能少于 ${min}`)
    : ''
  return (
    <section className="membership-topup" aria-label="购买灵感" aria-busy={loading}>
      <header className="membership-topup-heading">
        <h2>给灵感充个值</h2>
        <p>充值灵感永久有效，不改变会员等级和到期时间。</p>
      </header>
      <div className="membership-topup-options" aria-label="充值档位">
        {fixedProducts.map((product) => {
          const selected = !customInput && selectedAmount === product.lychee_amount
          return (
            <button type="button" className={`membership-topup-option ${selected ? 'is-selected' : ''}`} key={product.product_id}
              aria-pressed={selected} disabled={!payConfigured || !product.purchasable} onClick={() => onSelectProduct(product)}>
              <span className="membership-topup-option-copy">
                <span className="membership-topup-option-heading">
                  <span className="membership-topup-option-name">{product.name.replace(/灵感|荔枝/g, '')}</span>
                </span>
                <span className="membership-topup-amount"><strong className="aha-inspiration-number">{product.lychee_amount.toLocaleString('zh-CN')}</strong><InspirationIcon /></span>
              </span>
              <span className="membership-topup-option-payment">
                <span className="membership-topup-price">{product.amount_text.replace(/荔枝/g, '灵感')}</span>
                <span className="membership-topup-check-slot">{selected ? <SubscriptionIcon icon={Check} size={15} motion="check" className="membership-topup-check" /> : null}</span>
              </span>
            </button>
          )
        })}
        {!fixedProducts.length ? <p className="membership-empty" role="status">{loading ? '正在读取充值档位…' : '暂无可用充值档位'}</p> : null}
      </div>
      <div className="membership-topup-checkout">
        {products?.custom_enabled ? (
          <label className="membership-topup-custom">
            <span>自定义数量</span>
            <span className="membership-topup-input-wrap">
              <input className="aha-inspiration-number" inputMode="numeric" value={customInput} placeholder={max ? `输入 ${min}–${max} 的整数` : `输入不少于 ${min} 的整数`}
                onChange={(event) => onCustomInput(event.currentTarget.value.replace(/\D/g, '').slice(0, 8))} />
              <InspirationIcon />
            </span>
          </label>
        ) : <p className="membership-topup-selection">{hasSelection ? <>已选择 <span className="aha-inspiration-number">{selectedAmount.toLocaleString('zh-CN')}</span> <InspirationIcon /></> : '请选择充值档位'}</p>}
        <div className="membership-topup-total"><span>应付金额</span><strong>{hasSelection ? amountText : '—'}</strong></div>
        <button type="button" className="membership-topup-buy" onClick={onPurchase} disabled={!payConfigured || !hasSelection || Boolean(unavailableReason) || Boolean(customError)}>
          {!hasSelection ? '请选择充值档位' : unavailableReason ? '不可购买' : <>购买 <InspirationIcon /></>}
        </button>
        {customError ? <AhaToast kind="error">{customError}</AhaToast> : null}
        {unavailableReason ? <p className="membership-topup-reason" role="status">{unavailableReason}</p> : null}
      </div>
    </section>
  )
}
