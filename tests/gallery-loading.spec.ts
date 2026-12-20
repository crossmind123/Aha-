import { expect, test } from '@playwright/test'
import type { ViteDevServer } from 'vite'

let server: ViteDevServer
test.use({ channel: process.env.AHA_TEST_CHROME || undefined, viewport: { width: 1366, height: 860 } })
test.beforeAll(async () => {
  const { createServer } = await import('vite')
  server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
  await server.listen()
})
test.afterAll(async () => { await server?.close() })

for (const signedIn of [false, true]) {
  test(`gallery loads once with delayed categories and session (signed in: ${signedIn})`, async ({ page }) => {
    if (signedIn) await page.addInitScript(() => localStorage.setItem('aha_access_token', 'gallery-fixture'))
    const sorts: string[] = []
    const assets: URL[] = []
    const post = (id: number) => ({
      id, title: 'Work ' + id, status: 'APPROVED', content_type: 'AI_TOOL',
      cover_image_url: 'https://assets.aha-idea.com/ai-tools/abc/versions/123/assets/covers/' + id + '.png',
      author: { id: 4, nickname: 'Artist' },
    })
    const feed = { items: Array.from({ length: 24 }, (_, i) => post(i + 6)), page: 0, size: 24, has_next: false }
    await page.route('https://assets.aha-idea.com/**', route => {
      const url = new URL(route.request().url())
      assets.push(url)
      if (url.pathname.endsWith('/1.png') && url.search) return route.abort()
      return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>' })
    })
    await page.route('**/api/**', async route => {
      const url = new URL(route.request().url())
      if (url.pathname === '/api/posts/home') {
        expect(Boolean(route.request().headers().authorization)).toBe(signedIn)
        sorts.push(url.searchParams.get('sort')!)
        return route.fulfill({ json: { today_featured: post(1), recommendations: [2,3,4,5].map(post), feed } })
      }
      if (url.pathname === '/api/ai-tools/categories' || url.pathname === '/api/users/me') {
        await new Promise(resolve => setTimeout(resolve, 250))
        return route.fulfill({ json: url.pathname.endsWith('/me') ? { id: 4, nickname: 'Artist' } : [{ id: 'GAME', name: '游戏' }] })
      }
      return route.fulfill({ json: {} })
    })
    await page.goto(server.resolvedUrls!.local[0])
    const gallery = page.locator('.aha-gallery-page')
    await expect(gallery.getByText('游戏', { exact: true }).first()).toBeAttached()
    const images = gallery.locator('.aha-work-cover img')
    await expect(images).toHaveCount(29)
    await expect(images.first()).toHaveAttribute('src', /\/1\.png$/)
    await expect(images.first()).toHaveAttribute('fetchpriority', 'high')
    await expect(images.nth(1)).toHaveAttribute('src', /w_520.*webp/)
    expect(assets.filter(x => x.pathname.endsWith('/1.png'))).toHaveLength(2)
    await expect(images.last()).not.toHaveAttribute('src', /.+/)
    await images.last().scrollIntoViewIfNeeded()
    await expect(images.last()).toHaveAttribute('src', /w_680.*webp/)
    expect(sorts).toEqual(['latest'])
    await gallery.locator('.aha-gallery-sort').first().click()
    await expect.poll(() => sorts).toEqual(['latest', 'hot'])
  })
}
