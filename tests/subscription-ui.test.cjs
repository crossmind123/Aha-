const assert = require('node:assert/strict')
const test = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const { load } = require('cheerio')

function loadModule(filename) {
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8').replaceAll('import.meta.env', '({ DEV: false })'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText
  const module = { exports: {} }
  const requireLocal = (name) => {
    if (name.endsWith('.css')) return {}
    if (!name.startsWith('.')) return require(name)
    const target = path.resolve(path.dirname(filename), name)
    return loadModule(target + (fs.existsSync(target + '.ts') ? '.ts' : '.tsx'))
  }
  vm.runInNewContext(source, { module, exports: module.exports, require: requireLocal }, { filename })
  return module.exports
}

function loadComponent(name) {
  return loadModule(path.resolve(__dirname, '../src/features/subscription', name + '.tsx'))[name]
}

const MembershipPlans = loadComponent('MembershipPlans')
const InspirationTopUp = loadComponent('InspirationTopUp')
const noop = () => {}
const plan = (overrides) => ({ plan_id: 'STARTER', name: '进阶版', price_cents: 2990, base_lychee: 4000, daily_reward: 45, current: false, purchasable: true, unavailable_reason: null, ...overrides })
const plansProps = { plans: [], currentPlanId: 'FREE', payConfigured: true, loading: false, onSelect: noop }
const product = { product_id: 'NEWCOMER', name: '新人体验包', lychee_amount: 1000, amount_cents: 99, amount_text: '¥0.99', first_purchase_only: true, purchasable: true }
const topupProps = {
  products: { fixed_products: [product], custom_enabled: true, custom_min_lychee: 100, custom_max_lychee: 10000 },
  loading: false, payConfigured: true, customInput: '', selectedAmount: 1000, amountText: '¥0.99', unavailableReason: '',
  onSelectProduct: noop, onCustomInput: noop, onPurchase: noop,
}
const render = (Component, props) => load(renderToStaticMarkup(React.createElement(Component, props)))

test('membership comparison puts free first, excludes premium and displays live prices and grants', () => {
  const plans = [plan({ price_cents: 2888, base_lychee: 4321 }),
    plan({ plan_id: 'PRO', name: '高阶版' }), plan({ plan_id: 'ADVANCED', name: '旗舰版' }), plan({ plan_id: 'FLAGSHIP', name: '尊享版' }),
    plan({ plan_id: 'FREE', name: '免费版', price_cents: 0, base_lychee: 50, daily_reward: 10 })]
  const $ = render(MembershipPlans, { ...plansProps, plans })
  assert.equal($('.membership-plan').length, 4)
  assert.deepEqual($('h2').map((_, element) => $(element).text()).get(), ['免费版', '进阶版', '高阶版', '旗舰版'])
  assert.equal($('.membership-plan-price strong').eq(1).text(), '¥28.88')
  assert.equal($('.membership-plan-grant strong').eq(1).text(), '4,321')
  assert.equal($('.is-recommended').length, 1)
  assert.equal(plans[0].plan_id, 'STARTER', 'display sorting must not mutate API data')
})

test('free membership is informational and never offers a paid order', () => {
  const plans = [plan({ plan_id: 'FREE', name: '免费版', price_cents: 0, base_lychee: 50, daily_reward: 10, purchasable: true })]
  const $ = render(MembershipPlans, { ...plansProps, plans })
  assert.equal($('.membership-plan-select').is(':disabled'), true)
  assert.equal($('.membership-plan-select').text(), '当前方案')
  assert.equal($('.membership-plan-price').text(), '¥0长期有效')
  assert.equal($('.membership-plan-grant small').text(), '基础额度')
  const paidUser = render(MembershipPlans, { ...plansProps, plans, currentPlanId: 'PRO' })
  assert.equal(paidUser('.membership-plan-select').text(), '免费方案')
  assert.equal(paidUser('.membership-plan-select').is(':disabled'), true)
})

test('current and unavailable memberships preserve repurchase and server restrictions', () => {
  const plans = [plan({ purchasable: false, unavailable_reason: '当前会员不可降级' }), plan({ plan_id: 'PRO', name: '高阶版', current: true })]
  const $ = render(MembershipPlans, { ...plansProps, plans, currentPlanId: 'PRO' })
  assert.equal($('.membership-plan-select').first().is(':disabled'), true)
  assert.equal($('.membership-plan-reason').text(), '当前会员不可降级')
  assert.equal($('.membership-plan-select').last().text(), '再次购买')
  assert.equal($('.is-recommended').length, 0)
  const offline = render(MembershipPlans, { ...plansProps, plans, payConfigured: false })
  assert.equal(offline('.membership-plan-select:disabled').length, 2)
})

