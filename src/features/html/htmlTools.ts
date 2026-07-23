import { uploadPostImage } from '../../lib/api'
import { IMAGE_UPLOAD_MAX_BYTES } from '../../lib/uploadLimits'
import animeRuntimeCode from '../../../node_modules/animejs/dist/bundles/anime.umd.min.js?raw'
import chartRuntimeCode from '../../../node_modules/chart.js/dist/chart.umd.min.js?raw'
import gsapRuntimeCode from '../../../node_modules/gsap/dist/gsap.min.js?raw'
import threeRuntimeCode from '../../../node_modules/three/build/three.cjs?raw'

const HTML_AUTO_COVER_TITLE = 'lychee-auto-cover'
const HTML_PREVIEW_SCROLLBAR_STYLE = '<style data-lychee-preview-scrollbar>html,body{scrollbar-width:none;-ms-overflow-style:none;}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none;width:0;height:0;}</style>'
const HTML_ALLOWED_LIBRARY_NAMES = ['GSAP', 'anime.js', 'Chart.js', 'Three.js']
const HTML_ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp'])
const HTML_BLOCKED_ELEMENTS = new Set([
  'base',
  'embed',
  'form',
  'frame',
  'frameset',
  'iframe',
  'input',
  'object',
  'select',
  'textarea',
])
const HTML_URL_ATTRIBUTES = [
  'action',
  'background',
  'cite',
  'data',
  'formaction',
  'href',
  'poster',
  'src',
  'xlink:href',
]
const HTML_NETWORK_JS_RE = /\b(fetch|XMLHttpRequest|WebSocket|EventSource)\b|navigator\.sendBeacon|\bimport\s*\(/i
const HTML_HOST_ACCESS_JS_RE = /\bdocument\.cookie\b|\b(?:localStorage|sessionStorage)\b|\b(?:window\.)?(?:parent|top|opener)\b/i
const HTML_EVENT_NAVIGATION_JS_RE = /\blocation(?:\.href|\.assign|\.replace)?\s*=|\blocation\.(?:assign|replace)\s*\(|\bwindow\.open\s*\(/i
const HTML_MEDIA_PATH_RE = /^\/(?:api\/media|media)\//i
const HTML_WEB_LIBRARY_PATH_RE = /^\/web-libs\//i
const HTML_VISIBLE_FRAGMENT_RE = /<(?:body|main|section|article|div|canvas|svg|p|span|h[1-6]|img|ul|ol|li|table|pre|code)\b/i

function shouldRelaxHtmlPreviewValidation() {
  return true
}

export const HTML_IMAGE_RESOURCE_MAX_COUNT = 9
export const HTML_IMAGE_RESOURCE_MAX_BYTES = IMAGE_UPLOAD_MAX_BYTES
export const HTML_IMAGE_RESOURCE_TOTAL_MAX_BYTES = HTML_IMAGE_RESOURCE_MAX_BYTES * HTML_IMAGE_RESOURCE_MAX_COUNT

type HtmlSrcDocOptions = {
  allowedResourceUrls?: string[]
  enforceCsp?: boolean
  injectRuntime?: boolean
}

export type HtmlValidationOptions = {
  allowedResourceUrls?: string[]
}

export type HtmlImageResource = {
  id: string
  uploadMessageId?: number
  file: File
  name: string
  address: string
  dataUrl: string
  size: string
  type: string
}

export type HtmlAssistantContextTurn = {
  role: 'user' | 'assistant'
  text: string
}

const FRONTEND_DESIGN_SKILL_GUIDE = [
  '网页内容规则：',
  '先判断页面目的、受众、语气和约束，再组织标题、段落、列表、引用和图片。',
  '成品必须有真实信息层级，避免模板感和空泛口号。',
  '复杂度服务于内容：信息页应先让人看懂，再追求视觉记忆点。',
].join('\n')

const HTML_POST_BACKEND_LIMITS = [
  'HTML AI 作品规则：',
  '输出完整 HTML，可以包含 <!doctype>、html、head、body、style 和 script；不要输出 Markdown 代码块。',
  `可以使用平台库：${HTML_ALLOWED_LIBRARY_NAMES.join('、')}。全局对象分别是 gsap、anime、Chart、THREE。`,
  '可以使用显式 https:// 的第三方 JS、CSS、图片、字体、音频、视频资源，也可以使用 /api/media/、/media/、/web-libs/ 平台资源。',
  '禁止使用 http://、//cdn...、javascript:、data:、blob:、file:、@import、iframe、form、object、embed、base。',
  '禁止 fetch、XMLHttpRequest、WebSocket、EventSource、sendBeacon、动态 import、window.open、location 跳转。',
  '禁止读取 cookie、localStorage、sessionStorage、parent、top、opener。',
  '用户上传图片优先使用资源清单里的地址。',
  '链接仅用于页面内锚点，不要跳转到站外或站内其他页面。',
].join('\n')

function scriptTag(code: string) {
  return `<script>${code.replace(/<\/script/gi, '<\\/script')}</script>`
}

const HTML_LIBRARY_RUNTIME = [
  scriptTag(gsapRuntimeCode),
  scriptTag(animeRuntimeCode),
  scriptTag(chartRuntimeCode),
  scriptTag(`(function(){var exports={};var module={exports:exports};\n${threeRuntimeCode}\nwindow.THREE=module.exports;})();`),
].join('\n')

const HTML_ANCHOR_NAVIGATION_PATCH = `<script data-lychee-anchor-navigation>
(function(){
  function anchorFromEventTarget(target){
    return target && target.closest ? target.closest('a[href]') : null;
  }
  function localHashFromHref(href){
    var value = (href || '').trim();
    if (!value) return '';
    if (value.charAt(0) === '#') return value;
    var hashIndex = value.indexOf('#');
    if (hashIndex < 0) return '';
    var path = value.slice(0, hashIndex);
    if (path === '' || path === '.' || path === './' || path === 'index.html' || path === './index.html') {
      return value.slice(hashIndex);
    }
    return '';
  }
  function decodeHashTarget(hash){
    var id = hash.slice(1);
    try { return decodeURIComponent(id); } catch (error) { return id; }
  }
  document.addEventListener('click', function(event){
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var anchor = anchorFromEventTarget(event.target);
    if (!anchor) return;
    var hash = localHashFromHref(anchor.getAttribute('href'));
    if (!hash) return;
    event.preventDefault();
    if (hash === '#') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    var targetName = decodeHashTarget(hash);
    var target = document.getElementById(targetName) || document.getElementsByName(targetName)[0];
    if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try { window.history.replaceState(null, '', hash); } catch (error) {}
  }, true);
})();
</script>`
const HTML_PUBLISHED_RENDER_CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; connect-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-src 'none'">`

function formatHtmlAssistantHistory(history: HtmlAssistantContextTurn[]) {
  const lines = history
    .map((turn) => {
      const content = turn.text.trim().replace(/\s+/g, ' ').slice(0, 900)
      if (!content) return ''
      return `${turn.role === 'user' ? '用户' : 'Aha AI'}：${content}`
    })
    .filter(Boolean)
  return lines.length ? lines.join('\n') : '无。'
}

function normalizeUrl(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return ''
  try {
    return new URL(trimmed, window.location.origin).href
  } catch {
    return ''
  }
}

function getAllowedResourceSet(urls: string[] = []) {
  const allowed = new Set<string>()
  urls.forEach((url) => {
    const normalized = normalizeUrl(url)
    if (normalized) allowed.add(normalized)
  })
  return allowed
}

function isAnchorOnlyUrl(value: string) {
  return value.trim().startsWith('#')
}

function isInternalReferenceUrl(value: string) {
  const trimmed = value.trim()
  return trimmed.startsWith('#')
}

function isBackendMediaUrl(value: string) {
  const trimmed = value.trim()
  if (HTML_MEDIA_PATH_RE.test(trimmed)) return true
  try {
    const url = new URL(trimmed, window.location.origin)
    return url.origin === window.location.origin && HTML_MEDIA_PATH_RE.test(url.pathname)
  } catch {
    return false
  }
}

function isPlatformResourceUrl(value: string) {
  const trimmed = value.trim()
  if (HTML_MEDIA_PATH_RE.test(trimmed) || HTML_WEB_LIBRARY_PATH_RE.test(trimmed)) return true
  try {
    const url = new URL(trimmed, window.location.origin)
    return url.origin === window.location.origin && (
      HTML_MEDIA_PATH_RE.test(url.pathname) ||
      HTML_WEB_LIBRARY_PATH_RE.test(url.pathname)
    )
  } catch {
    return false
  }
}

function isExplicitHttpsUrl(value: string) {
  return /^https:\/\//i.test(value.trim())
}

function isProtocolRelativeUrl(value: string) {
  return /^\/\//.test(value.trim())
}

function isAllowedStaticResourceUrl(value: string, allowedResources: Set<string>) {
  if (!value.trim()) return true
  if (isInternalReferenceUrl(value)) return true
  if (isBlockedUrlScheme(value) || isProtocolRelativeUrl(value)) return false
  const normalized = normalizeUrl(value)
  if (normalized && allowedResources.has(normalized)) return true
  return isExplicitHttpsUrl(value) || isPlatformResourceUrl(value)
}

function isAllowedImageUrl(value: string, allowedResources: Set<string>) {
  if (!value.trim()) return true
  return isAllowedStaticResourceUrl(value, allowedResources) || isBackendMediaUrl(value)
}

function isBlockedUrlScheme(value: string) {
  return /^(?:javascript|data|blob|file|filesystem):/i.test(value.trim())
}

function extractCssUrls(css: string) {
  const urls: string[] = []
  const re = /url\(\s*(['"]?)(.*?)\1\s*\)/gi
  let match: RegExpExecArray | null
  while ((match = re.exec(css))) {
    const url = match[2] ?? ''
    if (!isInternalReferenceUrl(url)) urls.push(url)
  }
  return urls
}

function getCspForHtml(allowedResourceUrls: string[] = []) {
  const imageSources = new Set(['https:', window.location.origin])
  const scriptSources = new Set(["'unsafe-inline'", 'https:', window.location.origin])
  const styleSources = new Set(["'unsafe-inline'", 'https:', window.location.origin])
  const fontSources = new Set(['https:', window.location.origin])
  const mediaSources = new Set(['https:', window.location.origin])
  allowedResourceUrls.forEach((url) => {
    try {
      const source = new URL(url, window.location.origin)
      imageSources.add(source.origin)
      scriptSources.add(source.origin)
      styleSources.add(source.origin)
      fontSources.add(source.origin)
      mediaSources.add(source.origin)
    } catch {
      // Invalid resource URLs are rejected by validation.
    }
  })
  return [
    "default-src 'none'",
    `img-src ${Array.from(imageSources).join(' ')}`,
    `style-src ${Array.from(styleSources).join(' ')}`,
    `script-src ${Array.from(scriptSources).join(' ')}`,
    "connect-src 'none'",
    `font-src ${Array.from(fontSources).join(' ')}`,
    `media-src ${Array.from(mediaSources).join(' ')}`,
    "object-src 'none'",
    "frame-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
  ].join('; ')
}

function makeHtmlDocument(source: string) {
  const trimmed = source.trim()
  if (/<!doctype html|<html[\s>]/i.test(trimmed)) return trimmed
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1">
  </head>
  <body>${trimmed}</body>
</html>`
}

function injectIntoHead(html: string, content: string) {
  if (/<head\b[^>]*>/i.test(html)) return html.replace(/<head\b[^>]*>/i, (match) => `${match}\n${content}`)
  if (/<html\b[^>]*>/i.test(html)) return html.replace(/<html\b[^>]*>/i, (match) => `${match}\n<head>${content}</head>`)
  return `${content}\n${html}`
}

export function patchHtmlAnchorNavigation(html: string) {
  if (html.includes('data-lychee-anchor-navigation')) return html
  return injectIntoHead(makeHtmlDocument(html), HTML_ANCHOR_NAVIGATION_PATCH)
}

export function patchPublishedRenderHtml(html: string) {
  const withAnchorNavigation = patchHtmlAnchorNavigation(html)
  if (/<meta\b[^>]*http-equiv=["']?Content-Security-Policy["']?/i.test(withAnchorNavigation)) return withAnchorNavigation
  return injectIntoHead(withAnchorNavigation, HTML_PUBLISHED_RENDER_CSP)
}

export async function replaceHtmlResourceUrls(code: string, resources: HtmlImageResource[]) {
  let nextCode = code
  for (const resource of resources) {
    if (!nextCode.includes(resource.address)) continue
    if (!resource.address.startsWith('blob:')) continue
    const uploadedUrl = await uploadPostImage(resource.file, { usage: 'HTML_PROJECT' })
    nextCode = nextCode.split(resource.address).join(uploadedUrl)
  }
  return nextCode
}

export function inlineHtmlResourceUrlsForScreenshot(code: string, resources: HtmlImageResource[]) {
  let nextCode = code
  for (const resource of resources) {
    if (!resource.address || !resource.dataUrl) continue
    nextCode = nextCode.split(resource.address).join(resource.dataUrl)
  }
  return nextCode
}

export function escapeHtmlText(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function formatFileSize(size: number) {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

export function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error ?? new Error('图片读取失败'))
    reader.readAsDataURL(file)
  })
}

export function removeHtmlAutoCoverImages(html: string) {
  if (!html.includes(HTML_AUTO_COVER_TITLE)) return html
  const template = document.createElement('template')
  template.innerHTML = html
  template.content.querySelectorAll(`img[title="${HTML_AUTO_COVER_TITLE}"]`).forEach((image) => image.remove())
  return template.innerHTML
}

function hidePreviewScrollbars(html: string) {
  if (html.includes('data-lychee-preview-scrollbar')) return html
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, `${HTML_PREVIEW_SCROLLBAR_STYLE}\n</head>`)
  const bodyMatch = html.match(/<body\b[^>]*>/i)
  if (!bodyMatch || bodyMatch.index == null) return `${HTML_PREVIEW_SCROLLBAR_STYLE}\n${html}`
  const insertAt = bodyMatch.index + bodyMatch[0].length
  return `${html.slice(0, insertAt)}\n${HTML_PREVIEW_SCROLLBAR_STYLE}\n${html.slice(insertAt)}`
}

export function buildSandboxedHtmlSrcDoc(body: string, options: HtmlSrcDocOptions = {}) {
  const visibleBody = removeHtmlAutoCoverImages(body)
  const baseDocument = makeHtmlDocument(visibleBody)
  const runtime = options.injectRuntime === false ? '' : HTML_LIBRARY_RUNTIME
  const csp = options.enforceCsp === false
    ? ''
    : `<meta http-equiv="Content-Security-Policy" content="${escapeHtmlText(getCspForHtml(options.allowedResourceUrls))}">`
  const defaults = `<style data-lychee-preview-defaults>
html,body{scrollbar-width:none;-ms-overflow-style:none;}
html::-webkit-scrollbar,body::-webkit-scrollbar{display:none;width:0;height:0;}
body{margin:0;overflow-wrap:anywhere;}
img{max-width:100%;height:auto;}
</style>`
  return injectIntoHead(baseDocument, [csp, defaults, runtime, HTML_ANCHOR_NAVIGATION_PATCH].filter(Boolean).join('\n'))
}

export function getHtmlScreenshotSrcDoc(html: string, options: HtmlSrcDocOptions = {}) {
  const visibleHtml = removeHtmlAutoCoverImages(html)
  return hidePreviewScrollbars(buildSandboxedHtmlSrcDoc(visibleHtml, options))
}

export function validateHtmlImageResource(file: File, currentResources: HtmlImageResource[]) {
  if (!HTML_ALLOWED_IMAGE_TYPES.has(file.type)) return `只支持 PNG、JPG、WebP 图片：${file.name}`
  if (file.size > HTML_IMAGE_RESOURCE_MAX_BYTES) return `单张图片不能超过 ${formatFileSize(HTML_IMAGE_RESOURCE_MAX_BYTES)}：${file.name}`
  const currentTotal = currentResources.reduce((total, resource) => total + resource.file.size, 0)
  if (currentTotal + file.size > HTML_IMAGE_RESOURCE_TOTAL_MAX_BYTES) {
    return `图片资源总量不能超过 ${formatFileSize(HTML_IMAGE_RESOURCE_TOTAL_MAX_BYTES)}。`
  }
  return ''
}

export function getHtmlResourceUrls(resources: HtmlImageResource[]) {
  return resources.map((resource) => resource.address)
}

function extractImageUrlsFromText(text: string) {
  const urls: string[] = []
  const re = /(?:https?:\/\/|\/(?:api\/media|media)\/|\.{1,2}\/)[^\s"'`<>)]+\.(?:png|jpe?g|webp|gif|avif|svg)(?:[?#][^\s"'`<>)]+)?/gi
  let match: RegExpExecArray | null
  while ((match = re.exec(text))) {
    urls.push(match[0])
  }
  return urls
}

function extractSrcSetUrls(value: string) {
  return value.split(',').flatMap((item) => {
    const url = item.trim().split(/\s+/)[0] ?? ''
    return url ? [url] : []
  })
}

export function getHtmlEmbeddedResourceUrls(html: string) {
  const urls = new Set<string>()
  const doc = new DOMParser().parseFromString(makeHtmlDocument(removeHtmlAutoCoverImages(html)), 'text/html')
  doc.querySelectorAll('img[src]').forEach((image) => {
    const src = image.getAttribute('src') ?? ''
    if (src.trim() && !isBlockedUrlScheme(src)) urls.add(src)
  })
  doc.querySelectorAll('img[srcset], source[srcset]').forEach((element) => {
    extractSrcSetUrls(element.getAttribute('srcset') ?? '').forEach((url) => {
      if (url.trim() && !isBlockedUrlScheme(url)) urls.add(url)
    })
  })
  doc.querySelectorAll<HTMLElement>('[style]').forEach((element) => {
    extractCssUrls(element.getAttribute('style') ?? '').forEach((url) => {
      if (url.trim() && !isBlockedUrlScheme(url)) urls.add(url)
    })
  })
  doc.querySelectorAll('style').forEach((style) => {
    extractCssUrls(style.textContent ?? '').forEach((url) => {
      if (url.trim() && !isBlockedUrlScheme(url)) urls.add(url)
    })
  })
  doc.querySelectorAll('script').forEach((script) => {
    extractImageUrlsFromText(script.textContent ?? '').forEach((url) => {
      if (url.trim() && !isBlockedUrlScheme(url)) urls.add(url)
    })
  })
  return Array.from(urls)
}

export function getHtmlPreviewIssue(html: string, options: HtmlValidationOptions = {}) {
  const source = removeHtmlAutoCoverImages(html).trim()
  if (!source) return ''
  if (shouldRelaxHtmlPreviewValidation()) return ''
  const styleOpenCount = source.match(/<style\b/gi)?.length ?? 0
  const styleCloseCount = source.match(/<\/style>/gi)?.length ?? 0
  if (styleOpenCount > styleCloseCount) return 'HTML 样式没有闭合：缺少 </style>。'
  if (!HTML_VISIBLE_FRAGMENT_RE.test(source)) return '没有可渲染的 HTML 内容。'

  const allowedResources = getAllowedResourceSet(options.allowedResourceUrls)
  const doc = new DOMParser().parseFromString(makeHtmlDocument(source), 'text/html')
  if (doc.querySelector('parsererror')) return 'HTML 解析失败，请检查标签是否完整。'

  for (const element of Array.from(doc.querySelectorAll('*'))) {
    const tagName = element.tagName.toLowerCase()
    if (HTML_BLOCKED_ELEMENTS.has(tagName)) return `当前安全策略不允许使用 <${tagName}>。`
    if (tagName === 'meta') {
      const httpEquiv = element.getAttribute('http-equiv')?.trim().toLowerCase()
      if (httpEquiv === 'refresh' || httpEquiv === 'content-security-policy') return `当前安全策略不允许使用 ${httpEquiv} meta。`
    }

    for (const attr of HTML_URL_ATTRIBUTES) {
      if (!element.hasAttribute(attr)) continue
      const value = element.getAttribute(attr) ?? ''
      if (!value.trim()) continue
      if (isBlockedUrlScheme(value) || isProtocolRelativeUrl(value)) return `${attr} 不能使用不安全资源地址。`

      if (attr === 'href' || attr === 'xlink:href') {
        if (tagName === 'link') {
          const rel = element.getAttribute('rel')?.trim().toLowerCase() ?? ''
          if (rel === 'stylesheet' && isAllowedStaticResourceUrl(value, allowedResources)) continue
          return 'link 只能引用显式 https:// 或平台路径的 stylesheet。'
        }
        if (!isAnchorOnlyUrl(value)) return '链接只能指向当前页面内的锚点。'
        continue
      }

      if (tagName === 'img' && attr === 'src') {
        if (!isAllowedImageUrl(value, allowedResources)) return `图片地址未在上传资源清单中：${value}`
        continue
      }

      if ((attr === 'src' || attr === 'poster' || attr === 'background') && isAllowedStaticResourceUrl(value, allowedResources)) {
        continue
      }

      return `当前安全策略不允许使用 ${attr} 外部资源。`
    }

    const inlineStyle = element.getAttribute('style') ?? ''
    if (inlineStyle) {
      if (/@import\b/i.test(inlineStyle)) return 'CSS 不能使用 @import。'
      const blockedCssUrl = extractCssUrls(inlineStyle).find((url) => !isAllowedImageUrl(url, allowedResources))
      if (blockedCssUrl) return `CSS 背景资源未在上传资源清单中：${blockedCssUrl}`
    }
  }

  for (const style of Array.from(doc.querySelectorAll('style'))) {
    const css = style.textContent ?? ''
    if (/@import\b/i.test(css)) return 'CSS 不能使用 @import。'
    const blockedCssUrl = extractCssUrls(css).find((url) => !isAllowedImageUrl(url, allowedResources))
    if (blockedCssUrl) return `CSS 背景资源未在上传资源清单中：${blockedCssUrl}`
  }

  for (const script of Array.from(doc.querySelectorAll('script'))) {
    const src = script.getAttribute('src') ?? ''
    if (src && !isAllowedStaticResourceUrl(src, allowedResources)) return '外部脚本只能使用显式 https:// 或平台路径。'
    const code = script.textContent ?? ''
    if (HTML_NETWORK_JS_RE.test(code)) return 'JavaScript 不能发起网络请求或动态导入。'
    if (HTML_HOST_ACCESS_JS_RE.test(code)) return 'JavaScript 不能访问主站状态或父页面。'
    if (HTML_EVENT_NAVIGATION_JS_RE.test(code)) return 'JavaScript 不能打开新窗口或改写页面地址。'
  }

  return ''
}

export function addHtmlAutoCoverImage(html: string, imageUrl: string) {
  const coverImage = `<img src="${escapeHtmlText(imageUrl)}" alt="网页截图" title="${HTML_AUTO_COVER_TITLE}">`
  const bodyMatch = html.match(/<body\b[^>]*>/i)
  if (!bodyMatch || bodyMatch.index == null) return `${coverImage}\n${html}`
  const insertAt = bodyMatch.index + bodyMatch[0].length
  return `${html.slice(0, insertAt)}\n${coverImage}\n${html.slice(insertAt)}`
}

export function waitForFrameReady(frame: HTMLIFrameElement) {
  return new Promise<void>((resolve) => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()))
    }
    frame.addEventListener('load', finish, { once: true })
    window.setTimeout(finish, 500)
  })
}

export async function waitForEmbeddedImages(root: ParentNode) {
  const images = Array.from(root.querySelectorAll('img'))
  await Promise.all(images.map((image) => {
    if (image.complete) return Promise.resolve()
    return new Promise<void>((resolve) => {
      image.addEventListener('load', () => resolve(), { once: true })
      image.addEventListener('error', () => resolve(), { once: true })
    })
  }))
}

export function buildHtmlResourceComment(resources: HtmlImageResource[]) {
  if (!resources.length) return ''
  const lines = resources.map((resource, index) => {
    return `- image ${index + 1}: ${resource.name} | ${resource.address}`
  })
  return `<!-- AI image resources\n${lines.join('\n')}\n-->`
}

export function buildHtmlResourceFigure(resource: HtmlImageResource) {
  const name = escapeHtmlText(resource.name)
  const address = escapeHtmlText(resource.address)
  return `<figure>
        <img src="${address}" alt="${name}" title="${name}">
        <figcaption>${name}</figcaption>
      </figure>`
}

export function buildHtmlResourceSection(resources: HtmlImageResource[]) {
  if (!resources.length) return ''
  return `<section aria-label="已上传图片资源">
      ${resources.map(buildHtmlResourceFigure).join('\n      ')}
    </section>`
}

export function applyHtmlResourceContext(currentCode: string, resources: HtmlImageResource[]) {
  if (!resources.length) return currentCode

  const commentPatch = buildHtmlResourceComment(resources)
  let nextCode = currentCode.trim()

  if (/<!-- AI image resources[\s\S]*?-->/.test(nextCode)) {
    nextCode = nextCode.replace(/<!-- AI image resources[\s\S]*?-->/, commentPatch)
  } else {
    nextCode = `${commentPatch}\n${nextCode}`
  }

  const missingResources = resources.filter((resource) => !nextCode.includes(resource.address))
  if (!missingResources.length) return nextCode

  const sectionPatch = buildHtmlResourceSection(missingResources)
  if (nextCode.includes('</main>')) {
    nextCode = nextCode.replace('</main>', `${sectionPatch}\n  </main>`)
  } else if (nextCode.includes('</body>')) {
    nextCode = nextCode.replace('</body>', `${sectionPatch}\n</body>`)
  } else {
    nextCode = `${nextCode}\n${sectionPatch}`
  }

  return nextCode
}

export function extractHtmlFromAssistantText(text: string) {
  const fenced = text.match(/```(?:html)?\s*([\s\S]*?)```/i)
  let candidate = (fenced?.[1] ?? text).trim()
  const htmlStart = candidate.search(/<!doctype html|<html[\s>]/i)
  if (htmlStart >= 0) candidate = candidate.slice(htmlStart)
  const htmlEnd = candidate.toLowerCase().lastIndexOf('</html>')
  if (htmlEnd >= 0) candidate = candidate.slice(0, htmlEnd + '</html>'.length)
  return HTML_VISIBLE_FRAGMENT_RE.test(candidate) ? candidate : ''
}
