const assert = require('node:assert/strict')
const test = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

function loadModule(relative, globals = {}, mocks = {}) {
  const filename = path.resolve(__dirname, '..', relative)
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText
  const module = { exports: {} }
  const requireLocal = (name) => mocks[name] ?? loadModule(path.relative(path.resolve(__dirname, '..'), path.resolve(path.dirname(filename), name + '.ts')), globals, mocks)
  vm.runInNewContext(source, { module, exports: module.exports, require: requireLocal, URL, URLSearchParams, console, ...globals }, { filename })
  return module.exports
}

test('subpage path preserves pathname, query and hash while stripping platform credentials', () => {
  const { normalizeAppPath } = loadModule('src/lib/appLinks.ts')
  assert.equal(normalizeAppPath('/video/123?tab=comments&access_token=secret&usage_session_id=uuid&share_id=old&app_path=x#player'), '/video/123?tab=comments#player')
  assert.equal(normalizeAppPath('/搜索?q=你好#详情'), '/%E6%90%9C%E7%B4%A2?q=%E4%BD%A0%E5%A5%BD#%E8%AF%A6%E6%83%85')
})

test('untrusted subpage addresses cannot escape the app or traverse directories', () => {
  const { normalizeAppPath } = loadModule('src/lib/appLinks.ts')
  for (const input of ['https://evil.example', '//evil.example', '/%2Fevil.example', '/a/../secret', '/%252e%252e/secret', '/a\\b', '/a%0Ab', '/a%5Cb', '/' + 'x'.repeat(2048)]) {
    assert.throws(() => normalizeAppPath(input), undefined, input)
  }
})

test('share URLs never include short-lived access credentials', () => {
  const { validateShareUrl } = loadModule('src/lib/appLinks.ts')
  assert.equal(validateShareUrl('https://tool.apps.aha-idea.com/video/1#play'), 'https://tool.apps.aha-idea.com/video/1#play')
  for (const value of ['javascript:alert(1)', 'https://user:password@host/', 'https://tool.apps.aha-idea.com/?access_token=secret', 'https://tool.apps.aha-idea.com/?usage_session_id=id']) assert.throws(() => validateShareUrl(value))
})

function bridgeHarness() {
  const listeners = new Map()
  const historyCalls = []
  const sent = []
  const fakeWindow = {
    location: new URL('https://www.aha-idea.com/works/post?app_path=%2Fvideo%2F1'),
    history: { state: { marker: 'retained' } },
    addEventListener: (name, fn) => listeners.set(name, fn),
    removeEventListener: (name, fn) => { if (listeners.get(name) === fn) listeners.delete(name) },
  }
  for (const method of ['pushState', 'replaceState']) fakeWindow.history[method] = (state, _, url) => {
    historyCalls.push(method)
    fakeWindow.history.state = state
    fakeWindow.location = new URL(url, fakeWindow.location)
  }
  const frame = { contentWindow: { postMessage: (...args) => sent.push(args) } }
  const { bindAppRouteBridge } = loadModule('src/lib/appRouteBridge.ts', { window: fakeWindow })
  const cleanup = bindAppRouteBridge(frame, 'https://tool.apps.aha-idea.com/video/1?access_token=secret')
  function message(appPath, action = 'PUSH', overrides = {}) {
    listeners.get('message')({ source: frame.contentWindow, origin: 'https://tool.apps.aha-idea.com', data: { type: 'lychee_app_route_changed', appPath, action }, ...overrides })
  }
  return { fakeWindow, frame, listeners, historyCalls, sent, cleanup, message }
}

test('iframe routing checks both the source window and exact origin', () => {
  const h = bridgeHarness()
  h.message('/wrong', 'PUSH', { origin: 'https://evil.example' })
  h.message('/wrong', 'PUSH', { source: {} })
  h.message('/%2e%2e/secret')
  h.message('/wrong', 'OTHER')
  assert.equal(h.historyCalls.length, 0)
  h.message('/video/2?tab=detail#player')
  assert.equal(h.historyCalls[0], 'pushState')
  assert.equal(h.fakeWindow.location.searchParams.get('app_path'), '/video/2?tab=detail#player')
  assert.equal(h.fakeWindow.history.state.marker, 'retained')
  h.message('/video/3', 'REPLACE')
  assert.equal(h.historyCalls[1], 'replaceState')
  h.cleanup()
  assert.equal(h.listeners.size, 0)
})

test('back and forward restore the iframe route without adding history entries or loops', () => {
  const h = bridgeHarness()
  h.message('/video/2')
  h.fakeWindow.location = new URL('https://www.aha-idea.com/works/post?app_path=%2Fvideo%2F1')
  h.listeners.get('popstate')()
  assert.equal(h.sent[0][0].appPath, '/video/1')
  assert.equal(h.sent[0][1], 'https://tool.apps.aha-idea.com')
  h.message('/video/1', 'PUSH')
  assert.equal(h.historyCalls.length, 1)
  h.message('/video/3', 'PUSH')
  assert.equal(h.historyCalls.length, 2)
  h.fakeWindow.location = new URL('https://www.aha-idea.com/')
  h.message('/video/4')
  h.listeners.get('popstate')()
  assert.equal(h.historyCalls.length, 2)
  assert.equal(h.sent.length, 1)
})

