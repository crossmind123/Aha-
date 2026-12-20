const assert = require('node:assert/strict')
const test = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

test('only unsigned versioned Aha covers are resized, using the card width', () => {
  const { coverThumbnail } = loadModule('src/features/gallery/coverThumbnail.ts')
  const url = 'https://assets.aha-idea.com/ai-tools/01ab/versions/dead-beef/assets/covers/插图 1.PNG'
  for (const [variant, width] of [['featured',1080], ['compact',520], ['explore',680], [undefined,680]]) {
    assert.equal(coverThumbnail(url, variant), url + '?x-oss-process=image/resize,w_' + width + ',m_lfit,limit_1/format,webp/quality,q_80')
  }
  for (const original of [url + '?signature=test', url + '#hash', url + '.gif', url + '.svg',
    url.replace('/covers/', '/private/'), url.replace('assets.aha-idea.com','cdn.example.org'), '/cover.png', 'blob:local']) {
    assert.equal(coverThumbnail(original, 'featured'), original)
  }
})

test('profile works and favorites reuse gallery cards with author and favorite counts', () => {
  const React = require('react')
  const { renderToStaticMarkup } = require('react-dom/server')
  const { load } = require('cheerio')
  const { ProfileWorkCard } = loadModule('src/features/profile/ProfileWorkCard.tsx')
  const item = { title: '测试作品', imageUrl: '/cover.png', source: '作者', authorAvatarUrl: '/avatar.png', aiTreasureEngineer: true, likes: 7, comments: 3 }
  const props = { item, busy: false, actionsDisabled: false, onOpen() {}, onDelete() {} }
  const own = load(renderToStaticMarkup(React.createElement(ProfileWorkCard, { ...props, ownWork: true })))
  assert.equal(own('.aha-work-author').text(), '作者')
  assert.equal(own('.aha-work-card-content h2').text(), '测试作品')
  assert.equal(own('.aha-lychee-metric').length, 1)
  assert.equal(own('.aha-creator-certification-badge.is-icon svg').length, 1)
  assert.equal(own('.aha-creator-certification-label').length, 0)
  assert.equal(own('.profile-work-menu-trigger').length, 1)
  assert.equal(own('.profile-work-menu-panel').length, 0)
  assert.equal(own('[title="收藏数"]').text(), '7')
  const liked = load(renderToStaticMarkup(React.createElement(ProfileWorkCard, { ...props, ownWork: false })))
  assert.equal(liked('.aha-work-author').text(), '作者')
  assert.equal(liked('.profile-work-menu').length, 0)
})

test('profile more menu opens without opening the work and delete delegates to existing confirmation', () => {
  let open = false
  let visited = 0
  let deleted = 0
  const { ProfileWorkCard } = loadModule('src/features/profile/ProfileWorkCard.tsx', {}, { react: {
    useState: () => [open, value => { open = value }], useRef: () => ({ current: null }), useEffect() {},
  } })
  const props = { item: { title: '应用', source: '作者', likes: 0, comments: 0 }, ownWork: true, busy: false, actionsDisabled: false, onOpen: () => visited++, onDelete: () => deleted++ }
  ProfileWorkCard(props).props.children[1].props.children[0].props.onClick()
  assert.equal(visited, 0)
  assert.equal(open, true)
  ProfileWorkCard(props).props.children[1].props.children[1].props.children.props.onClick()
  assert.equal(deleted, 1)
  assert.equal(open, false)
  const link = ProfileWorkCard(props).props.children[0].props.renderLink('aha-work-card', null)
  link.props.onClick({ button: 0, preventDefault() {} })
  assert.equal(visited, 1)
  link.props.onClick({ button: 0, ctrlKey: true, preventDefault() { throw new Error('modified clicks must keep native navigation') } })
  assert.equal(visited, 1)
})

function loadModule(relative, globals = {}, mocks = {}) {
  const filename = path.resolve(__dirname, '..', relative)
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8').replaceAll('import.meta.env', '({ DEV: false })'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText
  const module = { exports: {} }
  const requireLocal = (name) => {
    if (mocks[name]) return mocks[name]
    if (name.endsWith('.css')) return {}
    if (!name.startsWith('.')) return require(name)
    const target = path.resolve(path.dirname(filename), name)
    return loadModule(path.relative(path.resolve(__dirname, '..'), target + (fs.existsSync(target + '.ts') ? '.ts' : '.tsx')), globals, mocks)
  }
  vm.runInNewContext(source, { module, exports: module.exports, require: requireLocal, URL, URLSearchParams, console, ...globals }, { filename })
  return module.exports
}

