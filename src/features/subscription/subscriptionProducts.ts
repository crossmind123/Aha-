import type { LycheeProductsResponse } from '../../lib/paymentApi'

/** The subscription page omits the ¥1,000 preset; custom top-ups keep the server's limits. */
export function visibleTopUpProducts(products: LycheeProductsResponse | null) {
  return products?.fixed_products.filter((product) => product.amount_cents !== 100_000) ?? []
}

export function customLycheeMin(products: LycheeProductsResponse | null) {
  return Math.max(1, products?.custom_min_lychee ?? 100)
}

export function clampCustomLycheeAmount(value: number, products: LycheeProductsResponse | null) {
  const min = customLycheeMin(products)
  const max = products?.custom_max_lychee ?? Number.POSITIVE_INFINITY
  return Math.min(max, Math.max(min, Math.floor(value)))
}

/** Keep only a choice made by the user. Loading or invalidating products must not select a replacement. */
export function reconcileLycheeSelection(value: number, products: LycheeProductsResponse) {
  if (!Number.isFinite(value) || value <= 0) return 0
  const selectedProduct = products.fixed_products.find((product) => product.lychee_amount === value)
  if (selectedProduct) {
    return selectedProduct.purchasable && visibleTopUpProducts(products).includes(selectedProduct) ? value : 0
  }
  return clampCustomLycheeAmount(value, products)
}
