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

test('separate funds, bound keys, ledger sources and recoverable checkout', async ({ page }) => {
  const created: number[] = []
  const attempts: string[] = []
  const groups = [
    { id: 31, type: 'wallet', name: '测试按量组' },
    { id: 63, type: 'traffic_pack', name: '新人算力体验' },
    { id: 87, type: 'token_plan', name: '包月算力' },
  ]
  const end = new Date(Date.now() + 6 * 86400_000).toISOString()
  const window = (limit: number, used: number) => ({ limit_points: limit, used_points: used, remaining_points: limit - used, resets_at: end })
  const list = (items: unknown[]) => ({ items, page: 1, page_size: 20, total: items.length, pages: 1 })
  let status = 'PENDING'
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
    if (path.endsWith('/relay/keys') && method === 'GET') json = list([])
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
    if (path.endsWith('/subscription/orders/1147/cancel')) { status = 'CANCELLED'; json = order() }
    if (path.endsWith('/subscription/orders') && method === 'GET') json = list([order()])
    await route.fulfill({ json })
  })
  await page.goto(base + '/compute')
  const assets = page.getByRole('region', { name: '我的算力资产' })
  await expect(assets).toContainText('¥8.50')
  await expect(assets).toContainText('9,888 点')
  await expect(assets).toContainText('196,300 点')
  await assets.getByRole('button', { name: '查看流量包' }).click()
  await expect(page.getByText('已购买', { exact: true })).toBeVisible()
  await expect(page.getByText('Aha-configured-model', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '创建此权益的 Key' }).click()
  const shelf = page.getByRole('region', { name: '可用模型' })
  await expect(shelf.getByRole('article')).toHaveCount(1)
  await expect(shelf).toContainText('1,800 点')
  await expect(page.getByRole('combobox', { name: '扣费来源', exact: true })).toHaveValue('traffic_pack')
  for (const group of [groups[1], groups[0], groups[2]]) {
    await page.getByRole('combobox', { name: '扣费来源', exact: true }).selectOption(group.type)
    await expect(page.getByRole('combobox', { name: '模型分组', exact: true })).toHaveValue(String(group.id))
    await page.getByLabel('密钥名称').fill('测试 Key')
    await page.getByRole('button', { name: '新建密钥', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: '关闭' }).click()
  }
  expect(created).toEqual([63, 31, 87])
  const nav = page.getByRole('navigation', { name: '社区算力功能' })
  await nav.getByRole('tab', { name: '使用记录' }).click()
  for (const label of ['按量钱包', '流量包', 'Token Plan']) await expect(page.getByRole('cell', { name: label, exact: false })).toBeVisible()
  await expect(page.getByRole('cell', { name: /<1 点/ })).toHaveCount(3)
  await nav.getByRole('tab', { name: 'Token Plan' }).click()
  await expect(page.getByText('官方价 8 折', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '购买包月算力' }).click()
  const buy = page.getByRole('dialog').getByRole('button', { name: '生成支付订单' })
  await buy.click()
  await expect(page.getByRole('alert')).toBeVisible()
  await buy.click()
  await page.getByRole('button', { name: '确认付款信息' }).click()
  await expect(page.getByRole('img', { name: '订单支付二维码' })).toBeVisible()
  expect(attempts).toHaveLength(2)
  expect(attempts[0]).toBeTruthy()
  expect(attempts[1]).toBe(attempts[0])
  await page.goto(base + '/relay/subscription/result?order_id=1147')
  await expect(page.getByRole('heading', { name: '算力权益订单 1147' })).toBeVisible()
  await page.getByRole('button', { name: '取消待付款订单' }).click()
  await expect(page.getByText('已取消', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: '前往我的订单' }).click()
  await expect(page.getByRole('cell', { name: 'Token Plan · 30 天' })).toBeVisible()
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
      pay_currency: 'CNY', validity_days: [7, 15][i], rate_multiplier: i ? currentRate : .9, payment_methods: ['wallet'],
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
  await expect(offer).toContainText('19,800 点')
  await expect(page.getByRole('link', { name: /中转控制台|前往中转站/ })).toHaveCount(0)
  await offer.getByRole('button', { name: '购买DeepSeek 体验包' }).click()
  expect(submits).toHaveLength(0)
  const dialog = page.getByRole('dialog', { name: 'DeepSeek 体验包' })
  await expect(dialog).toContainText('¥25.00')
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(offer.getByRole('button', { name: '购买DeepSeek 体验包' })).toBeFocused()
  await page.keyboard.press('Enter')
  currentRate = .85
  await dialog.getByRole('button', { name: '确认用余额支付' }).click()
  await expect(page.getByText('套餐信息已更新，请查看最新价格和权益。')).toBeVisible()
  await expect(offer).toContainText('官方价 8.5 折')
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
