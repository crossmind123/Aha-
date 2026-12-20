import { expect, test } from '@playwright/test'
import type { ViteDevServer } from 'vite'

let server: ViteDevServer | undefined
let base = process.env.AHA_E2E_BASE_URL || ''
test.use({ channel: process.env.AHA_TEST_CHROME || undefined })
test.beforeAll(async () => {
  if (base) return
  const { createServer } = await import('vite')
  server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
  await server.listen()
  base = server.resolvedUrls!.local[0].replace(/\/$/, '')
})
test.afterAll(async () => { await server?.close() })

test('Aha approval returns the browser to the registered relay that started the login', async ({ page }) => {
  const callback = '/api/v1/auth/oauth/oidc/callback?code=test-code&state=test-state'
  let destination = ''
  await page.addInitScript(() => localStorage.setItem('aha_access_token', 'fixture-token'))
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/v1/auth/oauth/oidc/callback') return route.fulfill({ contentType: 'text/html', body: 'Test callback' })
    const json = path === '/api/relay/oidc/approve' ? { redirect_url: destination }
      : path === '/api/users/me' || path === '/api/auth/me' ? { id: 703, nickname: '验收用户' } : {}
    await route.fulfill({ json })
  })
  for (const host of ['ai.lychee-memoir.cn', 'aiapi.aha-idea.com']) {
    destination = 'https://' + host + callback
    await page.goto(base + '/relay/authorize?request_id=' + 'A'.repeat(43))
    await page.getByRole('button', { name: '继续到 API 中转' }).click()
    await expect(page).toHaveURL(destination)
  }
})