test('access and share calls forward the complete path and use the server URLs', async () => {
  const calls = []
  const apiFetch = async (url, options) => {
    calls.push([url, options])
    return url.includes('/access/session')
      ? { usage_session_id: 'session', render_url: 'https://tool.apps.aha-idea.com/video/7?access_token=short#play', expires_at: '2026-10-01', app_path: '/video/7#play' }
      : { share_url: 'https://tool.apps.aha-idea.com/video/7#play', direct_url: 'https://tool.apps.aha-idea.com/video/7#play', work_url: 'https://www.aha-idea.com/works/post?app_path=%2Fvideo%2F7%23play' }
  }
  const api = loadModule('src/lib/appSharingApi.ts', {}, { './api': { apiFetch } })
  const session = await api.createAiToolAccessSession('tool', '/video/7#play')
  assert.equal(new URL(calls[0][0], 'https://host').searchParams.get('app_path'), '/video/7#play')
  assert.equal(calls[0][1].method, 'POST')
  assert.equal(session.renderUrl, 'https://tool.apps.aha-idea.com/video/7?access_token=short#play')
  const share = await api.fetchPostShare('post', '/video/7#play')
  assert.equal(share.shareUrl, 'https://tool.apps.aha-idea.com/video/7#play')
  assert.equal(calls[1][1].auth, 'optional')
})

test('homepage pagination uses only the dedicated endpoint and preserves feed items', async () => {
  const urls = []
  const post = { id: 1, content_type: 'AI_TOOL' }
  const api = loadModule('src/lib/galleryApi.ts', {}, { './api': {
    apiFetch: async (url) => { urls.push(url); return { today_featured: post, recommendations: [], feed: { items: [post], has_next: true } } },
    normalizePageResponse: (value) => value,
  } })
  const result = await api.fetchHomePosts({ campusId: 'szu', sort: 'hot', page: 2, size: 20 })
  assert.equal(result.feed.items.length, 1)
  assert.equal(result.feed.has_next, true)
  assert.match(urls[0], /^\/api\/posts\/home\?/)
  assert.match(urls[0], /sort=hot&page=2/)
})

test('comment attachments fetch dedicated candidates without cached personal applications', async () => {
  let call
  const api = loadModule('src/lib/galleryApi.ts', {}, { './api': {
    apiFetch: async (...args) => { call = args; return { items: [], has_next: false } },
    normalizePageResponse: (value) => value,
  } })
  await api.fetchCommentWorks(3)
  assert.equal(call[0], '/api/users/me/comment-works?page=3&size=20')
  assert.equal(call[1].cache, 'no-store')
})

test('notification previews keep media summaries short and limit text to one line', () => {
  const { commentPreviewText } = loadModule('src/lib/notificationContext.ts')
  assert.equal(commentPreviewText({ preview_type: 'IMAGE', preview_text: 'https://private.example/image' }), '评论了图片')
  assert.equal(commentPreviewText({ preview_type: 'AI_TOOL' }), '评论了一个应用')
  assert.equal(commentPreviewText({ preview_type: 'UNAVAILABLE' }), '评论内容不可用')
  assert.equal(commentPreviewText({ preview_type: 'TEXT', preview_text: ' hello ' }), 'hello')
  assert.equal(commentPreviewText({ preview_type: 'TEXT', preview_text: ' hello\nworld ' }), 'hello world')
  assert.equal(commentPreviewText({ preview_type: 'TEXT', preview_text: '文'.repeat(80) }), '文'.repeat(60) + '…')
})

test('notification time uses minutes, hours and dates at the exact boundaries', () => {
  const { notificationTimeLabel } = loadModule('src/lib/notificationContext.ts')
  const now = Date.parse('2026-09-06T12:00:00+08:00')
  const label = (elapsed) => notificationTimeLabel({ created_at: new Date(now - elapsed).toISOString() }, now)
  assert.equal(label(59_000), '刚刚')
  assert.equal(label(60_000), '1分钟前')
  assert.equal(label(3_599_000), '59分钟前')
  assert.equal(label(3_600_000), '1小时前')
  assert.equal(label(86_399_000), '23小时前')
  assert.equal(label(86_400_000), '2026-09-05')
  assert.equal(notificationTimeLabel({ created_at: '2026-09-06T11:30:00' }, now), '30分钟前')
  assert.equal(notificationTimeLabel({ display_time: '2026-09-06 11:30' }, now), '30分钟前')
})

test('homepage renders a feed without a featured work and never creates empty recommendation slots', () => {
  const React = require('react')
  const { renderToStaticMarkup } = require('react-dom/server')
  const { HomeRecommendationLayout } = loadModule('src/features/gallery/HomeRecommendationLayout.tsx', {}, { 'react/jsx-runtime': require('react/jsx-runtime') })
  const markup = renderToStaticMarkup(React.createElement(HomeRecommendationLayout, {
    featured: null,
    recommendations: [{ id: 1 }],
    explorePosts: [{ id: 2 }],
    getPostKey: (post) => String(post.id),
    renderCard: (post) => React.createElement('span', null, 'app-' + post.id),
  }))
  assert.equal(markup.includes('今日精选作品'), false)
  assert.equal((markup.match(/class="aha-home-secondary-card"/g) || []).length, 1)
  assert.ok(markup.includes('app-2'))
})