test('fixed topups can still be bought when custom recharge is disabled', () => {
  const $ = render(InspirationTopUp, { ...topupProps, products: { ...topupProps.products, custom_enabled: false } })
  assert.equal($('input').length, 0)
  assert.equal($('.membership-topup-option[aria-pressed="true"]').length, 1)
  assert.equal($('.membership-topup-total strong').text(), '¥0.99')
  assert.equal($('.membership-topup-buy').is(':disabled'), false)
  assert.equal($('.membership-topup-badge').length, 0)
})

test('unavailable newcomer package cannot be selected or purchased', () => {
  const $ = render(InspirationTopUp, { ...topupProps,
    products: { ...topupProps.products, fixed_products: [{ ...product, purchasable: false, unavailable_reason: '已购买过新人体验包' }] },
    unavailableReason: '已购买过新人体验包',
  })
  assert.equal($('.membership-topup-option').is(':disabled'), true)
  assert.equal($('.membership-topup-buy').is(':disabled'), true)
  assert.match($('.membership-topup-reason').first().text(), /已购买过/)
})

test('out of range custom quantities cannot proceed with a mismatched order amount', () => {
  for (const value of ['0', '99', '10001']) {
    const $ = render(InspirationTopUp, { ...topupProps, customInput: value })
    assert.equal($('.membership-topup-buy').is(':disabled'), true, value)
    assert.equal($('.membership-topup-reason').length, 0, 'validation is presented in the global error layer')
  }
  const valid = render(InspirationTopUp, { ...topupProps, customInput: '300', selectedAmount: 300 })
  assert.equal(valid('.membership-topup-buy').is(':disabled'), false)
})

test('empty recharge data gives a settled empty state and no purchasable selection', () => {
  const $ = render(InspirationTopUp, { ...topupProps, products: null, selectedAmount: 0 })
  assert.equal($('.membership-empty').text(), '暂无可用充值档位')
  assert.equal($('.membership-topup-buy').is(':disabled'), true)
  assert.equal($('.membership-topup-total strong').text(), '—')
})

test('the 1000 yuan preset is removed while the 1000-credit newcomer package remains', () => {
  const expensive = { ...product, product_id: 'LYCHEE_100000', name: '永久灵感', lychee_amount: 100000, amount_cents: 100000, amount_text: '¥1000', first_purchase_only: false }
  const products = { ...topupProps.products, fixed_products: [product, expensive] }
  const $ = render(InspirationTopUp, { ...topupProps, products })
  assert.equal($('.membership-topup-option').length, 1)
  assert.equal($('.membership-topup-option-name').text(), '新人体验包')
  assert.equal($('.membership-topup-price').text(), '¥0.99')
  assert.equal(products.fixed_products.length, 2, 'display filtering must not mutate server data')

  const staleSelection = render(InspirationTopUp, { ...topupProps, products, selectedAmount: 100000, amountText: '¥1000' })
  assert.equal(staleSelection('.membership-topup-buy').is(':disabled'), true)
  assert.equal(staleSelection('.membership-topup-total strong').text(), '—')
})

test('loading products does not choose a package and unavailable choices clear without replacement', () => {
  const { reconcileLycheeSelection } = loadModule(path.resolve(__dirname, '../src/features/subscription/subscriptionProducts.ts'))
  const other = { ...product, product_id: 'LYCHEE_100', name: '永久灵感', lychee_amount: 100, amount_cents: 100, first_purchase_only: false }
  const products = { ...topupProps.products, fixed_products: [product, other] }
  assert.equal(reconcileLycheeSelection(0, products), 0)
  assert.equal(reconcileLycheeSelection(100, products), 100)
  const unavailable = { ...products, fixed_products: [{ ...product, purchasable: false }, other] }
  assert.equal(reconcileLycheeSelection(1000, unavailable), 0)
  assert.equal(reconcileLycheeSelection(0, unavailable), 0)

  const $ = render(InspirationTopUp, { ...topupProps, products, selectedAmount: 0 })
  assert.equal($('.membership-topup-option[aria-pressed="true"]').length, 0)
  assert.equal($('.membership-topup-total strong').text(), '—')
  assert.equal($('.membership-topup-buy').is(':disabled'), true)
  assert.equal($('.membership-topup-buy').text(), '请选择充值档位')
})

test('topup units use the inspiration asset and limit copy does not add a row to disabled cards', () => {
  const $ = render(InspirationTopUp, { ...topupProps, selectedAmount: 0,
    products: { ...topupProps.products, fixed_products: [{ ...product, purchasable: false, unavailable_reason: '每位用户限购一次' }] },
  })
  assert.equal($('.membership-topup-option').is(':disabled'), true)
  assert.equal($('.membership-topup-option').text().includes('限购'), false)
  assert.equal($('.membership-topup-option .membership-topup-reason').length, 0)
  assert.equal($('.membership-topup-amount strong.aha-inspiration-number').text(), '1,000')
  assert.equal($('.membership-topup-amount img').attr('src'), '/inspiration.svg')
  assert.equal($('.membership-topup-amount [aria-label="灵感"]').length, 1)
  assert.equal($('.membership-topup-amount').text(), '1,000')
})