test('separate funds, bound keys, ledger sources and recoverable checkout', async ({ page }) => {
  const created: number[] = []
  const attempts: string[] = []
  const groups = [
    { id: 31, type: 'wallet', name: '测试按量组', label: '按量钱包' },
    { id: 63, type: 'traffic_pack', name: '新人算力体验', label: '流量包' },
    { id: 87, type: 'token_plan', name: '包月算力', label: 'Token Plan' },
  ]
  const end = new Date(Date.now() + 6 * 86400_000).toISOString()
  const window = (limit: number, used: number) => ({ limit_points: limit, used_points: used, remaining_points: limit - used, resets_at: end })
  const list = (items: unknown[]) => ({ items, page: 1, page_size: 20, total: items.length, pages: 1 })
  let status = 'PENDING'
  let cancels = 0
  const order = () => ({ order_id: 1147, order_type: 'subscription', product_type: 'token_plan', plan_id: 101, group_id: 87,
    validity_days: 30, pay_currency: 'CNY', pay_amount: 99, status, expires_at: end, qr_code: 'weixin://test-order' })
  await page.addInitScript(() => { localStorage.setItem('aha_access_token', 'fixture-token') })
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname
    const method = route.request().method()
    let json: unknown = {}
    if (path === '/api/users/me' || path === '/api/auth/me') json = { id: 703, nickname: '验收用户' }
    if (path.endsWith('/relay/overview')) json = { linked: true, balance: 8.5, balance_unit: 'USD', recharge_enabled: true, redeem_enabled: true }
    if (path.endsWith('/subscription/plans')) json = { enabled: true, plans: groups.slice(1).map((g, i) => ({
      group_id: g.id, product_type: g.type, plan_id: 100 + i, name: g.name, pay_amount_cents: i ? 9900 : 500,
      rate_multiplier: i ? 0.8 : 0.9, pay_currency: 'CNY', validity_days: i ? 30 : 7, weekly_limit_usd: i ? null : 8.5,
      quota_points: i ? 198000 : 10000, model_allowlist: ['Aha-configured-model'], payment_methods: i ? ['wxpay'] : [],
      once_per_user: !i, purchase_state: i ? undefined : 'purchased',
    })) }
    if (path.endsWith('/relay/subscriptions')) json = { items: groups.slice(1).map((g, i) => ({
      id: i + 200, group_id: g.id, group_name: g.name, product_type: g.type, expires_at: end, status: 'active',
      weekly: i ? null : window(10000, 112), monthly: i ? window(198000, 1700) : null,
    })) }
    if (path.endsWith('/relay/models')) json = { items: groups.map((g) => ({ id: 'Aha-configured-model', group_id: g.id, group_name: g.name,
      group_type: g.type === 'wallet' ? 'standard' : 'subscription', product_type: g.type, status: 'available', rate_multiplier: 0.8, points_per_million: { input: 1800, output: 7200 } })) }
    if (path.endsWith('/relay/keys') && method === 'GET') json = list([{ id: 17, name: '工作台', group_id: 31, masked_key: 'sk-••••1234', status: 'active' },
      { id: 18, name: '旧项目', group_id: 31, masked_key: 'sk-••••5678', status: 'disabled' }])
    if (path.endsWith('/relay/keys') && method === 'POST') {
      created.push(route.request().postDataJSON().group_id)
      json = { key: 'fixture-ephemeral-key' }
    }
    if (path.endsWith('/relay/usage')) json = list(groups.map((g,i) => ({
      id: 10+i, model: 'Aha-configured-model', billing_source: g.type, billing_type: i ? 1 : 0, subscription_id: i ? 199+i : null,
      actual_cost: .00022304, charged_points: .2624, billing_group_name: g.name, created_at: end, input_tokens: 20, output_tokens: 1,
    })))
    if (path.endsWith('/subscription/orders') && method === 'POST') {
      attempts.push(route.request().headers()['idempotency-key'])
      if (attempts.length === 1) return route.fulfill({ status: 503, json: { message: '重试' } })
      json = order()
    }
    if (path.endsWith('/subscription/orders/1147')) json = order()
    if (path.endsWith('/subscription/orders/1147/cancel')) { cancels++; status = 'CANCELLED'; json = order() }
    if (path.endsWith('/subscription/orders') && method === 'GET') json = list([order()])
    if (path.endsWith('/recharge/orders')) json = list([])
    await route.fulfill({ json })
  })
  await page.goto(base + '/compute')
  const assets = page.getByRole('region', { name: '我的算力资产' })
  await expect(assets).toContainText('¥8.50')
  await expect(assets).toContainText('9,888 点')
  await expect(assets).toContainText('196,300 点')
  await assets.getByRole('button', { name: '查看流量包' }).click()
  await expect(page.getByRole('tab', { name: '算力套餐' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.relay-offer[data-source="token_plan"]')).toContainText('包月算力')
  await expect(page.locator('.relay-offer[data-source="traffic_pack"]')).toContainText('新人算力体验')
  await expect(page.getByText('已购买', { exact: true })).toBeVisible()
  await expect(page.locator('.relay-offer[data-source="traffic_pack"]')).toContainText('Aha-configured-model')
  await page.locator('.relay-entitlement[data-source="traffic_pack"]').getByRole('button', { name: '创建此权益的 Key' }).click()
  const shelf = page.getByRole('region', { name: '可用模型' })
  await expect(shelf.getByRole('article')).toHaveCount(1)
  await expect(shelf).toContainText('1,800 点')
  const funding = page.getByRole('radiogroup', { name: '扣费来源' })
  await expect(funding.getByRole('radio', { name: '流量包' })).toBeChecked()
  await expect(page.getByText('已启用', { exact: true })).toHaveAttribute('data-state', 'active')
  await expect(page.getByText('已停用', { exact: true })).toHaveAttribute('data-state', 'disabled')
  await expect(shelf.getByRole('combobox')).toHaveCount(0)
  for (const group of [groups[1], groups[0], groups[2]]) {
    await funding.getByRole('radio', { name: group.label }).click()
    await expect(page.getByRole('combobox', { name: '模型分组' })).toHaveCount(0)
    await page.getByLabel('密钥名称').fill('测试 Key')
    await page.getByRole('button', { name: '新建密钥', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: '关闭' }).click()
  }
  expect(created).toEqual([63, 31, 87])
  const nav = page.getByRole('navigation', { name: '社区算力功能' })
  await nav.getByRole('tab', { name: '使用记录' }).click()
  for (const label of ['按量钱包', '流量包', 'Token Plan']) await expect(page.getByRole('cell', { name: label, exact: false })).toBeVisible()
  await expect(page.getByRole('cell', { name: /<1 点/ })).toHaveCount(3)
  await nav.getByRole('tab', { name: '算力套餐' }).click()
  await expect(page.getByText('官方价 8 折', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '购买包月算力' }).click()
  const buy = page.getByRole('dialog').getByRole('button', { name: '生成支付订单' })
  await buy.click()
  await expect(page.getByRole('alert')).toBeVisible()
  await buy.click()
  await expect(page.getByRole('img', { name: '订单支付二维码' })).toBeVisible()
  await expect(page.getByRole('button', { name: '确认付款信息' })).toHaveCount(0)
  expect(attempts).toHaveLength(2)
  expect(attempts[0]).toBeTruthy()
  expect(attempts[1]).toBe(attempts[0])
  await page.goto(base + '/relay/subscription/result?order_id=1147')
  await expect(page.getByText('#1147', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '取消订单' }).click()
  await page.getByRole('button', { name: '保留订单' }).click()
  expect(cancels).toBe(0)
  await expect(page.getByRole('img', { name: '订单支付二维码' })).toBeVisible()
  await page.getByRole('button', { name: '取消订单' }).click()
  await page.getByRole('button', { name: '确认取消' }).click()
  await expect(page.getByText('已取消', { exact: true })).toBeVisible()
  expect(cancels).toBe(1)
  await expect(page.getByRole('img', { name: '订单支付二维码' })).toHaveCount(0)
  await page.getByRole('link', { name: '前往我的订单' }).click()
  await expect(page.getByRole('list', { name: '订单列表' })).toContainText('30 天')
  await expect(page.getByRole('button', { name: '查看详情，订单 1147' })).toBeVisible()
})

test('DeepSeek shows 1214 once in both dual-ID and 1214-only groups', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('aha_access_token', 'fixture-token'))
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    const current = 'deepseek-v4.1-flash-1214'
    const alias = 'deepseek-v4.1-flash-1017'
    const wallet = { group_id: 14, group_name: '钱包', product_type: 'wallet', rate_multiplier: 1 }
    let json: unknown = {}
    if (path === '/api/users/me' || path === '/api/auth/me') json = { id: 703, nickname: '验收用户' }
    if (path.endsWith('/relay/overview')) json = { linked: true, balance: 22, balance_unit: 'CNY' }
    if (path.endsWith('/relay/keys')) json = { items: [], pages: 1, page: 1, page_size: 20, total: 0 }
    if (path.endsWith('/relay/models')) json = { items: [
      { ...wallet, id: alias },
      { ...wallet, id: current, points_per_million: { input: 2000 } },
      { id: current, group_id: 41, group_name: 'Lite', product_type: 'token_plan', rate_multiplier: .8 },
    ] }
    await route.fulfill({ json })
  })
  await page.goto(base + '/compute#relay-keys')
  const catalog = page.getByRole('region', { name: '可用模型' })
  await expect(catalog.getByRole('heading', { name: 'DeepSeek V4.1 Flash 1214' })).toBeVisible()
  await expect(catalog.locator('code')).toHaveText('deepseek-v4.1-flash-1214')
  await expect(catalog.getByRole('row', { name: /^输入/ })).toContainText('2,000 点')
  await page.getByRole('radio', { name: 'Token Plan' }).click()
  await expect(catalog.locator('code')).toHaveText('deepseek-v4.1-flash-1214')
})

