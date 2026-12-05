// One relay wallet unit has a displayed face value of one yuan. Checkout quotes specify the cash payment separately.
const yuan = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY', maximumFractionDigits: 2 })
const preciseYuan = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY', maximumFractionDigits: 10 })

export function relayMoney(value: number | null | undefined, unit = 'USD') {
  if (value == null || !Number.isFinite(value)) return '—'
  const currency = unit.toUpperCase()
  if (currency !== 'USD' && currency !== 'CNY') return '—'
  return preciseYuan.format(value)
}

export function relayPaidMoney(value: number | null | undefined, currency: string) {
  if (value == null || !Number.isFinite(value) || !/^[A-Z]{3}$/.test(currency)) return '—'
  if (currency === 'CNY') return yuan.format(value)
  return new Intl.NumberFormat('zh-CN', { style: 'currency', currency, currencyDisplay: 'code' }).format(value)
}