test('subpage path preserves pathname, query and hash while stripping platform credentials', () => {
  const { normalizeAppPath } = loadModule('src/lib/appLinks.ts')
  assert.equal(normalizeAppPath('/video/123?tab=comments&access_token=secret&usage_session_id=uuid&share_id=old&app_path=x#player'), '/video/123?tab=comments#player')
  assert.equal(normalizeAppPath('/搜索?q=你好#详情'), '/%E6%90%9C%E7%B4%A2?q=%E4%BD%A0%E5%A5%BD#%E8%AF%A6%E6%83%85')
})

test('fullscreen app and work links encode the complete app path without exposing render credentials', () => {
  const { buildFullscreenAppPath, buildWorkAppPath, publishedRenderUrlForPath } = loadModule('src/lib/appLinks.ts')
  const appPath = '/video/123?tab=comments#player'
  const fullscreen = new URL(buildFullscreenAppPath('tool-id', appPath), 'https://www.aha-idea.com')
  const work = new URL(buildWorkAppPath('post/id', appPath), 'https://www.aha-idea.com')
  assert.equal(fullscreen.pathname, '/apps/tool-id')
  assert.equal(fullscreen.searchParams.get('app_path'), appPath)
  assert.equal(work.pathname, '/works/post%2Fid')
  assert.equal(work.searchParams.get('app_path'), appPath)
  assert.equal(publishedRenderUrlForPath('https://tool-id.apps.aha-idea.com/', 'tool-id', appPath), 'https://tool-id.apps.aha-idea.com/video/123?tab=comments#player')
  assert.throws(() => publishedRenderUrlForPath('https://other.apps.aha-idea.com/', 'tool-id', appPath), /暂不可用/)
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

test('the route handshake acknowledges READY only from the bound app frame', () => {
  const h = bridgeHarness()
  h.message('/video/1', 'READY', { origin: 'https://evil.example' })
  assert.equal(h.sent.length, 0)
  h.message('/video/1', 'READY')
  assert.equal(h.sent.length, 1)
  assert.equal(h.sent[0][0].type, 'lychee_app_host_ready')
  assert.equal(h.sent[0][1], 'https://tool.apps.aha-idea.com')
})

test('access and share calls forward the complete path and use the server URLs', async () => {
  const calls = []
  const apiFetch = async (url, options) => {
    calls.push([url, options])
    return url.includes('/access/session')
      ? { usage_session_id: 'session', render_url: 'https://tool.apps.aha-idea.com/video/7?access_token=short#play', expires_at: '2026-10-01', app_path: '/video/7#play' }
      : { share_url: 'https://www.aha-idea.com/apps/tool?app_path=%2Fvideo%2F7%23play', direct_url: 'https://www.aha-idea.com/apps/tool?app_path=%2Fvideo%2F7%23play', work_url: 'https://www.aha-idea.com/works/post?app_path=%2Fvideo%2F7%23play' }
  }
  const api = loadModule('src/lib/appSharingApi.ts', {}, { './api': { apiFetch } })
  const session = await api.createAiToolAccessSession('tool', '/video/7#play')
  assert.equal(new URL(calls[0][0], 'https://host').searchParams.get('app_path'), '/video/7#play')
  assert.equal(calls[0][1].method, 'POST')
  assert.equal(calls[0][1].cache, 'no-store')
  assert.equal(session.renderUrl, 'https://tool.apps.aha-idea.com/video/7?access_token=short#play')
  const share = await api.fetchPostShare('post', '/video/7#play')
  assert.equal(share.shareUrl, 'https://www.aha-idea.com/apps/tool?app_path=%2Fvideo%2F7%23play')
  assert.equal(calls[1][1].auth, 'optional')
})

test('published host binds each bridge once and validates access events by frame and origin', async () => {
  const listeners = new Map()
  const frame = { contentWindow: {} }
  const bound = []
  const cleaned = []
  let renewals = 0
  let accessRequired = 0
  const bind = (name) => () => { bound.push(name); return () => cleaned.push(name) }
  const fakeWindow = {
    location: new URL('https://www.aha-idea.com/apps/tool'),
    addEventListener: (name, handler) => listeners.set(name, handler),
    removeEventListener: (name, handler) => { if (listeners.get(name) === handler) listeners.delete(name) },
  }
  const { bindPublishedAppHost } = loadModule('src/lib/publishedAppHost.ts', { window: fakeWindow }, {
    './userError': { getApiErrorCode: () => '', getApiErrorStatus: () => null },
    './aiRuntimeBridge': { bindLycheeAiRuntimeBridge: bind('ai') },
    './lycheeDbBridge': { bindLycheeDbBridge: bind('db') },
    './appRouteBridge': { bindAppRouteBridge: bind('route') },
  })
  const cleanup = bindPublishedAppHost({
    iframe: frame,
    renderUrl: 'https://tool.apps.aha-idea.com/',
    toolId: 'tool',
    runAiRequest: async () => null,
    onSessionInvalid: async () => { renewals += 1 },
    onAccessRequired: () => { accessRequired += 1 },
  })
  assert.deepEqual(bound, ['ai', 'db', 'route'])
  const send = (code, overrides = {}) => listeners.get('message')({ source: frame.contentWindow, origin: 'https://tool.apps.aha-idea.com', data: { type: 'lychee_app_access_required', code }, ...overrides })
  send('WORK_ACCESS_SESSION_INVALID', { source: {} })
  send('WORK_ACCESS_SESSION_INVALID', { origin: 'https://evil.example' })
  send('WORK_ACCESS_PURCHASE_REQUIRED')
  send('WORK_ACCESS_SESSION_INVALID')
  send('WORK_ACCESS_SESSION_INVALID')
  await Promise.resolve()
  assert.equal(accessRequired, 1)
  assert.equal(renewals, 1)
  cleanup()
  assert.deepEqual(cleaned, ['route', 'db', 'ai'])
  assert.equal(listeners.size, 0)
})

test('published AI runtime executes the same iframe request ID only once', async () => {
  const listeners = new Map()
  const sent = []
  const fakeWindow = {
    location: new URL('https://www.aha-idea.com/apps/tool'),
    addEventListener: (name, handler) => listeners.set(name, handler),
    removeEventListener: (name, handler) => { if (listeners.get(name) === handler) listeners.delete(name) },
  }
  const frame = {
    hasAttribute: () => false,
    contentWindow: { postMessage: (message, origin) => sent.push([message, origin]) },
  }
  let calls = 0
  const { bindLycheeAiRuntimeBridge } = loadModule('src/lib/aiRuntimeBridge.ts', { window: fakeWindow }, {
    './userError': {
      getApiErrorCode: () => '', getApiErrorStatus: () => null,
      toUserError: () => ({ code: 'AI_RUNTIME_ERROR', message: '失败', errorId: null, status: null }),
    },
  })
  const cleanup = bindLycheeAiRuntimeBridge({
    iframe: frame,
    previewUrl: 'https://tool.apps.aha-idea.com/',
    scope: 'tool',
    runRequest: async () => { calls += 1; return { value: 1 } },
  })
  const event = {
    source: frame.contentWindow,
    origin: 'https://tool.apps.aha-idea.com',
    data: { type: 'lychee_ai_runtime_request', requestId: 'same-request', capability: 'chat', payload: {} },
  }
  await listeners.get('message')(event)
  await listeners.get('message')(event)
  assert.equal(calls, 1)
  assert.equal(sent.length, 2)
  assert.equal(sent[0][0].ok, true)
  assert.equal(sent[1][0].requestId, 'same-request')
  cleanup()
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

test('favorite notification uses current post context and its public route before legacy targets', () => {
  const { notificationPostContext, notificationFallbackTargetUrl } = loadModule('src/lib/notificationContext.ts')
  const notification = {
    type: 'POST_LIKED', post_id: 10, target_url: '/works/10',
    post_context: { post_id: 10, post_public_id: 'public/post', post_title: '应用', post_cover_url: 'https://cdn.example/cover.png' },
  }
  assert.equal(notificationPostContext(notification).post_cover_url, 'https://cdn.example/cover.png')
  assert.equal(notificationFallbackTargetUrl(notification), '/works/public%2Fpost')
  assert.equal(notificationFallbackTargetUrl({ ...notification, post_context: { post_id: 10 } }), '/works/10')
  assert.equal(notificationFallbackTargetUrl({ target_url: '/feedback' }), '/feedback')
  assert.equal(notificationFallbackTargetUrl({ target_url: '//untrusted.example' }), '')
})

test('comment notification keeps comment location and legacy covers while respecting an explicit null cover', () => {
  const { notificationPostContext, notificationFallbackTargetUrl } = loadModule('src/lib/notificationContext.ts')
  const notification = {
    post_id: 10, comment_id: 11,
    comment_context: { post_public_id: 'old-public', post_cover_url: '/old.png', comment_id: 'reply 12', preview_type: 'TEXT', preview_text: '评论' },
  }
  assert.equal(notificationPostContext(notification).post_cover_url, '/old.png')
  assert.equal(notificationFallbackTargetUrl(notification), '/works/old-public?commentId=reply%2012')
  const current = { ...notification, post_context: { post_public_id: 'new-public', post_cover_url: null } }
  assert.equal(notificationPostContext(current).post_cover_url, null)
  assert.equal(notificationFallbackTargetUrl(current), '/works/new-public?commentId=reply%2012')
  assert.equal(notificationPostContext({ post_context: null }), null)
})

test('notification cards render favorite covers, keep comment previews and omit absent images', () => {
  const React = require('react')
  const { renderToStaticMarkup } = require('react-dom/server')
  const { NotificationCard } = loadModule('src/features/notifications/NotificationCard.tsx', {}, {
    '../../lib/api': { normalizeBackendDocumentUrl: (value) => value || null },
  })
  const item = { id: 1, type: 'POST_LIKED', content: '用户点赞了应用', created_at: '2026-09-06T10:00:00', post_context: { post_title: '我的应用', post_cover_url: '/cover.png' } }
  const render = (notification) => renderToStaticMarkup(React.createElement(NotificationCard, { item: notification, now: Date.parse('2026-09-06T10:30:00+08:00'), targetUrl: '/works/public', onOpen() {} }))
  const favorite = render(item)
  assert.ok(favorite.includes('has-work-cover'))
  assert.ok(favorite.includes('src="/cover.png"'))
  assert.ok(favorite.includes('用户收藏了应用'))
  assert.ok(favorite.includes('30分钟前'))
  assert.equal(render({ ...item, post_context: { post_cover_url: null } }).includes('has-work-cover'), false)
  const comment = render({ ...item, type: 'POST_COMMENTED', comment_context: { preview_type: 'TEXT', preview_text: '想再看一次' } })
  assert.ok(comment.includes('想再看一次'))
  assert.ok(comment.includes('src="/cover.png"'))
})

test('workspace app launch makes a fresh authenticated request and preserves the exact server URL', async () => {
  const calls = []
  const renderUrl = 'https://tool.apps.aha-idea.com/gallery/1?usage_session_id=s1&access_token=short%2Btoken#play'
  const { openWorkspaceAsApp } = loadModule('src/lib/workspaceLaunchApi.ts', {}, { './api': {
    apiFetch: async (url, options) => { calls.push([url, options]); return { workspace_id: 'workspace/a', tool_id: 'tool', app_path: '/gallery/1#play', render_url: renderUrl, expires_at: '2026-09-06T15:30:00Z' } },
  } })
  const controller = new AbortController()
  const launch = await openWorkspaceAsApp('workspace/a', { signal: controller.signal })
  assert.equal(calls[0][0], '/api/ai-workspaces/workspace%2Fa/open-as-app')
  assert.equal(calls[0][1].method, 'POST')
  assert.equal(calls[0][1].cache, 'no-store')
  assert.notEqual(calls[0][1].auth, false)
  assert.notEqual(calls[0][1].auth, 'optional')
  assert.equal(calls[0][1].signal, controller.signal)
  assert.equal(launch.renderUrl, renderUrl)
  await openWorkspaceAsApp('workspace/a', { appPath: '/gallery/1?tab=all#play' })
  assert.equal(new URL(calls[1][0], 'https://host').searchParams.get('app_path'), '/gallery/1?tab=all#play')
  await openWorkspaceAsApp('workspace/a')
  assert.equal(calls.length, 3)
})

test('workspace launch rejects unusable URLs and keeps backend errors with their IDs', async () => {
  let result
  let failure
  const api = loadModule('src/lib/workspaceLaunchApi.ts', {}, { './api': { apiFetch: async () => { if (failure) throw failure; return result } } })
  for (const value of [null, {}, { render_url: '' }, { render_url: 'javascript:alert(1)' }, { render_url: 'https://user:pass@host/app' }]) {
    result = value
    await assert.rejects(() => api.openWorkspaceAsApp('workspace'), /应用打开地址暂不可用/)
  }
  for (const [status, code, message] of [
    [404, 'AI_WORKSPACE_NOT_FOUND', '工作区不存在'],
    [409, 'AI_WORKSPACE_APP_NOT_PUBLISHED', '请先发布应用后再打开'],
    [400, 'APP_PATH_INVALID', '子页面地址无效'],
  ]) {
    failure = { status, code, message, error_id: 'err-launch-123' }
    await assert.rejects(() => api.openWorkspaceAsApp('workspace'), (error) => error === failure)
    const error = api.workspaceAppLaunchError(failure)
    assert.equal(error.message, message)
    assert.equal(error.errorId, 'err-launch-123')
    assert.equal(error.status, status)
  }
  assert.equal(api.workspaceAppLaunchError({ code: 'AI_WORKSPACE_APP_NOT_PUBLISHED', message: '数据状态已变化，请刷新后重试' }).message, '请先发布应用后再打开')
})

const publishedWorkspace = {
  workspace_id: 'workspace', title: '已发布应用', status: 'COMPLETED',
  publication: { tool_id: 'tool', post_public_id: 'post/public', status: 'PUBLISHED', can_unpublish: true },
}
const appShareResponse = {
  share_url: 'https://www.aha-idea.com/apps/tool?app_path=%2F',
  direct_url: 'https://www.aha-idea.com/apps/tool?app_path=%2F',
  work_url: 'https://www.aha-idea.com/works/post',
}

function workspaceShareHarness({ clipboardError, enabled = true } = {}) {
  let state
  let resolve
  let cleanup
  const calls = []
  const copies = []
  const pending = new Promise((done) => { resolve = done })
  const { useWorkspaceAppShare } = loadModule('src/features/create/useWorkspaceAppShare.ts', {
    AbortController,
    navigator: { clipboard: { writeText: async (url) => { if (clipboardError) throw clipboardError; copies.push(url) } } },
  }, {
    react: {
      useState: (initial) => { state = initial; return [state, (next) => { state = typeof next === 'function' ? next(state) : next }] },
      useRef: (current) => ({ current }),
      useEffect: (effect) => { cleanup = effect() },
    },
    './api': { apiFetch: (...args) => { calls.push(args); return pending } },
  })
  const hook = useWorkspaceAppShare(enabled)
  return { hook, calls, copies, resolve, getState: () => state, cleanup: () => cleanup() }
}

test('repeated copy clicks fetch one official app link and copy only the direct URL', async () => {
  const h = workspaceShareHarness()
  const copying = h.hook.copyAppLink(publishedWorkspace)
  await h.hook.copyAppLink(publishedWorkspace)
  assert.equal(h.calls.length, 1)
  assert.equal(h.calls[0][0], '/api/posts/post%2Fpublic/share?app_path=%2F')
  assert.equal(h.calls[0][1].cache, 'no-store')
  assert.equal(h.getState().copying, true)
  assert.equal(h.copies.length, 0)
  h.resolve({ ...appShareResponse, share_url: appShareResponse.work_url, render_url: 'https://tool.apps.aha-idea.com/?access_token=temporary' })
  await copying
  assert.deepEqual(h.copies, [appShareResponse.direct_url])
  assert.equal(h.getState().copying, false)
  assert.equal(h.getState().copied, true)
})

test('leaving the workspace cancels sharing and prevents late clipboard or state writes', async () => {
  const h = workspaceShareHarness()
  const copying = h.hook.copyAppLink(publishedWorkspace)
  h.cleanup()
  const lastState = h.getState()
  assert.equal(h.calls[0][1].signal.aborted, true)
  h.resolve(appShareResponse)
  await copying
  assert.equal(h.copies.length, 0)
  assert.equal(h.getState(), lastState)
})

test('unpublished, unavailable and incomplete publications never request a share URL', async () => {
  const h = workspaceShareHarness()
  for (const publication of [undefined, null, ...['UNPUBLISHED', 'RETIRED', 'DELETED', 'UNKNOWN'].map(status => ({ ...publishedWorkspace.publication, status })),
    { ...publishedWorkspace.publication, tool_id: '' }, { ...publishedWorkspace.publication, post_public_id: '' }]) {
    await h.hook.copyAppLink({ ...publishedWorkspace, publication })
  }
  await workspaceShareHarness({ enabled: false }).hook.copyAppLink(publishedWorkspace)
  assert.equal(h.calls.length, 0)
  assert.equal(h.copies.length, 0)
})

test('invalid or credential-bearing direct URLs and clipboard failures never report success', async () => {
  for (const direct_url of [undefined, '', 'https://tool.apps.aha-idea.com/?access_token=temporary', 'https://tool.apps.aha-idea.com/?usage_session_id=temporary']) {
    const h = workspaceShareHarness()
    const copying = h.hook.copyAppLink(publishedWorkspace)
    h.resolve({ ...appShareResponse, direct_url })
    await copying
    assert.equal(h.copies.length, 0)
    assert.equal(h.getState().copied, false)
    assert.ok(h.getState().error)
  }
  const h = workspaceShareHarness({ clipboardError: new Error('Denied') })
  const copying = h.hook.copyAppLink(publishedWorkspace)
  h.resolve(appShareResponse)
  await copying
  assert.equal(h.getState().copied, false)
  assert.ok(h.getState().error.message.includes('剪贴板'))
})

test('workspace list and detail preserve publication metadata independently from generation status', async () => {
  for (const publication of [publishedWorkspace.publication, { toolId: 'tool', postPublicId: 'post/public', status: 'PUBLISHED', canUnpublish: true }]) {
    const project = { workspace_id: 'workspace', title: '应用', status: 'RUNNING', publication }
    const api = loadModule('src/lib/aiWorkspaceApi.ts', {}, { './api': {
      apiFetch: async url => url.includes('?') ? { items: [project, { ...project, publication: null }] } : { project },
    } })
    const page = await api.fetchAiWorkspaces()
    const detail = await api.fetchAiWorkspace('workspace')
    for (const item of [page.items[0], detail.project]) {
      assert.equal(item.status, 'RUNNING')
      assert.equal(item.publication.status, 'PUBLISHED')
      assert.equal(item.publication.tool_id, 'tool')
      assert.equal(item.publication.post_public_id, 'post/public')
    }
    assert.equal(page.items[1].publication, null)
  }
})

test('creation cover only renders Copy Link for a published app and keeps Continue Creating for every card', () => {
  const React = require('react')
  const { renderToStaticMarkup } = require('react-dom/server')
  const { load } = require('cheerio')
  const projects = [publishedWorkspace, ...['UNPUBLISHED', 'RETIRED', 'DELETED'].map((status) => ({
    ...publishedWorkspace, workspace_id: status, publication: { ...publishedWorkspace.publication, status },
  })), { ...publishedWorkspace, workspace_id: 'new', publication: null }]
  const { CreationCenterPage } = loadModule('src/features/create/CreationCenterPage.tsx', {}, {
    react: { ...React, useState: initial => React.useState(Array.isArray(initial) ? projects : initial) },
    './api': {},
    '../../lib/api': { normalizeBackendDocumentUrl: value => value },
    '../../lib/aiWorkspaceApi': {},
    '../../lib/workspacePublicationApi': {},
    '../creator/CreatorCenterPage': { CreatorCenterPage: () => null },
  })
  const $ = load(renderToStaticMarkup(React.createElement(CreationCenterPage, { currentUser: { name: '作者' } })))
  const cards = $('.create-work-card')
  assert.equal(cards.length, 5)
  assert.equal(cards.eq(0).find('.create-work-cover-actions').text(), '继续创作复制链接')
  cards.slice(1).each((_, card) => assert.equal($(card).find('.create-work-cover-actions').text(), '继续创作'))
})