test('one group selection controls both Key billing and illustrated model prices', async ({ page }) => {
  const issued: number[] = []
  await page.addInitScript(() => localStorage.setItem('aha_access_token', 'fixture-token'))
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    let json: unknown = {}
    if (path === '/api/users/me' || path === '/api/auth/me') json = { id: 703, nickname: '验收用户' }
    if (path.endsWith('/relay/overview')) json = { linked: true, balance: 22, balance_unit: 'CNY', recharge_enabled: true }
    if (path.endsWith('/relay/models')) json = { items: [
      { group_id: 14, product_type: 'wallet', group_name: '钱包', rate_multiplier: .95, points: 1520 },
      { group_id: 28, product_type: 'token_plan', group_name: 'Lite', rate_multiplier: .9, points: 1440 },
      { group_id: 30, product_type: 'token_plan', group_name: 'Max', rate_multiplier: .8, points: 1280 },
    ].map((item) => ({ ...item, id: 'glm-5.3-flash', points_per_million: { input: item.points, output: item.points * 3.5, cached_input: item.points * .2875 } })) }
    if (path.endsWith('/relay/keys')) {
      if (route.request().method() === 'POST') { issued.push(route.request().postDataJSON().group_id); json = { key: 'fixture-one-time' } }
      else json = { items: [], pages: 1, page: 1, page_size: 20, total: 0 }
    }
    await route.fulfill({ json })
  })
  await page.goto(base + '/compute#relay-keys')
  const catalog = page.getByRole('region', { name: '可用模型' })
  await expect(catalog).toContainText('1,520 点')
  await expect(catalog.getByRole('row', { name: /命中缓存/ })).toContainText('¥0.2185')
  await expect(catalog.getByRole('row', { name: /^输入/ })).toContainText('¥0.76')
  await expect(catalog.getByRole('article')).toContainText('官方价 9.5 折')
  await catalog.locator('img').evaluate((el) => el.decode())
  await expect(catalog.getByRole('combobox')).toHaveCount(0)
  await page.getByRole('radio', { name: 'Token Plan' }).click()
  await expect(catalog).toContainText('1,440 点')
  await page.getByRole('combobox', { name: '模型分组' }).click()
  await page.getByRole('option', { name: 'Max' }).click()
  await expect(catalog).toContainText('1,280 点')
  await expect(catalog.getByRole('row', { name: /^输出/ })).toContainText('¥2.24')
  await expect(catalog.getByRole('article')).toContainText('官方价 8 折')
  await page.getByLabel('密钥名称').fill('部署测试')
  await page.getByRole('button', { name: '新建密钥' }).click()
  await expect(page.getByRole('dialog')).toContainText('fixture-one-time')
  expect(issued).toEqual([30])
})

test('dashboard renders before the bridge responds, revalidates a session snapshot and clears it on failure', async ({ page }) => {
  let balance = 18
  let fail = false
  let catalogReads = 0
  let reads = 0
  let release = () => {}
  const navigate = (path: string) => page.evaluate(path => {
    history.pushState({}, '', path)
    dispatchEvent(new PopStateEvent('popstate'))
  }, path)
  await page.addInitScript(() => localStorage.setItem('aha_access_token', 'fixture-token'))
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/relay/overview') {
      reads++
      await new Promise<void>(resolve => { release = resolve })
      if (fail) return route.fulfill({ status: 503, json: { message: '暂时不可用' } })
      return route.fulfill({ json: { linked: true, balance, balance_unit: 'CNY' } })
    }
    if (path.endsWith('/subscription/plans')) { catalogReads++; return route.fulfill({ json: { enabled: true, plans: [] } }) }
    const json = ['/api/users/me', '/api/auth/me'].includes(path) ? { id: 703, nickname: '测试用户' } : { items: [] }
    await route.fulfill({ json })
  })
  await page.goto(base + '/compute')
  const assets = page.getByRole('region', { name: '我的算力资产' })
  await expect(assets.getByRole('heading', { name: '钱包余额' })).toBeVisible()
  await expect(assets).not.toContainText('¥0.00')
  await expect.poll(() => reads).toBe(1)
  release()
  await expect(assets).toContainText('¥18.00')
  await expect.poll(() => catalogReads).toBe(1)
  async function revisit() {
    await navigate('/works')
    await expect(assets).toHaveCount(0)
    await navigate('/compute')
  }
  balance = 23
  await revisit()
  await expect(page.getByRole('status').filter({ hasText: '上次更新于' })).toBeVisible()
  await expect(assets).toContainText('¥18.00')
  await expect.poll(() => reads).toBe(2)
  release()
  await expect(assets).toContainText('¥23.00')
  await revisit()
  await expect.poll(() => reads).toBe(3)
  fail = true
  release()
  await expect(page.getByRole('button', { name: '刷新算力总览' })).toBeVisible()
  await expect(assets).toHaveCount(0)
  await page.getByRole('button', { name: '刷新算力总览' }).click()
  await expect(assets).toBeVisible()
  await expect(assets).not.toContainText('¥23.00')
  await expect.poll(() => reads).toBe(4)
  fail = false
  release()
  await expect(assets).toContainText('¥23.00')
})

test('wallet recharge uses one action, resumes the order and confirms a changed amount', async ({ page }) => {
  let fee = 0
  let quotes = 0
  let attempts = 0
  let status = 'PENDING'
  const keys: string[] = []
  const order = () => ({ order_id: 6003, order_type: 'balance', pay_amount: 5, credit_amount: 5, bonus_amount: 0,
    balance_unit: 'CNY', pay_currency: 'CNY', status, payment_type: 'wxpay', qr_code: 'weixin://test-topup',
    expires_at: new Date(Date.now() + 600_000).toISOString() })
  await page.addInitScript(() => localStorage.setItem('aha_access_token', 'fixture-token'))
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    let json: unknown = {}
    if (path === '/api/users/me' || path === '/api/auth/me') json = { id: 703, nickname: '验收用户' }
    if (path === '/api/site/config') json = { recharge_presets: [{ amount_cents: 500, badge: '体验包' }, { amount_cents: 2000 }] }
    if (path.endsWith('/relay/overview')) json = { linked: true, balance: 20, balance_unit: 'CNY', recharge_enabled: true }
    if (path.endsWith('/recharge/options')) json = { enabled: true, global_min: 1, global_max: 500,
      methods: { wxpay: { currency: 'CNY', payment_type: 'wxpay', single_min: 1, single_max: 500 } } }
    if (path.endsWith('/recharge/quote')) {
      quotes++
      const amount = route.request().postDataJSON().amount_cents
      json = { amount_cents: amount, pay_amount_cents: amount + fee, credit_amount: amount / 100, bonus_amount: 0, pay_currency: 'CNY', balance_unit: 'CNY' }
    }
    if (path.endsWith('/recharge/orders') && route.request().method() === 'POST') {
      attempts++
      keys.push(route.request().headers()['idempotency-key'])
      if (attempts === 1) return route.fulfill({ status: 503, json: { message: '暂时无法确认' } })
      json = order()
    }
    if (path.endsWith('/recharge/orders/6003')) json = order()
    await route.fulfill({ json })
  })
  await page.goto(base + '/compute#relay-recharge')
  await page.getByRole('radio', { name: '5 元', exact: true }).click()
  await expect(page.getByText(/体验包|获取充值报价/)).toHaveCount(0)
  await expect(page.locator('.relay-topup-total')).toContainText('¥5.00')
  await page.getByRole('button', { name: '立即充值' }).click()
  await page.getByRole('button', { name: '重试原订单' }).click()
  await expect(page.getByRole('img', { name: '订单支付二维码' })).toBeVisible()
  expect(quotes).toBe(1)
  expect(attempts).toBe(2)
  expect(keys[0]).toBeTruthy()
  expect(keys[0]).toBe(keys[1])
  await page.getByRole('button', { name: '返回充值' }).click()
  await page.getByRole('button', { name: '继续支付' }).click()
  await expect(page.getByRole('img', { name: '订单支付二维码' })).toBeVisible()
  status = 'COMPLETED'
  await page.reload()
  await expect(page.getByText('已到账', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '返回充值' }).click()
  fee = 10
  await page.getByRole('radio', { name: '20 元', exact: true }).click()
  await page.getByRole('button', { name: '立即充值' }).click()
  await expect(page.getByText(/本次应付 ¥20.10/)).toBeVisible()
  expect(attempts).toBe(2)
  await page.getByLabel('充值金额（元）').fill('0')
  await expect(page.getByRole('button', { name: '立即充值' })).toBeDisabled()
})

test('wallet purchase requires confirmation and submits the displayed price', async ({ page }) => {
  const submits: unknown[] = []
  let currentRate = .8
  await page.addInitScript(() => localStorage.setItem('aha_access_token', 'fixture-token'))
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    let json: unknown = {}
    if (path === '/api/users/me' || path === '/api/auth/me') json = { id: 714, nickname: '测试' }
    if (path.endsWith('/relay/overview')) json = { linked: true, balance: submits.length ? 15.1 : 25, balance_unit: 'CNY', recharge_enabled: true }
    if (path.endsWith('/subscription/plans')) json = { enabled: true, plans: [5, 9.9].map((price, i) => ({
      plan_id: 30 + i, group_id: 40 + i, product_type: 'traffic_pack', name: ['新人包', 'DeepSeek 体验包'][i],
      pay_amount_cents: price * 100, wallet_price_cents: price * 100, quota_points: price * 2000,
      pay_currency: 'CNY', validity_days: [7, 15][i], rate_multiplier: 1,
      model_allowlist: ['hy4', 'glm-5.2', 'deepseek-v4.1-flash-1214', 'deepseek-v4.1-flash-1017'],
      model_rates: { hy4: currentRate, 'glm-5.2': .9, 'deepseek-v4.1-flash-1214': .8, 'deepseek-v4.1-flash-1017': .8 }, payment_methods: ['wallet'],
    })) }
    if (path.endsWith('/relay/subscriptions')) json = { items: [] }
    if (path.endsWith('/subscription/orders') && route.request().method() === 'POST') {
      submits.push(route.request().postDataJSON())
      json = { order_id: 718, status: 'COMPLETED', order_type: 'subscription', plan_id: 31, product_type: 'traffic_pack', validity_days: 15, pay_amount: 9.9, pay_currency: 'CNY', payment_type: 'wallet' }
    }
    await route.fulfill({ json })
  })
  await page.goto(base + '/compute')
  await page.getByRole('button', { name: '查看流量包' }).click()
  const offer = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'DeepSeek 体验包' }) })
  await expect(offer.getByRole('listitem').filter({ hasText: 'Hy4' })).toContainText('8 折')
  const deepSeek = offer.getByRole('listitem').filter({ hasText: 'DeepSeek' })
  await expect(deepSeek).toHaveAttribute('title', 'deepseek-v4.1-flash-1214')
  await expect(deepSeek).toContainText('DeepSeek V4.1 Flash 1214')
  await expect(deepSeek.locator('strong')).toHaveText('8 折')
  await expect(offer).toContainText('19,800 点')
  await expect(page.getByRole('link', { name: /中转控制台|前往中转站/ })).toHaveCount(0)
  await offer.getByRole('button', { name: '购买DeepSeek 体验包' }).click()
  expect(submits).toHaveLength(0)
  const dialog = page.getByRole('dialog', { name: 'DeepSeek 体验包' })
  await expect(dialog).toContainText('¥25.00')
  await expect(dialog.getByRole('listitem').filter({ hasText: 'GLM-5.2' })).toContainText('9 折')
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(offer.getByRole('button', { name: '购买DeepSeek 体验包' })).toBeFocused()
  await page.keyboard.press('Enter')
  currentRate = .85
  await dialog.getByRole('button', { name: '确认用余额支付' }).click()
  await expect(page.getByText('套餐信息已更新，请查看最新价格和权益。')).toBeVisible()
  await expect(offer).toContainText('8.5 折')
  expect(submits).toHaveLength(0)
  await offer.getByRole('button', { name: '购买DeepSeek 体验包' }).click()
  await dialog.getByRole('button', { name: '确认用余额支付' }).click()
  await expect(page.getByText('权益已开通', { exact: true })).toBeVisible()
  expect(submits).toEqual([{ plan_id: 31, payment_type: 'wallet', expected_amount_cents: 990 }])
})

test('guest navigation supports a narrow screen, keyboard and reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(base + '/compute')
  const overview = page.getByRole('tab', { name: '我的算力' })
  await expect(overview).toHaveAttribute('aria-selected', 'true')
  await overview.focus()
  await page.keyboard.press('ArrowRight')
  const wallet = page.getByRole('tab', { name: '按量钱包' })
  await expect(wallet).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(wallet).toHaveAttribute('aria-selected', 'true')
  await expect(page).toHaveURL(/#relay-recharge$/)
  const panel = page.getByRole('tabpanel', { name: '按量钱包' })
  await expect(panel.getByRole('button', { name: '登录 Aha 账号' })).toBeVisible()
  expect(await panel.evaluate((el) => parseFloat(getComputedStyle(el).animationDuration))).toBeLessThan(.01)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await expect(page.locator('a[href*="aiapi.aha-idea.com/login"]')).toHaveCount(0)
})

test('order history merges both sources across pages and opens the original receipt', async ({ page }) => {
  const now = Date.now()
  const writes: string[] = []
  const reads: string[] = []
  let failSecondPage = true
  let settled = false
  const orders = Array.from({ length: 48 }, (_, i) => ({
    order_id: 8000 - i, order_type: i % 2 ? 'balance' : 'subscription', product_type: i % 2 ? 'wallet' : 'token_plan',
    plan_id: i % 2 ? undefined : 37, group_id: i % 2 ? undefined : 52, validity_days: i % 2 ? undefined : 30,
    pay_amount: i % 2 ? 25 : 49.9, credit_amount: i % 2 ? 25 : undefined, balance_unit: 'CNY', pay_currency: 'CNY',
    payment_type: 'wxpay', status: i === 0 || i === 2 ? 'PENDING' : 'COMPLETED',
    created_at: new Date(now - i * 60000).toISOString(), expires_at: new Date(now + (i === 2 ? -1 : 20) * 60000).toISOString(),
  }))
  await page.addInitScript(() => localStorage.setItem('aha_access_token', 'fixture-token'))
  await page.route('**/api/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    if (request.method() !== 'GET') writes.push(path)
    let json: unknown = {}
    if (['/api/users/me', '/api/auth/me'].includes(path)) json = { id: 705, nickname: '订单测试' }
    if (path.endsWith('/relay/overview')) json = { linked: true, balance: 50, balance_unit: 'CNY' }
    if (path.endsWith('/subscription/plans')) json = { enabled: true, plans: [{ plan_id: 37, group_id: 52, name: 'Token Plan Pro' }] }
    if (path.endsWith('/orders')) {
      const sub = path.includes('/subscription/')
      const num = Number(url.searchParams.get('page'))
      reads.push(`${sub ? 'plan' : 'wallet'}:${num}`)
      if (sub && num === 2 && failSecondPage) {
        failSecondPage = false
        return route.fulfill({ status: 503, json: { message: '暂时不可用' } })
      }
      const source = orders.filter((o) => o.order_type === (sub ? 'subscription' : 'balance'))
      json = { items: source.slice((num - 1) * 20, num * 20), page: num, pages: 2, page_size: 20, total: source.length }
    } else if (/\/orders\/\d+$/.test(path)) {
      const order = orders.find((o) => path.endsWith('/' + o.order_id))!
      json = { ...order, status: settled && order.order_id === 8000 ? 'COMPLETED' : order.status, qr_code: 'weixin://demo' }
    }
    await route.fulfill({ json })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(base + '/compute#relay-orders')
  const list = page.getByRole('list', { name: '订单列表' })
  const rows = list.getByRole('listitem')
  await expect(rows).toHaveCount(20)
  await expect(rows.nth(0)).toContainText('Token Plan Pro')
  await expect(rows.nth(1)).toContainText('钱包充值')
  await expect(rows.nth(2)).toContainText('付款时限已过')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(() => page.getByRole('tab', { name: '我的订单' }).evaluate((tab) => {
    const nav = tab.closest('nav')!.getBoundingClientRect()
    const rect = tab.getBoundingClientRect()
    return rect.left >= nav.left - 1 && rect.right <= nav.right + 1
  })).toBe(true)
  await page.getByRole('button', { name: '显示更多订单' }).click()
  await expect(page.getByText('套餐订单读取失败')).toBeVisible()
  await expect(rows).toHaveCount(20)
  await page.getByRole('button', { name: '重试', exact: true }).click()
  await expect(rows).toHaveCount(40)
  await expect(rows.last()).toContainText('#7961')
  expect(reads.filter((item) => item === 'wallet:2')).toHaveLength(1)
  await page.getByRole('button', { name: '显示更多订单' }).click()
  await expect(rows).toHaveCount(48)
  await expect(rows.last()).toContainText('#7953')
  const pay = page.getByRole('button', { name: '继续支付，订单 8000' })
  await pay.click()
  const dialog = page.getByRole('dialog', { name: '订单详情' })
  await expect(dialog.getByRole('img', { name: '订单支付二维码' })).toBeVisible()
  await expect(dialog).toContainText('¥49.90')
  settled = true
  await dialog.getByRole('button', { name: '刷新订单状态' }).click()
  await expect(dialog.getByText('权益已开通', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('img')).toHaveCount(0)
  await expect(dialog.getByText('付款截止', { exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: '查看详情，订单 8000' })).toBeFocused()
  await expect(rows.first()).toContainText('权益已开通')
  await page.getByRole('button', { name: '查看详情，订单 7998' }).click()
  await expect(dialog.getByText('付款时限已过')).toBeVisible()
  await expect(dialog.getByRole('img')).toHaveCount(0)
  await page.keyboard.press('Escape')
  const filter = page.getByRole('button', { name: '钱包充值', exact: true })
  await filter.click()
  await expect(filter).toBeFocused()
  await expect(rows.first()).toContainText('#7999')
  await expect(page).toHaveURL(/#relay-wallet-orders$/)
  await page.goto(base + '/compute#relay-subscription-orders')
  await expect(page.getByRole('button', { name: '套餐购买', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(writes.filter((path) => path.includes('/orders'))).toEqual([])
})

test('a changed checkout price needs confirmation and a paid cancellation follows the server', async ({ page }) => {
  let status = 'PENDING'
  let orderPosts = 0
  const plan = { plan_id: 12, group_id: 29, product_type: 'token_plan', name: 'Token Plan Pro', pay_currency: 'CNY',
    pay_amount_cents: 4990, wallet_price_cents: 4990, quota_points: 99800, rate_multiplier: .85, validity_days: 30, payment_methods: ['wxpay'] }
  const order = () => ({ order_type: 'subscription', order_id: 9088, plan_id: 12, group_id: 29, product_type: 'token_plan',
    pay_amount: 59.90, pay_currency: 'CNY', payment_type: 'wxpay', validity_days: 30, status,
    expires_at: new Date(Date.now() + 600000).toISOString(), qr_code: 'weixin://fixture' })
  await page.addInitScript(() => localStorage.setItem('aha_access_token', 'fixture-token'))
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    let json: unknown = {}
    if (['/api/users/me', '/api/auth/me'].includes(path)) json = { id: 705, nickname: '订单测试' }
    if (path.endsWith('/overview')) json = { linked: true, balance: 100, balance_unit: 'CNY' }
    if (path.endsWith('/subscription/plans')) json = { enabled: true, plans: [plan] }
    if (path.endsWith('/subscriptions')) json = { items: [] }
    if (path.endsWith('/subscription/orders') && route.request().method() === 'POST') { orderPosts++; json = order() }
    if (path.endsWith('/orders/9088/cancel')) { status = 'COMPLETED'; json = order() }
    if (path.endsWith('/orders/9088')) json = order()
    await route.fulfill({ json })
  })
  await page.goto(base + '/compute#relay-token_plan')
  await page.getByRole('button', { name: '购买Token Plan Pro' }).click()
  await page.getByRole('button', { name: '生成支付订单' }).click()
  await expect(page.getByText('¥59.90', { exact: true })).toBeVisible()
  await expect(page.getByRole('img', { name: '订单支付二维码' })).toHaveCount(0)
  await page.getByRole('button', { name: '确认付款信息' }).click()
  await expect(page.getByRole('img', { name: '订单支付二维码' })).toBeVisible()
  await page.getByRole('button', { name: '取消订单' }).click()
  await expect(page.getByRole('button', { name: '保留订单' })).toBeFocused()
  await page.getByRole('button', { name: '确认取消' }).click()
  await expect(page.getByText('权益已开通', { exact: true })).toBeVisible()
  await expect(page.getByRole('img', { name: '订单支付二维码' })).toHaveCount(0)
  expect(orderPosts).toBe(1)
})
