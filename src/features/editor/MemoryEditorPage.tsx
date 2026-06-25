import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  ArrowUpDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  Copy,
  Eye,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  LayoutGrid,
  MoreHorizontal,
  PanelLeft,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  WandSparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react'
import type { CSSProperties, MouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import {
  answerHtmlDraftJob,
  cancelHtmlDraftJob,
  createHtmlDraftJob,
  deleteHtmlDraftSession,
  fetchHtmlTemplates,
  fetchHtmlDraftJob,
  fetchHtmlDraftSession,
  fetchHtmlDraftRevision,
  fetchHtmlDraftRevisions,
  fetchHtmlDraftSessions,
  importHtmlDraftProject,
  normalizeBackendDocumentUrl,
  optimizeHtmlDraftPrompt,
  publishHtmlDraftSession,
  restoreHtmlDraftRevision,
  streamHtmlDraftJob,
  uploadPostImage,
  useHtmlTemplate,
  type HtmlDraftFile,
  type HtmlDraftJobAnswer,
  type HtmlDraftJobResponse,
  type HtmlDraftResponse,
  type HtmlDraftToolQuestion,
  type HtmlDraftRevisionSummary,
  type HtmlDraftSessionDetail,
  type HtmlDraftSessionSummary,
  type HtmlTemplateResponse,
} from '../../lib/api'
import { makeClientId } from '../../lib/clientId'
import type { AhaPublishContext } from '../../lib/publishContext'
import {
  applyHtmlResourceContext,
  buildSandboxedHtmlSrcDoc,
  formatFileSize,
  getHtmlEmbeddedResourceUrls,
  getHtmlPreviewIssue,
  getHtmlResourceUrls,
  getHtmlScreenshotSrcDoc,
  readFileAsDataUrl,
  removeHtmlAutoCoverImages,
  replaceHtmlResourceUrls,
  validateHtmlImageResource,
  type HtmlImageResource,
} from '../html/htmlTools'
import { SendSpinner } from '../../SendSpinner'

export type EditorMode = 'page'

type EditorTopbarUser = {
  name: string
  avatarUrl: string | null
  lycheeCount?: number | null
}

type EditorTopbarProps = {
  currentUser: EditorTopbarUser | null
  openGuide: () => void
  openFeedback: () => void
  openAuth: (mode?: 'login' | 'register') => void
  openProfile: () => void
}

function getEditorAvatarStyle(imageUrl: string): CSSProperties {
  return {
    backgroundImage: `url("${imageUrl.replace(/"/g, '\\"')}")`,
  }
}

function EditorHomeTopbar({
  currentUser,
  openGuide,
  openFeedback,
  openAuth,
  openProfile,
}: EditorTopbarProps) {
  return (
    <header className="topbar html-editor-topbar">
      <a className="brand" href="/" aria-label="回到主页">
        <span className="brand-lockup">
          <img className="brand-icon" src="/favicon.svg" alt="" aria-hidden="true" />
          <strong className="brand-wordmark">Aha！灵光一现</strong>
        </span>
      </a>
      <div className="top-actions">
        <button className="icon-text" type="button" onClick={openGuide}>使用指南</button>
        <span className="top-action-divider" aria-hidden="true" />
        <button className="icon-text feedback-entry" type="button" onClick={openFeedback}>意见反馈</button>
        <span className="top-action-divider" aria-hidden="true" />
        {currentUser ? (
          <button className="profile-entry" type="button" onClick={openProfile} aria-label="个人中心">
            <span
              className="profile-entry-avatar"
              style={currentUser.avatarUrl ? getEditorAvatarStyle(currentUser.avatarUrl) : undefined}
              aria-hidden="true"
            >
              {currentUser.avatarUrl ? null : currentUser.name.trim().slice(0, 1) || '我'}
            </span>
            <span>{currentUser.name}</span>
          </button>
        ) : (
          <button className="profile-entry is-guest" type="button" onClick={() => openAuth('login')} aria-label="登录或注册">
            <span>登录 / 注册</span>
          </button>
        )}
      </div>
    </header>
  )
}

function HtmlEditorDisabledPage({ close }: { close: () => void }) {
  return (
    <section className="html-editor-page html-editor-disabled-page" aria-label="网页编辑暂不可用">
      <a className="feedback-brand" href="/" aria-label="回到主页">
        <span className="brand-lockup">
          <img className="brand-icon" src="/favicon.svg" alt="" aria-hidden="true" />
          <span>Aha！灵光一现</span>
        </span>
      </a>
      <button className="account-back feedback-route-back html-editor-disabled-back" type="button" onClick={close} aria-label="返回">
        <ChevronLeft size={22} />
        <strong>返回</strong>
        <span className="account-back-divider" aria-hidden="true" />
        <em>网页编辑</em>
      </button>
      <div className="html-editor-disabled-content" role="status" aria-live="polite">
        <img src="/favicon.svg" alt="" aria-hidden="true" />
        <p>功能正在完善中，请稍候</p>
      </div>
    </section>
  )
}

export function MemoryEditorPage({
  publishContext,
  currentUser,
  close,
  openGuide,
  openFeedback,
  openAuth,
  openProfile,
  initialDraft,
  publish,
}: {
  mode: EditorMode
  publishContext: AhaPublishContext
  currentUser: EditorTopbarUser | null
  close: () => void
  openGuide: () => void
  openFeedback: () => void
  openAuth: (mode?: 'login' | 'register') => void
  openProfile: () => void
  initialDraft?: HtmlDraftResponse | null
  publish: (publishContext: AhaPublishContext, text: string, mode: EditorMode, images?: File[], options?: { html?: string; imageUrls?: string[]; coverImageUrl?: string | null }) => Promise<boolean>
}) {
  return (
    <HtmlEditorPage
      publishContext={publishContext}
      currentUser={currentUser}
      close={close}
      openGuide={openGuide}
      openFeedback={openFeedback}
      openAuth={openAuth}
      openProfile={openProfile}
      initialDraft={initialDraft}
      publish={(targetContext, title, html, imageUrls, coverImageUrl) => (
        publish(targetContext, title, 'page', [], { html, imageUrls, coverImageUrl })
      )}
    />
  )
}

type HtmlEditorMode = 'preview' | 'code'
type HtmlMobilePanel = 'assistant' | HtmlEditorMode
type HtmlAssistantMessage = {
  id: number
  role: 'user' | 'assistant'
  text: string
  createdAt?: string | number
  htmlSnapshot?: string | null
  kind?: 'chat' | 'revision'
  revisionNo?: number | null
  revisionCurrent?: boolean
  restoredFromRevisionNo?: number | null
  images?: HtmlMessageImage[]
  remainingLycheeCount?: number | null
}

type HtmlMessageImage = {
  id: string
  name: string
  src: string
}

type HtmlToolQuestionDraft = {
  selectedOptionId?: string
  customText: string
  skipped?: boolean
}

type HtmlTemplateCategory = 'all' | 'profile' | 'confession' | 'club' | 'speech' | 'travel'

type HtmlTemplateItem = {
  id: string
  title: string
  excerpt: string
  category: HtmlTemplateCategory
  html: string
  imageUrl: string | null
  placeName: string | null
  authorName: string | null
  featured: boolean
}

type HtmlPublishPreviewState = {
  sessionId: string
  revisionNo: number | null
  title: string
  imageUrls: string[]
  coverImageUrl: string | null
}

type HtmlEditorLocalState = {
  version: 1
  savedAt: number
  assistantMessages: HtmlAssistantMessage[]
  activeToolQuestions: HtmlDraftToolQuestion[]
  toolQuestionDrafts: Record<string, HtmlToolQuestionDraft>
  toolQuestionIndex: number
  activeJobId: string | null
  activeSessionId: string | null
  activeRevisionNo: number | null
  activeTargetPostId: number | null
  workTitle: string
  assistantInput: string
}

type ProjectFileInput = File & {
  webkitRelativePath?: string
}

type PreparedProjectImport = {
  files: ProjectFileInput[]
  embeddedAssetCount: number
}

const templateCenterReturnKey = 'aha:html-template-center-return'
const templateItemsCacheKey = 'aha:html-template-items:v1'
const templateListCacheTtl = 60 * 60 * 1000
const templatePreviewCacheTtl = 24 * 60 * 60 * 1000
const htmlAssistantIntroText = '把一个创意、一个需求或者一个脑洞告诉 AI，它会帮你变成可以打开、可以互动、可以有自己审美的网页作品。'
const htmlAssistantThreadLimit = 32
const htmlEditorLocalStateVersion = 1
const htmlEditorLocalStateTtl = 7 * 24 * 60 * 60 * 1000
const embeddedProjectAssetDir = 'assets/lychee-embedded'
const dataImageUrlPattern = /data:image\/[a-zA-Z0-9.+-]+(?:;[a-zA-Z0-9.+-]+=[^;,]+)*;base64,[A-Za-z0-9+/=]+/g

function htmlEditorLocalStateKey(placeId: string, userName: string | null | undefined) {
  return `aha:html-editor-local:v1:${encodeURIComponent(userName || 'guest')}:${encodeURIComponent(placeId)}`
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function readHtmlEditorLocalState(key: string): HtmlEditorLocalState | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (!isPlainRecord(parsed) || parsed.version !== htmlEditorLocalStateVersion) return null
    const savedAt = Number(parsed.savedAt)
    if (!Number.isFinite(savedAt) || Date.now() - savedAt > htmlEditorLocalStateTtl) {
      localStorage.removeItem(key)
      return null
    }
    return {
      version: 1,
      savedAt,
      assistantMessages: Array.isArray(parsed.assistantMessages) ? parsed.assistantMessages as HtmlAssistantMessage[] : [],
      activeToolQuestions: Array.isArray(parsed.activeToolQuestions) ? parsed.activeToolQuestions as HtmlDraftToolQuestion[] : [],
      toolQuestionDrafts: isPlainRecord(parsed.toolQuestionDrafts) ? parsed.toolQuestionDrafts as Record<string, HtmlToolQuestionDraft> : {},
      toolQuestionIndex: Math.max(0, Number(parsed.toolQuestionIndex) || 0),
      activeJobId: typeof parsed.activeJobId === 'string' && parsed.activeJobId.trim() ? parsed.activeJobId : null,
      activeSessionId: typeof parsed.activeSessionId === 'string' && parsed.activeSessionId.trim() ? parsed.activeSessionId : null,
      activeRevisionNo: typeof parsed.activeRevisionNo === 'number' ? parsed.activeRevisionNo : null,
      activeTargetPostId: typeof parsed.activeTargetPostId === 'number' ? parsed.activeTargetPostId : null,
      workTitle: typeof parsed.workTitle === 'string' ? parsed.workTitle : '',
      assistantInput: typeof parsed.assistantInput === 'string' ? parsed.assistantInput : '',
    }
  } catch {
    return null
  }
}

function writeHtmlEditorLocalState(key: string, state: HtmlEditorLocalState | null) {
  try {
    if (!state) {
      localStorage.removeItem(key)
      return
    }
    localStorage.setItem(key, JSON.stringify(state))
  } catch {
    // Local recovery is best-effort.
  }
}

function hasHtmlEditorLocalStateContent(state: HtmlEditorLocalState) {
  return Boolean(
    state.assistantMessages.length
      || state.activeToolQuestions.length
      || state.activeJobId
      || state.activeSessionId
      || state.workTitle.trim()
      || state.assistantInput.trim(),
  )
}

function inferProjectFileLanguage(path: string) {
  const cleanPath = path.toLowerCase().split('?')[0]
  if (cleanPath.endsWith('.css')) return 'css'
  if (cleanPath.endsWith('.js') || cleanPath.endsWith('.mjs')) return 'javascript'
  if (cleanPath.endsWith('.html') || cleanPath.endsWith('.htm')) return 'html'
  if (cleanPath.endsWith('.svg')) return 'svg'
  return 'text'
}

function shouldInjectHtmlPreviewRuntime(html: string) {
  if (/<script\b[^>]*\bdata-source-path=/i.test(html)) return false
  if (/\bScroll(?:Trigger|Smoother)\b/.test(html)) return false
  return true
}

function stableTextHash(value: string) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

type ProjectLanguage = 'html' | 'css' | 'js'

const projectLanguageOptions: Array<{ id: ProjectLanguage; label: string; path: string; language: string }> = [
  { id: 'html', label: 'HTML', path: 'index.html', language: 'html' },
  { id: 'css', label: 'CSS', path: 'style.css', language: 'css' },
  { id: 'js', label: 'JS', path: 'script.js', language: 'javascript' },
]

function projectLanguageForFile(file: HtmlDraftFile | undefined): ProjectLanguage | null {
  if (!file) return null
  if (file.language === 'css' || /\.css$/i.test(file.path)) return 'css'
  if (file.language === 'javascript' || /\.m?js$/i.test(file.path)) return 'js'
  if (file.language === 'html' || /\.html?$/i.test(file.path)) return 'html'
  return null
}

function projectLanguageLabel(file: HtmlDraftFile | undefined) {
  const language = projectLanguageForFile(file)
  return projectLanguageOptions.find((option) => option.id === language)?.label ?? '代码'
}

function cleanProjectPath(path: string) {
  return path.replace(/\\/g, '/').replace(/^\/+/, '').replace(/^\.\//, '').trim()
}

function projectFilePath(file: ProjectFileInput) {
  return cleanProjectPath(file.webkitRelativePath || file.name)
}

function projectPathDirname(path: string) {
  const cleanPath = cleanProjectPath(path)
  const slashIndex = cleanPath.lastIndexOf('/')
  return slashIndex >= 0 ? cleanPath.slice(0, slashIndex) : ''
}

function resolveProjectAssetPath(reference: string, fromPath: string) {
  const trimmed = reference.trim()
  if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('/')) return null
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(trimmed)) return null
  const assetPath = trimmed.split(/[?#]/)[0]
  if (!assetPath) return null
  const baseSegments = projectPathDirname(fromPath).split('/').filter(Boolean)
  const pathSegments = assetPath.split('/').filter(Boolean)
  const resolved: string[] = [...baseSegments]
  pathSegments.forEach((segment) => {
    if (segment === '.') return
    if (segment === '..') {
      resolved.pop()
      return
    }
    resolved.push(segment)
  })
  return cleanProjectPath(resolved.join('/'))
}

function isProjectImagePath(path: string) {
  return /\.(?:png|jpe?g|gif|webp|avif|svg)$/i.test(path.split(/[?#]/)[0])
}

function isProjectCodePath(path: string) {
  return /\.(?:html?|css)$/i.test(path)
}

function isProjectTextImportPath(path: string) {
  return /\.(?:html?|css|m?js|jsx|tsx|json|svg|txt|xml|webmanifest)$/i.test(path.split(/[?#]/)[0])
}

function makeProjectTextFile(path: string, content: string, type: string, lastModified?: number): ProjectFileInput {
  const file = new File([content], path.split('/').pop() || path || 'index.html', {
    type: type || 'text/plain',
    lastModified,
  }) as ProjectFileInput
  Object.defineProperty(file, 'webkitRelativePath', {
    configurable: true,
    value: path,
  })
  return file
}

function makeProjectBinaryFile(path: string, blob: Blob, type: string, lastModified?: number): ProjectFileInput {
  const file = new File([blob], path.split('/').pop() || path || 'asset', {
    type: type || blob.type || 'application/octet-stream',
    lastModified,
  }) as ProjectFileInput
  Object.defineProperty(file, 'webkitRelativePath', {
    configurable: true,
    value: path,
  })
  return file
}

function dataImageMimeType(dataUrl: string) {
  return /^data:([^;,]+)(?:;[^,]*)?,/i.exec(dataUrl)?.[1]?.toLowerCase() || 'image'
}

function dataImageExtension(dataUrl: string) {
  const mimeType = dataImageMimeType(dataUrl)
  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') return 'jpg'
  if (mimeType === 'image/png') return 'png'
  if (mimeType === 'image/webp') return 'webp'
  if (mimeType === 'image/gif') return 'gif'
  if (mimeType === 'image/avif') return 'avif'
  if (mimeType === 'image/svg+xml') return 'svg'
  if (mimeType === 'image/x-icon' || mimeType === 'image/vnd.microsoft.icon') return 'ico'
  return 'bin'
}

function uniqueEmbeddedAssetPath(existingPaths: Set<string>, index: number, extension: string) {
  let suffix = index
  let path = `${embeddedProjectAssetDir}/embedded-${suffix}.${extension}`
  while (existingPaths.has(path)) {
    suffix += 1
    path = `${embeddedProjectAssetDir}/embedded-${suffix}.${extension}`
  }
  existingPaths.add(path)
  return path
}

function relativeProjectReference(fromPath: string, targetPath: string) {
  const fromSegments = projectPathDirname(fromPath).split('/').filter(Boolean)
  const targetSegments = cleanProjectPath(targetPath).split('/').filter(Boolean)
  let sharedCount = 0
  while (
    sharedCount < fromSegments.length &&
    sharedCount < targetSegments.length &&
    fromSegments[sharedCount] === targetSegments[sharedCount]
  ) {
    sharedCount += 1
  }
  const upwardSegments = fromSegments.slice(sharedCount).map(() => '..')
  const downwardSegments = targetSegments.slice(sharedCount)
  return [...upwardSegments, ...downwardSegments].join('/') || targetSegments[targetSegments.length - 1] || cleanProjectPath(targetPath)
}

async function fileFromDataImageUrl(dataUrl: string, path: string): Promise<ProjectFileInput> {
  const response = await fetch(dataUrl)
  if (!response.ok) throw new Error('内嵌图片读取失败')
  const blob = await response.blob()
  return makeProjectBinaryFile(path, blob, blob.type || dataImageMimeType(dataUrl), Date.now())
}

function rewriteCssLocalAssetUrls(content: string, filePath: string, uploadedUrls: Map<string, string>) {
  return content.replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi, (match, quote: string, url: string) => {
    const resolvedPath = resolveProjectAssetPath(url, filePath)
    const uploadedUrl = resolvedPath ? uploadedUrls.get(resolvedPath) : null
    if (!uploadedUrl) return match
    return `url(${quote}${uploadedUrl}${quote})`
  })
}

function rewriteSrcSetLocalAssetUrls(value: string, filePath: string, uploadedUrls: Map<string, string>) {
  return value.split(',').map((item) => {
    const trimmed = item.trim()
    if (!trimmed) return item
    const [url, ...descriptors] = trimmed.split(/\s+/)
    const resolvedPath = resolveProjectAssetPath(url, filePath)
    const uploadedUrl = resolvedPath ? uploadedUrls.get(resolvedPath) : null
    return [uploadedUrl ?? url, ...descriptors].join(' ')
  }).join(', ')
}

function rewriteHtmlLocalAssetUrls(content: string, filePath: string, uploadedUrls: Map<string, string>) {
  const withAttributes = content
    .replace(/(\b(?:src|poster)\s*=\s*)(["'])([^"']+)\2/gi, (match, prefix: string, quote: string, url: string) => {
      const resolvedPath = resolveProjectAssetPath(url, filePath)
      const uploadedUrl = resolvedPath ? uploadedUrls.get(resolvedPath) : null
      return uploadedUrl ? `${prefix}${quote}${uploadedUrl}${quote}` : match
    })
    .replace(/(\bsrcset\s*=\s*)(["'])([^"']+)\2/gi, (match, prefix: string, quote: string, value: string) => {
      const nextValue = rewriteSrcSetLocalAssetUrls(value, filePath, uploadedUrls)
      return nextValue === value ? match : `${prefix}${quote}${nextValue}${quote}`
    })
  return rewriteCssLocalAssetUrls(withAttributes, filePath, uploadedUrls)
}

async function prepareProjectFilesForImport(files: ProjectFileInput[]): Promise<PreparedProjectImport> {
  const entries = files.map((file) => ({ file, path: projectFilePath(file) })).filter((entry) => entry.path)
  const existingPaths = new Set(entries.map((entry) => entry.path))
  const embeddedAssets = new Map<string, { path: string; file: ProjectFileInput }>()
  const preparedFiles: ProjectFileInput[] = []
  for (const entry of entries) {
    if (!isProjectTextImportPath(entry.path)) {
      preparedFiles.push(entry.file)
      continue
    }
    const content = await entry.file.text()
    const matches = Array.from(new Set(content.match(dataImageUrlPattern) ?? []))
    if (!matches.length) {
      preparedFiles.push(entry.file)
      continue
    }

    let nextContent = content
    for (const dataUrl of matches) {
      let embeddedAsset = embeddedAssets.get(dataUrl)
      if (!embeddedAsset) {
        const path = uniqueEmbeddedAssetPath(existingPaths, embeddedAssets.size + 1, dataImageExtension(dataUrl))
        embeddedAsset = {
          path,
          file: await fileFromDataImageUrl(dataUrl, path),
        }
        embeddedAssets.set(dataUrl, embeddedAsset)
      }
      nextContent = nextContent.split(dataUrl).join(relativeProjectReference(entry.path, embeddedAsset.path))
    }
    preparedFiles.push(makeProjectTextFile(entry.path, nextContent, entry.file.type, entry.file.lastModified))
  }
  return {
    files: [...preparedFiles, ...Array.from(embeddedAssets.values()).map((asset) => asset.file)],
    embeddedAssetCount: embeddedAssets.size,
  }
}

function normalizeProjectFiles(files: HtmlDraftFile[]): HtmlDraftFile[] {
  const unique = new Map<string, HtmlDraftFile>()
  files.forEach((file) => {
    const path = cleanProjectPath(file.path)
    if (!path) return
    unique.set(path, {
      path,
      language: file.language || inferProjectFileLanguage(path),
      content: file.content ?? '',
    })
  })
  return Array.from(unique.values()).sort((left, right) => {
    if (left.path === 'index.html') return -1
    if (right.path === 'index.html') return 1
    return left.path.localeCompare(right.path)
  })
}

function projectFilesSignature(files: HtmlDraftFile[]) {
  return stableTextHash(normalizeProjectFiles(files)
    .map((file) => `${file.path}\0${file.language}\0${file.content}`)
    .join('\n'))
}

function htmlFileFromCode(html: string): HtmlDraftFile[] {
  return html.trim() ? [{ path: 'index.html', language: 'html', content: html }] : []
}

function findDefaultProjectFilePath(files: HtmlDraftFile[]) {
  return files.find((file) => file.path === 'index.html')?.path ??
    files.find((file) => file.language === 'html')?.path ??
    files[0]?.path ??
    'index.html'
}

function upsertProjectFile(files: HtmlDraftFile[], path: string, content: string) {
  const cleanPath = cleanProjectPath(path) || 'index.html'
  const language = inferProjectFileLanguage(cleanPath)
  const source = files.length ? files : [{ path: cleanPath, language, content: '' }]
  let found = false
  const nextFiles = source.map((file) => {
    if (file.path !== cleanPath) return file
    found = true
    return { ...file, language: file.language || language, content }
  })
  if (!found) nextFiles.push({ path: cleanPath, language, content })
  return normalizeProjectFiles(nextFiles)
}

function getProjectFilesWithActiveContent(files: HtmlDraftFile[], activePath: string, activeContent: string) {
  if (!files.length && !activeContent.trim()) return []
  return upsertProjectFile(files, activePath, activeContent)
}

function findProjectLanguageFile(files: HtmlDraftFile[], language: ProjectLanguage) {
  if (language === 'html') {
    return files.find((file) => file.path === 'index.html') ??
      files.find((file) => projectLanguageForFile(file) === 'html')
  }
  return files.find((file) => projectLanguageForFile(file) === language)
}

function escapeStyleEnd(value: string) {
  return value.replace(/<\/style/gi, '<\\/style')
}

function escapeScriptEnd(value: string) {
  return value.replace(/<\/script/gi, '<\\/script')
}

function normalizeProjectReference(value: string, fromPath = '') {
  try {
    const parsed = new URL(value, window.location.origin)
    if (parsed.origin === window.location.origin) return cleanProjectPath(decodeURIComponent(parsed.pathname))
  } catch {
    // Relative paths are handled below.
  }
  const resolvedPath = resolveProjectAssetPath(value, fromPath)
  if (resolvedPath) return resolvedPath
  return cleanProjectPath(value.split('#')[0].split('?')[0])
}

function stripLocalProjectReferences(html: string, files: HtmlDraftFile[], fromPath: string) {
  const paths = new Set(files.map((file) => file.path))
  const withoutLocalStyles = html.replace(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi, (match, href) => {
    const path = normalizeProjectReference(String(href), fromPath)
    return paths.has(path) && /\.css$/i.test(path) ? '' : match
  })
  return withoutLocalStyles.replace(/<script\b[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi, (match, src) => {
    const path = normalizeProjectReference(String(src), fromPath)
    return paths.has(path) && /\.m?js$/i.test(path) ? '' : match
  })
}

function injectBeforeClosingTag(html: string, tag: 'head' | 'body', content: string) {
  if (!content.trim()) return html
  const closeTag = new RegExp(`</${tag}>`, 'i')
  if (closeTag.test(html)) return html.replace(closeTag, `${content}\n</${tag}>`)
  return `${html}\n${content}`
}

function buildProjectPreviewHtml(files: HtmlDraftFile[]) {
  const normalizedFiles = normalizeProjectFiles(files)
  const indexFile = normalizedFiles.find((file) => file.path === 'index.html') ??
    normalizedFiles.find((file) => file.language === 'html')
  const html = stripLocalProjectReferences(indexFile?.content ?? '', normalizedFiles, indexFile?.path ?? 'index.html')
  const css = normalizedFiles
    .filter((file) => file.path !== indexFile?.path && (file.language === 'css' || /\.css$/i.test(file.path)))
    .filter((file) => file.content.trim())
    .map((file) => `<style data-lychee-project-file="${file.path}">\n${escapeStyleEnd(file.content)}\n</style>`)
    .join('\n')
  const js = normalizedFiles
    .filter((file) => file.path !== indexFile?.path && (file.language === 'javascript' || /\.m?js$/i.test(file.path)))
    .filter((file) => file.content.trim())
    .map((file) => `<script data-lychee-project-file="${file.path}">\n${escapeScriptEnd(file.content)}\n</script>`)
    .join('\n')
  return injectBeforeClosingTag(injectBeforeClosingTag(html, 'head', css), 'body', js)
}

function cleanReplacementValue(value: string) {
  return value
    .trim()
    .replace(/^[“”"'「」『』《》【】\s]+/, '')
    .replace(/[“”"'「」『』《》【】。！？!，,.\s]+$/, '')
}

function parseSimpleReplacementPrompt(prompt: string) {
  const normalized = prompt.replace(/\s+/g, ' ').trim()
  const patterns = [
    /^(?:把|将)\s+(.+?)\s+(?:改成|改为|换成|替换成|变成)\s+(.+?)$/u,
    /^(?:把|将)(.+?)(?:改成|改为|换成|替换成|变成)(.+?)$/u,
    /^(.+?)\s*(?:改成|改为|换成|替换成|变成)\s*(.+?)$/u,
  ]
  for (const pattern of patterns) {
    const match = normalized.match(pattern)
    if (!match) continue
    const from = cleanReplacementValue(match[1] ?? '')
    const to = cleanReplacementValue(match[2] ?? '')
    if (from && to && from !== to) return { from, to }
  }
  return null
}

function applySimpleReplacementPrompt(prompt: string, files: HtmlDraftFile[]) {
  const replacement = parseSimpleReplacementPrompt(prompt)
  if (!replacement || !files.length) return null
  let count = 0
  const nextFiles = normalizeProjectFiles(files).map((file) => {
    const occurrences = file.content.split(replacement.from).length - 1
    if (occurrences <= 0) return file
    count += occurrences
    return { ...file, content: file.content.split(replacement.from).join(replacement.to) }
  })
  return count > 0 ? { ...replacement, count, files: nextFiles } : null
}

function isHtmlAiUnavailableError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return message.includes('AI_MODEL_UNAVAILABLE') ||
    message.includes('AI HTML 生成服务暂时不可用') ||
    message.includes('返回 502')
}

function isHtmlDraftValidationError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return message.includes('VALIDATION_ERROR') || message.includes('返回 400')
}

function isCoverImageReviewPendingError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return message.includes('图片已提交人工审核') || message.includes('请更换图片或稍后再试')
}

function formatHtmlAiError(error: unknown) {
  if (isHtmlAiUnavailableError(error)) return 'AI HTML 生成服务暂时不可用，请稍后再试。'
  return error instanceof Error ? error.message : String(error)
}

type HtmlTemplateItemsCache = {
  savedAt: number
  items: HtmlTemplateItem[]
}

function readTemplateItemsCache(): HtmlTemplateItemsCache | null {
  try {
    const raw = localStorage.getItem(templateItemsCacheKey)
    return raw ? JSON.parse(raw) as HtmlTemplateItemsCache : null
  } catch {
    return null
  }
}

function writeTemplateItemsCache(items: HtmlTemplateItem[]) {
  try {
    localStorage.setItem(templateItemsCacheKey, JSON.stringify({ savedAt: Date.now(), items } satisfies HtmlTemplateItemsCache))
  } catch {
    // Template fetching still works when storage is unavailable.
  }
}
const htmlStorageFallbackCount = 0
const htmlTemplateCategories: Array<{ id: HtmlTemplateCategory; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'profile', label: '个人主页' },
  { id: 'confession', label: '表白页' },
  { id: 'club', label: '社团招新' },
  { id: 'speech', label: '演讲叙事' },
  { id: 'travel', label: '旅行记录' },
]

function CopyReplyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      className="ai-copy-button"
      aria-label={copied ? '已复制' : '复制'}
      title={copied ? '已复制' : '复制'}
      onClick={async () => {
        await copyTextToClipboard(text)
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1400)
      }}
    >
      {copied ? <Check size={17} /> : <Copy size={17} />}
    </button>
  )
}

async function copyTextToClipboard(text: string) {
  const trimmed = text.trim()
  if (!trimmed) return
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(trimmed)
    return
  }
  const textarea = document.createElement('textarea')
  textarea.value = trimmed
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.left = '-9999px'
  document.body.appendChild(textarea)
  textarea.select()
  document.execCommand('copy')
  document.body.removeChild(textarea)
}

function messageTimeLabel(value: HtmlAssistantMessage['createdAt']) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function messageSortTime(value: HtmlAssistantMessage['createdAt']) {
  const date = value ? new Date(value) : new Date(0)
  const time = date.getTime()
  return Number.isNaN(time) ? 0 : time
}

function sessionExcerpt(session: HtmlDraftSessionSummary) {
  const text = displayUserPrompt(session.lastMessage || session.plainBody || '')
  return text.replace(/\s+/g, ' ').trim() || '暂无会话摘要'
}

function revisionEventText(revision: HtmlDraftRevisionSummary) {
  if (revision.restoredFromRevisionNo != null) {
    return `已从第 ${revision.restoredFromRevisionNo} 版回退，并创建第 ${revision.revisionNo} 版。`
  }
  const summary = (revision.changeSummary || revision.plainBody || '').replace(/\s+/g, ' ').trim()
  return summary ? `已创建第 ${revision.revisionNo} 版：${summary}` : `已创建第 ${revision.revisionNo} 版。`
}

function revisionEventMessage(revision: HtmlDraftRevisionSummary): HtmlAssistantMessage {
  return {
    id: -revision.revisionNo,
    role: 'assistant',
    kind: 'revision',
    text: revisionEventText(revision),
    createdAt: revision.createdAt,
    revisionNo: revision.revisionNo,
    revisionCurrent: revision.current,
    restoredFromRevisionNo: revision.restoredFromRevisionNo,
  }
}

function mergeAssistantThreadMessages(
  messages: HtmlAssistantMessage[],
  revisions: HtmlDraftRevisionSummary[],
) {
  const messageRevisionNos = new Set(
    messages
      .map((message) => message.revisionNo)
      .filter((revisionNo): revisionNo is number => typeof revisionNo === 'number'),
  )
  const revisionMessages = revisions
    .filter((revision) => !messageRevisionNos.has(revision.revisionNo))
    .map(revisionEventMessage)
  return [...messages, ...revisionMessages]
    .filter((message) => message.text.trim())
    .sort((left, right) => messageSortTime(left.createdAt) - messageSortTime(right.createdAt) || left.id - right.id)
    .slice(-htmlAssistantThreadLimit)
}

function messagesFromDraftSession(detail: HtmlDraftSessionDetail): HtmlAssistantMessage[] {
  return detail.messages
    .map((message, index) => {
      const role: HtmlAssistantMessage['role'] = message.role.toUpperCase() === 'USER' ? 'user' : 'assistant'
      const sourceText = message.content?.trim() ?? ''
      const images = role === 'user' ? messageImagesFromText(sourceText) : []
      const text = role === 'user'
        ? displayUserPrompt(sourceText)
        : message.content?.trim() || message.plainBodySnapshot?.trim() || (message.htmlSnapshot ? '已生成一版 HTML 草稿。' : '')
      return text ? {
        id: Number(message.id) || Date.now() + index,
        role,
        text,
        createdAt: message.createdAt,
        htmlSnapshot: message.htmlSnapshot,
        images: images.length ? images : undefined,
      } as HtmlAssistantMessage : null
    })
    .filter((message): message is HtmlAssistantMessage => Boolean(message))
    .slice(-htmlAssistantThreadLimit)
}

function guessImageType(url: string) {
  const cleanUrl = url.split('?')[0].toLowerCase()
  if (cleanUrl.endsWith('.png')) return 'image/png'
  if (cleanUrl.endsWith('.webp')) return 'image/webp'
  return 'image/jpeg'
}

function imageNameFromUrl(url: string, index: number) {
  try {
    const pathname = new URL(url, window.location.origin).pathname
    const name = decodeURIComponent(pathname.split('/').filter(Boolean).pop() ?? '')
    return name || `已上传图片 ${index + 1}`
  } catch {
    return `已上传图片 ${index + 1}`
  }
}

function uniqueMessageImages(images: HtmlMessageImage[]) {
  const seen = new Set<string>()
  return images.filter((image) => {
    if (!image.src || seen.has(image.src)) return false
    seen.add(image.src)
    return true
  })
}

function messageImagesFromText(text: string): HtmlMessageImage[] {
  const urls = text.match(/https?:\/\/[^\s"'<>]+?\.(?:png|jpe?g|webp)(?:\?[^\s"'<>]*)?/gi) ?? []
  return uniqueMessageImages(urls.map((url, index) => ({
    id: `text-image-${index}-${url}`,
    name: imageNameFromUrl(url, index),
    src: url,
  })))
}

function displayUserPrompt(text: string) {
  const markers = [
    '\n\n可用图片资源只能使用这些地址：',
    '\n\n请输出完整单文件 HTML',
    '可用图片资源只能使用这些地址：',
    '请输出完整单文件 HTML',
  ]
  const index = markers
    .map((marker) => text.indexOf(marker))
    .filter((position) => position >= 0)
    .sort((a, b) => a - b)[0]
  return (typeof index === 'number' ? text.slice(0, index) : text).trim() || text
}

function clampEditorSplit(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function stripHtmlForTemplate(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim()
}

function templateCategoryForText(text: string): HtmlTemplateCategory {
  const source = text.toLowerCase()
  if (/旅行|游记|日本|路线|旅程|山水|travel|trip/.test(source)) return 'travel'
  if (/社团|招新|摄影|协会|加入|club/.test(source)) return 'club'
  if (/演讲|叙事|故事|时光|回忆|speech|story/.test(source)) return 'speech'
  if (/表白|心动|love|喜欢|告白/.test(source)) return 'confession'
  if (/个人|主页|简历|介绍|profile|portfolio/.test(source)) return 'profile'
  return 'profile'
}

function mapApiTemplate(template: HtmlTemplateResponse): HtmlTemplateItem {
  const html = template.html || ''
  const text = template.description || template.plainBody || stripHtmlForTemplate(html)
  const excerpt = text.length > 58 ? `${text.slice(0, 58)}...` : text || '精选 HTML 页面模板，可以直接套用后继续修改。'
  const id = String(template.id)
  return {
    id,
    title: template.title || `模板 ${id}`,
    excerpt,
    category: templateCategoryForText(`${template.title} ${excerpt} ${template.placeName ?? ''}`),
    html,
    imageUrl: template.coverImageUrl,
    placeName: template.placeName,
    authorName: template.author?.nickname ?? null,
    featured: template.featured,
  }
}

function sessionDisplayTitle(session: HtmlDraftSessionSummary) {
  return displayUserPrompt(session.title).replace(/\s+/g, ' ').trim() || '未命名会话'
}

function removePreviewRuntime(html: string) {
  if (!html.trim()) return ''
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll('script').forEach((script) => script.remove())
  doc.querySelectorAll('*').forEach((element) => {
    Array.from(element.attributes).forEach((attr) => {
      if (/^on/i.test(attr.name)) element.removeAttribute(attr.name)
    })
  })
  doc.querySelectorAll('video, audio').forEach((media) => {
    media.removeAttribute('autoplay')
  })
  return doc.documentElement.outerHTML
}

function HtmlTemplateCard({
  template,
  templateActionId,
  openPreview,
  useTemplate,
}: {
  template: HtmlTemplateItem
  templateActionId: string | null
  openPreview: (templateId: string) => void
  useTemplate: (template: HtmlTemplateItem) => void
}) {
  const previewSrcDoc = useMemo(() => (
    getHtmlScreenshotSrcDoc(removePreviewRuntime(template.html), { enforceCsp: false, injectRuntime: false })
  ), [template.html])

  return (
    <article className="html-template-card">
      <div className="html-template-card-preview">
        {template.imageUrl ? (
          <img
            src={template.imageUrl}
            alt=""
            aria-hidden="true"
          />
        ) : template.html.trim() ? (
          <iframe
            title={`${template.title} 模板预览`}
            sandbox="allow-scripts allow-popups"
            srcDoc={previewSrcDoc}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="html-template-card-placeholder" aria-hidden="true">
            <ImageIcon size={28} />
          </div>
        )}
      </div>
      <h2>{template.title}</h2>
      <div className="html-template-card-meta">
        {template.featured ? <span>精选</span> : null}
        {template.placeName ? <span>{template.placeName}</span> : null}
        {template.authorName ? <span>{template.authorName}</span> : null}
      </div>
      <p>{template.excerpt}</p>
      <div className="html-template-card-actions">
        <button type="button" onClick={() => openPreview(template.id)}>
          <Eye size={17} />
          <span>预览</span>
        </button>
        <button type="button" onClick={() => useTemplate(template)} disabled={Boolean(templateActionId)}>
          <span>{templateActionId === template.id ? '创建中' : '使用模板'}</span>
        </button>
      </div>
    </article>
  )
}

function normalizeRestorableUploadedImageUrl(url: string) {
  const trimmed = url.trim()
  if (!trimmed || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return null
  try {
    const parsed = new URL(trimmed, window.location.origin)
    const isPlatformMedia = parsed.pathname.startsWith('/api/media/') || parsed.pathname.startsWith('/media/')
    const isPostStorageMedia = /\/posts\/\d{4}\/\d{2}\/\d{2}\//.test(parsed.pathname)
    const isWebProjectStorageMedia = /\/web-projects\/\d{4}\/\d{2}\/\d{2}\//.test(parsed.pathname)
    if (!isPlatformMedia && !isPostStorageMedia && !isWebProjectStorageMedia) return null
    if (parsed.origin === window.location.origin || isPlatformMedia) return `${parsed.pathname}${parsed.search}${parsed.hash}`
    return trimmed
  } catch {
    return null
  }
}

function isRestorableUploadedImageUrl(url: string) {
  return Boolean(normalizeRestorableUploadedImageUrl(url))
}

function getRestorableUploadedImageUrls(
  html: string,
  resources: HtmlImageResource[],
  backendUrls: string[],
) {
  return Array.from(new Set([
    ...resources.map((resource) => resource.address),
    ...backendUrls,
    ...getHtmlEmbeddedResourceUrls(html),
  ].flatMap((url) => {
    const normalized = normalizeRestorableUploadedImageUrl(url)
    return normalized ? [normalized] : []
  }))).slice(0, 20)
}

function restoreImageResourcesFromHtml(html: string): HtmlImageResource[] {
  return getHtmlEmbeddedResourceUrls(html).filter(isRestorableUploadedImageUrl).slice(0, 9).map((url, index) => {
    const normalizedUrl = normalizeRestorableUploadedImageUrl(url) ?? url
    const type = guessImageType(url)
    const name = imageNameFromUrl(url, index)
    return {
      id: makeClientId(),
      file: new File([], name, { type }),
      name,
      address: normalizedUrl,
      dataUrl: normalizedUrl,
      size: '已上传',
      type,
    }
  })
}

function htmlDraftBackendResourceUrls(draft: {
  externalScripts?: string[]
  externalStylesheets?: string[]
  externalAssets?: string[]
}) {
  return Array.from(new Set([
    ...(draft.externalScripts ?? []),
    ...(draft.externalStylesheets ?? []),
    ...(draft.externalAssets ?? []),
  ].filter((url): url is string => Boolean(url?.trim()))))
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

function isHtmlDraftJobTerminal(job: HtmlDraftJobResponse) {
  return job.status === 'COMPLETED' || job.status === 'FAILED' || job.status === 'CANCELED'
}

function isHtmlDraftJobWaiting(job: HtmlDraftJobResponse) {
  return job.status === 'WAITING_USER_INPUT'
}

function htmlDraftJobStatusLine(job: HtmlDraftJobResponse) {
  const label = job.message.trim() || job.stage || job.status
  if (!label) return ''
  return typeof job.progress === 'number' ? `${job.progress}% ${label}` : label
}

function normalizedAssistantStatusLine(line: string) {
  return line.trim().replace(/^\d+%\s*/, '')
}

function toolQuestionsFromJob(job: HtmlDraftJobResponse): HtmlDraftToolQuestion[] {
  const total = job.clarifyingQuestions.length
  return job.clarifyingQuestions.map((question, index) => ({
    id: question.id,
    title: question.question,
    current: index + 1,
    total,
    options: question.options.map((option) => ({
      id: option.id,
      label: option.label,
      description: option.description,
    })),
    allowOther: question.allowCustom,
    allowSkip: true,
  }))
}

function HtmlEditorPage({
  publishContext,
  currentUser,
  close,
  openGuide,
  openFeedback,
  openAuth,
  openProfile,
  initialDraft,
  publish,
}: {
  publishContext: AhaPublishContext
  currentUser: EditorTopbarUser | null
  close: () => void
  openGuide: () => void
  openFeedback: () => void
  openAuth: (mode?: 'login' | 'register') => void
  openProfile: () => void
  initialDraft?: HtmlDraftResponse | null
  publish: (publishContext: AhaPublishContext, title: string, html: string, imageUrls?: string[], coverImageUrl?: string | null) => Promise<boolean>
}) {
  const [code, setCode] = useState('')
  const [projectFiles, setProjectFiles] = useState<HtmlDraftFile[]>([])
  const [activeFilePath, setActiveFilePath] = useState('index.html')
  const [editorMode, setEditorMode] = useState<HtmlEditorMode>('preview')
  const [mobilePanel, setMobilePanel] = useState<HtmlMobilePanel>('assistant')
  const previewDevice = 'desktop'
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [templateCenterOpen, setTemplateCenterOpen] = useState(() => {
    try {
      const shouldOpen = sessionStorage.getItem(templateCenterReturnKey) === '1'
      if (shouldOpen) sessionStorage.removeItem(templateCenterReturnKey)
      return shouldOpen
    } catch {
      return false
    }
  })
  const [templateItems, setTemplateItems] = useState<HtmlTemplateItem[]>([])
  const [templateLoading, setTemplateLoading] = useState(false)
  const [templateNotice, setTemplateNotice] = useState('')
  const [templateQuery, setTemplateQuery] = useState('')
  const [templateCategory, setTemplateCategory] = useState<HtmlTemplateCategory>('all')
  const [editorSplitPercent, setEditorSplitPercent] = useState(52)
  const [editorSplitResizing, setEditorSplitResizing] = useState(false)
  const [activeToolQuestions, setActiveToolQuestions] = useState<HtmlDraftToolQuestion[]>([])
  const [toolQuestionDrafts, setToolQuestionDrafts] = useState<Record<string, HtmlToolQuestionDraft>>({})
  const [toolQuestionIndex, setToolQuestionIndex] = useState(0)
  const [activeJobId, setActiveJobId] = useState<string | null>(null)
  const [remainingLycheeCount, setRemainingLycheeCount] = useState<number | null>(currentUser?.lycheeCount ?? null)
  const [assistantInput, setAssistantInput] = useState(() => {
    try {
      const seed = sessionStorage.getItem('aha:create-seed') ?? ''
      if (seed) sessionStorage.removeItem('aha:create-seed')
      return seed
    } catch {
      return ''
    }
  })
  const [imageResources, setImageResources] = useState<HtmlImageResource[]>([])
  const [assistantRunning, setAssistantRunning] = useState(false)
  const [promptOptimizing, setPromptOptimizing] = useState(false)
  const [assistantMessages, setAssistantMessages] = useState<HtmlAssistantMessage[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [publishNotice, setPublishNotice] = useState('')
  const [workTitle, setWorkTitle] = useState('')
  const [publishPreview, setPublishPreview] = useState<HtmlPublishPreviewState | null>(null)
  const [publishPreviewError, setPublishPreviewError] = useState('')
  const [publishPreviewCoverUploading, setPublishPreviewCoverUploading] = useState(false)
  const [localStateReady, setLocalStateReady] = useState(false)
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [activeRevisionNo, setActiveRevisionNo] = useState<number | null>(null)
  const [activeTargetPostId, setActiveTargetPostId] = useState<number | null>(null)
  const [previewDocumentUrl, setPreviewDocumentUrl] = useState<string | null>(null)
  const [backendResourceUrls, setBackendResourceUrls] = useState<string[]>([])
  const [draftSessions, setDraftSessions] = useState<HtmlDraftSessionSummary[]>([])
  const [draftRevisions, setDraftRevisions] = useState<HtmlDraftRevisionSummary[]>([])
  const [sessionLoading, setSessionLoading] = useState(false)
  const [sessionActionId, setSessionActionId] = useState<string | null>(null)
  const [openingSessionId, setOpeningSessionId] = useState<string | null>(null)
  const [revisionActionId, setRevisionActionId] = useState<number | null>(null)
  const [sessionNotice, setSessionNotice] = useState('')
  const [openSessionMenuId, setOpenSessionMenuId] = useState<string | null>(null)
  const [sessionMenuPosition, setSessionMenuPosition] = useState<{ top: number; left: number } | null>(null)
  const [confirmDeleteSessionId, setConfirmDeleteSessionId] = useState<string | null>(null)
  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(null)
  const [renameDraftTitle, setRenameDraftTitle] = useState('')
  const [templateActionId, setTemplateActionId] = useState<string | null>(null)
  const [codeMenuOpen, setCodeMenuOpen] = useState(false)
  const imageResourcesRef = useRef<HtmlImageResource[]>([])
  const editorShellRef = useRef<HTMLElement | null>(null)
  const codeMenuRef = useRef<HTMLDivElement | null>(null)
  const publishNoticeTimerRef = useRef<number | null>(null)
  const activeJobAbortRef = useRef<AbortController | null>(null)
  const initialDraftSessionRef = useRef<string | null>(null)
  const assistantInputRef = useRef<HTMLTextAreaElement | null>(null)
  const projectUploadInputRef = useRef<HTMLInputElement | null>(null)
  const publishPreviewCoverInputRef = useRef<HTMLInputElement | null>(null)
  const lastSavedProjectSignatureRef = useRef('')
  const projectUploadInputId = `project-upload-${publishContext.id}`
  const imageUploadInputId = `image-upload-${publishContext.id}`
  const localStateKey = useMemo(
    () => htmlEditorLocalStateKey(publishContext.id, currentUser?.name ?? null),
    [currentUser?.name, publishContext.id],
  )

  const resetToolQuestions = () => {
    setActiveToolQuestions([])
    setToolQuestionDrafts({})
    setToolQuestionIndex(0)
  }

  const editorLayoutStyle = useMemo(() => ({
    '--html-chat-panel-size': `${editorSplitPercent}fr`,
    '--html-preview-panel-size': `${100 - editorSplitPercent}fr`,
  } as CSSProperties), [editorSplitPercent])
  const currentProjectFiles = useMemo(() => (
    getProjectFilesWithActiveContent(projectFiles, activeFilePath, code)
  ), [activeFilePath, code, projectFiles])
  const currentProjectHtml = useMemo(() => buildProjectPreviewHtml(currentProjectFiles), [currentProjectFiles])
  const activeProjectFile = currentProjectFiles.find((file) => file.path === activeFilePath)
  const activeCodeLanguageLabel = projectLanguageLabel(activeProjectFile)
  const threadMessages = useMemo(
    () => mergeAssistantThreadMessages(assistantMessages, draftRevisions),
    [assistantMessages, draftRevisions],
  )

  useEffect(() => {
    if (typeof currentUser?.lycheeCount === 'number') setRemainingLycheeCount(currentUser.lycheeCount)
  }, [currentUser?.lycheeCount])

  useEffect(() => {
    imageResourcesRef.current = imageResources
  }, [imageResources])

  useEffect(() => {
    return () => {
      activeJobAbortRef.current?.abort()
      imageResourcesRef.current.forEach((resource) => {
        if (resource.address.startsWith('blob:')) URL.revokeObjectURL(resource.address)
      })
      if (publishNoticeTimerRef.current) window.clearTimeout(publishNoticeTimerRef.current)
    }
  }, [])

  useEffect(() => {
    const input = assistantInputRef.current
    if (!input) return
    input.style.height = 'auto'
    input.style.height = `${Math.max(52, Math.min(input.scrollHeight, 132))}px`
  }, [assistantInput])

  useEffect(() => {
    const input = projectUploadInputRef.current
    if (!input) return
    input.setAttribute('webkitdirectory', '')
    input.setAttribute('directory', '')
  }, [])

  useEffect(() => {
    if (!codeMenuOpen) return undefined
    const close = (event: PointerEvent) => {
      if (codeMenuRef.current?.contains(event.target as Node)) return
      setCodeMenuOpen(false)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [codeMenuOpen])

  const setProjectFromFiles = useCallback((files: HtmlDraftFile[], markAsSaved = false) => {
    const nextFiles = normalizeProjectFiles(files)
    const nextPath = findDefaultProjectFilePath(nextFiles)
    const nextFile = nextFiles.find((file) => file.path === nextPath)
    if (markAsSaved) lastSavedProjectSignatureRef.current = projectFilesSignature(nextFiles)
    setProjectFiles(nextFiles)
    setActiveFilePath(nextPath)
    setCode(nextFile?.content ?? '')
  }, [])

  const setSingleHtmlProject = useCallback((html: string) => {
    setProjectFromFiles(htmlFileFromCode(html))
  }, [setProjectFromFiles])

  const updateActiveFileContent = useCallback((content: string) => {
    setCode(content)
    setPreviewDocumentUrl(null)
    setProjectFiles((files) => upsertProjectFile(files, activeFilePath, content))
  }, [activeFilePath])

  const selectProjectLanguage = useCallback((language: ProjectLanguage) => {
    const nextFiles = getProjectFilesWithActiveContent(projectFiles, activeFilePath, code)
    const option = projectLanguageOptions.find((item) => item.id === language) ?? projectLanguageOptions[0]
    const existingFile = findProjectLanguageFile(nextFiles, language)
    const file = existingFile ?? {
      path: option.path,
      language: option.language,
      content: '',
    }
    const normalizedFiles = existingFile ? nextFiles : normalizeProjectFiles([...nextFiles, file])
    setProjectFiles(normalizedFiles)
    setActiveFilePath(file.path)
    setCode(file.content)
    setPreviewDocumentUrl(null)
    setEditorMode('code')
    setMobilePanel('code')
    setCodeMenuOpen(false)
  }, [activeFilePath, code, projectFiles])

  const closeSessionMenu = useCallback(() => {
    setOpenSessionMenuId(null)
    setSessionMenuPosition(null)
  }, [])

  const openSessionMenu = (sessionId: string, event: MouseEvent<HTMLButtonElement>) => {
    if (openSessionMenuId === sessionId) {
      closeSessionMenu()
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const top = Math.max(12, Math.min(rect.bottom + 8, window.innerHeight - 142))
    const left = Math.max(12, Math.min(rect.right + 8, window.innerWidth - 150))
    setConfirmDeleteSessionId(null)
    setOpenSessionMenuId(sessionId)
    setSessionMenuPosition({ top, left })
  }

  const showPublishNotice = (message: string) => {
    setPublishNotice(message)
    if (publishNoticeTimerRef.current) window.clearTimeout(publishNoticeTimerRef.current)
    publishNoticeTimerRef.current = window.setTimeout(() => {
      setPublishNotice('')
      publishNoticeTimerRef.current = null
    }, 2600)
  }

  const getEditorSplitBounds = useCallback(() => {
    const shell = editorShellRef.current
    if (!shell) return null
    const shellRect = shell.getBoundingClientRect()
    const sidebarRect = shell.querySelector<HTMLElement>('.html-editor-sidebar')?.getBoundingClientRect()
    const sidebarWidth = sidebarRect?.width ?? (sidebarCollapsed ? 88 : 360)
    const handleWidth = 12
    const panelsWidth = Math.max(1, shellRect.width - sidebarWidth - handleWidth)
    const contentLeft = shellRect.left + sidebarWidth
    const minPanelWidth = Math.min(panelsWidth / 2, window.innerWidth * 0.2)
    const minPercent = (minPanelWidth / panelsWidth) * 100
    return { contentLeft, panelsWidth, minPanelWidth, minPercent }
  }, [sidebarCollapsed])

  const updateEditorSplit = useCallback((clientX: number) => {
    const bounds = getEditorSplitBounds()
    if (!bounds) return
    const { contentLeft, panelsWidth, minPanelWidth } = bounds
    const nextChatWidth = clampEditorSplit(clientX - contentLeft, minPanelWidth, panelsWidth - minPanelWidth)
    setEditorSplitPercent(Number(((nextChatWidth / panelsWidth) * 100).toFixed(1)))
  }, [getEditorSplitBounds])

  const beginEditorSplitResize = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (templateCenterOpen) return
    event.preventDefault()
    event.stopPropagation()
    setEditorSplitResizing(true)
    updateEditorSplit(event.clientX)
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture is optional; window listeners keep the drag responsive.
    }
    const previousCursor = document.body.style.cursor
    const previousUserSelect = document.body.style.userSelect
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    const finish = () => {
      document.body.style.cursor = previousCursor
      document.body.style.userSelect = previousUserSelect
      setEditorSplitResizing(false)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
    }

    const move = (moveEvent: PointerEvent) => {
      moveEvent.preventDefault()
      updateEditorSplit(moveEvent.clientX)
    }

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
  }, [templateCenterOpen, updateEditorSplit])

  const loadDraftSessions = useCallback(async () => {
    if (!currentUser) {
      setDraftSessions([])
      setSessionNotice('登录后可同步草稿会话')
      return
    }
    setSessionLoading(true)
    try {
      const page = await fetchHtmlDraftSessions({ page: 0, size: 20 })
      setDraftSessions(page.items)
      setSessionNotice('')
    } catch (error) {
      setSessionNotice(`草稿同步失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setSessionLoading(false)
    }
  }, [currentUser])

  const loadTemplateItems = useCallback(async () => {
    const cached = readTemplateItemsCache()
    const cacheAge = cached ? Date.now() - cached.savedAt : Number.POSITIVE_INFINITY
    const canUsePreviewCache = Boolean(cached && cacheAge <= templatePreviewCacheTtl)
    const canUseListCache = Boolean(cached && cacheAge <= templateListCacheTtl)
    if (cached && canUsePreviewCache) setTemplateItems(cached.items)
    if (cached && canUseListCache) {
      setTemplateNotice('')
      return
    }
    setTemplateLoading(!canUsePreviewCache)
    setTemplateNotice('')
    try {
      const page = await fetchHtmlTemplates({ page: 0, size: 50 })
      const unique = new Map<string, HtmlTemplateItem>()
      page.items
        .map(mapApiTemplate)
        .filter((item): item is HtmlTemplateItem => Boolean(item))
        .forEach((item) => {
          if (!unique.has(item.id)) unique.set(item.id, item)
        })
      const items = Array.from(unique.values()).slice(0, 24)
      setTemplateItems(items)
      writeTemplateItemsCache(items)
      setTemplateNotice('')
    } catch (error) {
      if (!canUsePreviewCache) setTemplateNotice(`模板同步失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setTemplateLoading(false)
    }
  }, [])

  useEffect(() => {
    if (sidebarCollapsed) return
    void loadDraftSessions()
  }, [loadDraftSessions, sidebarCollapsed])

  useEffect(() => {
    if (!templateCenterOpen || templateItems.length) return
    void loadTemplateItems()
  }, [loadTemplateItems, templateCenterOpen, templateItems.length])

  const pushAssistantMessage = (text: string, revisionNo?: number | null) => {
    setAssistantMessages((messages) => {
      const nextMessages: HtmlAssistantMessage[] = [
        ...messages,
        { id: Date.now(), role: 'assistant', text, createdAt: Date.now(), revisionNo },
      ]
      return nextMessages.slice(-htmlAssistantThreadLimit)
    })
  }

  const updateAssistantMessage = (
    id: number,
    text: string,
    nextRemainingLycheeCount?: number | null,
    htmlSnapshot?: string | null,
    revisionNo?: number | null,
  ) => {
    setAssistantMessages((messages) => messages.map((message) => (
      message.id === id ? {
        ...message,
        text,
        remainingLycheeCount: nextRemainingLycheeCount,
        htmlSnapshot,
        revisionNo: revisionNo ?? message.revisionNo,
      } : message
    )))
  }

  const reusableImageUrls = useMemo(() => (
    getRestorableUploadedImageUrls(currentProjectHtml, imageResources, backendResourceUrls)
  ), [backendResourceUrls, currentProjectHtml, imageResources])

  const resourceUrls = useMemo(() => {
    return Array.from(new Set([
      ...backendResourceUrls,
      ...getHtmlResourceUrls(imageResources),
      ...reusableImageUrls,
    ]))
  }, [backendResourceUrls, imageResources, reusableImageUrls])
  const previewCode = useMemo(() => {
    if (!currentProjectHtml.trim()) return ''
    return buildSandboxedHtmlSrcDoc(currentProjectHtml, {
      allowedResourceUrls: resourceUrls,
      enforceCsp: false,
      injectRuntime: shouldInjectHtmlPreviewRuntime(currentProjectHtml),
    })
  }, [currentProjectHtml, resourceUrls])
  const normalizedPreviewDocumentUrl = useMemo(() => normalizeBackendDocumentUrl(previewDocumentUrl), [previewDocumentUrl])
  const previewFrameKey = useMemo(() => (
    stableTextHash(`${previewCode}\n${normalizedPreviewDocumentUrl ?? ''}`)
  ), [normalizedPreviewDocumentUrl, previewCode])
  const previewIssue = useMemo(() => getHtmlPreviewIssue(currentProjectHtml, { allowedResourceUrls: resourceUrls }), [currentProjectHtml, resourceUrls])
  const handleProjectFolderImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []) as ProjectFileInput[]
    event.currentTarget.value = ''
    if (!files.length) return
    if (!currentUser) {
      setTemplateNotice('')
      pushAssistantMessage('登录后可导入网页项目。')
      openAuth('login')
      return
    }

    const hasIndex = files.some((file) => {
      const path = cleanProjectPath(file.webkitRelativePath || file.name).toLowerCase()
      return path === 'index.html' || path.endsWith('/index.html')
    })
    if (!hasIndex) {
      pushAssistantMessage('导入文件夹需要包含 index.html。')
      return
    }

    setAssistantRunning(true)
    pushAssistantMessage(`正在导入 ${files.length} 个项目文件...`)
    try {
      const result = await importHtmlDraftProject({
        files,
        placeId: publishContext.placeId,
      })
      if (!result.sessionId) throw new Error('后端没有返回草稿会话 ID')
      await openDraftSession(result.sessionId)
      setWorkTitle('')
      if (!sidebarCollapsed) void loadDraftSessions()
      const importMessage = result.warnings.length ? result.warnings[0] : '已打开新的草稿会话。'
      pushAssistantMessage(`项目已导入。${importMessage}`)
    } catch (error) {
      pushAssistantMessage(`导入失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setAssistantRunning(false)
    }
  }

  const handleImageResourceUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ''
    if (!selectedFiles.length) return

    const remainingSlots = Math.max(0, 9 - imageResources.length)
    const acceptedFiles: File[] = []
    for (const file of selectedFiles) {
      if (acceptedFiles.length >= remainingSlots) break
      const issue = validateHtmlImageResource(file, [
        ...imageResources,
        ...acceptedFiles.map((accepted) => ({
          id: accepted.name,
          file: accepted,
          name: accepted.name,
          address: '',
          dataUrl: '',
          size: formatFileSize(accepted.size),
          type: accepted.type || 'image',
        })),
      ])
      if (issue) {
        pushAssistantMessage(issue)
        continue
      }
      acceptedFiles.push(file)
    }
    if (selectedFiles.length > remainingSlots) pushAssistantMessage(`图片资源最多 ${remainingSlots + imageResources.length} 张。`)
    let nextResources: HtmlImageResource[] = []
    try {
      nextResources = await Promise.all(acceptedFiles.map(async (file) => {
        const [dataUrl, uploadedUrl] = await Promise.all([
          readFileAsDataUrl(file),
          uploadPostImage(file, { usage: 'HTML_PROJECT' }),
        ])
        return {
          id: makeClientId(),
          file,
          name: file.name,
          address: uploadedUrl,
          dataUrl,
          size: formatFileSize(file.size),
          type: file.type || 'image',
        }
      }))
    } catch (error) {
      pushAssistantMessage(`图片上传失败：${error instanceof Error ? error.message : String(error)}`)
      return
    }
    if (!nextResources.length) {
      pushAssistantMessage('图片资源已达 9 张上限。')
      return
    }
    setImageResources((resources) => [...resources, ...nextResources])
  }

  const startNewDraftSession = () => {
    setActiveSessionId(null)
    setPreviewDocumentUrl(null)
    setBackendResourceUrls([])
    setDraftRevisions([])
    setWorkTitle('')
    lastSavedProjectSignatureRef.current = ''
    setSingleHtmlProject('')
    setImageResources([])
    setAssistantInput('')
    setTemplateCenterOpen(false)
    resetToolQuestions()
    setActiveJobId(null)
    setActiveRevisionNo(null)
    setActiveTargetPostId(null)
    setOpeningSessionId(null)
    closeSessionMenu()
    setConfirmDeleteSessionId(null)
    setRenamingSessionId(null)
    setSessionNotice('')
    setAssistantMessages([])
  }

  const openDraftSession = async (sessionId: string) => {
    if (sessionActionId) return
    setSessionActionId(sessionId)
    setOpeningSessionId(sessionId)
    setActiveSessionId(sessionId)
    setActiveRevisionNo(null)
    setActiveTargetPostId(null)
    setPreviewDocumentUrl(null)
    setBackendResourceUrls([])
    setDraftRevisions([])
    setImageResources([])
    setProjectFromFiles([], true)
    setAssistantMessages([])
    setTemplateCenterOpen(false)
    resetToolQuestions()
    closeSessionMenu()
    setConfirmDeleteSessionId(null)
    setRenamingSessionId(null)
    setSessionNotice('')
    setMobilePanel('preview')
    setEditorMode('preview')
    try {
      const detail = await fetchHtmlDraftSession(sessionId)
      const files = detail.files.length ? detail.files : htmlFileFromCode(detail.currentHtml)
      const restoredResources = restoreImageResourcesFromHtml(buildProjectPreviewHtml(files))
      setActiveSessionId(detail.sessionId)
      setActiveRevisionNo(detail.currentRevisionNo)
      setActiveTargetPostId(detail.targetPostId)
      setPreviewDocumentUrl(detail.previewDocumentUrl)
      setBackendResourceUrls(htmlDraftBackendResourceUrls(detail))
      setDraftRevisions(detail.revisions)
      setWorkTitle(detail.title.trim() === '未命名草稿' ? '' : detail.title)
      setImageResources(restoredResources)
      setProjectFromFiles(files.map((file) => (
        file.language === 'html' || /\.html?$/i.test(file.path)
          ? { ...file, content: applyHtmlResourceContext(file.content, restoredResources) }
          : file
      )), true)
      setAssistantMessages(messagesFromDraftSession(detail))
      setTemplateCenterOpen(false)
      resetToolQuestions()
      closeSessionMenu()
      setConfirmDeleteSessionId(null)
      setRenamingSessionId(null)
      setSessionNotice('')
      setMobilePanel('preview')
      setEditorMode('preview')
      if (!detail.revisions.length) {
        void fetchHtmlDraftRevisions(detail.sessionId)
          .then(setDraftRevisions)
          .catch(() => undefined)
      }
    } catch (error) {
      setSessionNotice(`草稿载入失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setSessionActionId(null)
      setOpeningSessionId((current) => (current === sessionId ? null : current))
    }
  }

  const removeDraftSession = async (sessionId: string) => {
    if (sessionActionId) return
    setSessionActionId(sessionId)
    try {
      await deleteHtmlDraftSession(sessionId)
      setDraftSessions((sessions) => sessions.filter((session) => session.sessionId !== sessionId))
      if (activeSessionId === sessionId) startNewDraftSession()
      setSessionNotice('草稿会话已删除')
      setConfirmDeleteSessionId(null)
      closeSessionMenu()
    } catch (error) {
      setSessionNotice(`草稿删除失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setSessionActionId(null)
    }
  }

  const beginRenameSession = (session: HtmlDraftSessionSummary) => {
    setRenamingSessionId(session.sessionId)
    setRenameDraftTitle(session.title)
    closeSessionMenu()
    setConfirmDeleteSessionId(null)
  }

  const saveRenameSession = () => {
    if (!renamingSessionId) return
    const nextTitle = renameDraftTitle.trim()
    if (nextTitle) {
      setDraftSessions((sessions) => sessions.map((session) => (
        session.sessionId === renamingSessionId ? { ...session, title: nextTitle } : session
      )))
    }
    setRenamingSessionId(null)
    setRenameDraftTitle('')
  }

  const appendAssistantMessageLine = (
    id: number,
    line: string,
    nextRemainingLycheeCount?: number | null,
    htmlSnapshot?: string | null,
    revisionNo?: number | null,
  ) => {
    const cleanLine = line.trim()
    if (!cleanLine) return
    setAssistantMessages((messages) => messages.map((message) => {
      if (message.id !== id) return message
      const currentLines = message.text.split('\n').map((item) => item.trim()).filter(Boolean)
      const nextNormalizedLine = normalizedAssistantStatusLine(cleanLine)
      const hasSameRecentLine = currentLines
        .slice(-2)
        .some((line) => normalizedAssistantStatusLine(line) === nextNormalizedLine)
      const nextText = hasSameRecentLine
        ? message.text
        : [...currentLines, cleanLine].join('\n')
      return {
        ...message,
        text: nextText,
        remainingLycheeCount: nextRemainingLycheeCount ?? message.remainingLycheeCount,
        htmlSnapshot: htmlSnapshot ?? message.htmlSnapshot,
        revisionNo: revisionNo ?? message.revisionNo,
      }
    }))
  }

  const applyDraftResponseToEditor = (draft: HtmlDraftResponse) => {
    setActiveSessionId(draft.sessionId)
    setActiveRevisionNo(draft.revisionNo)
    setActiveTargetPostId(draft.targetPostId)
    setPreviewDocumentUrl(draft.previewDocumentUrl)
    setBackendResourceUrls(htmlDraftBackendResourceUrls(draft))
    if (draft.remainingLycheeCount != null) setRemainingLycheeCount(draft.remainingLycheeCount)
    const draftTitle = draft.title.trim()
    if (draftTitle) setWorkTitle((current) => current.trim() ? current : draftTitle)
    const files = draft.files.length ? draft.files : htmlFileFromCode(draft.html)
    if (!files.length) return ''
    const nextPreviewHtml = buildProjectPreviewHtml(files)
    const nextCode = applyHtmlResourceContext(nextPreviewHtml, imageResourcesRef.current)
    setProjectFromFiles(files.map((file) => (
      file.language === 'html' || /\.html?$/i.test(file.path)
        ? { ...file, content: applyHtmlResourceContext(file.content, imageResourcesRef.current) }
        : file
    )), true)
    return nextCode
  }

  useEffect(() => {
    if (!initialDraft?.sessionId || initialDraftSessionRef.current === initialDraft.sessionId) return
    initialDraftSessionRef.current = initialDraft.sessionId
    const files = initialDraft.files.length ? initialDraft.files : htmlFileFromCode(initialDraft.html)
    const restoredResources = restoreImageResourcesFromHtml(buildProjectPreviewHtml(files))
    setImageResources(restoredResources)
    setActiveSessionId(initialDraft.sessionId)
    setActiveRevisionNo(initialDraft.revisionNo)
    setActiveTargetPostId(initialDraft.targetPostId)
    setPreviewDocumentUrl(initialDraft.previewDocumentUrl)
    setBackendResourceUrls(htmlDraftBackendResourceUrls(initialDraft))
    if (initialDraft.remainingLycheeCount != null) setRemainingLycheeCount(initialDraft.remainingLycheeCount)
    if (initialDraft.title.trim()) setWorkTitle(initialDraft.title.trim())
    setProjectFromFiles(files.map((file) => (
      file.language === 'html' || /\.html?$/i.test(file.path)
        ? { ...file, content: applyHtmlResourceContext(file.content, restoredResources) }
        : file
    )), true)
    setDraftRevisions([])
    setAssistantMessages([])
    resetToolQuestions()
    setTemplateCenterOpen(false)
    setEditorMode('preview')
    setMobilePanel('preview')
    void fetchHtmlDraftRevisions(initialDraft.sessionId)
      .then(setDraftRevisions)
      .catch(() => undefined)
  }, [initialDraft])

  const setQuestionsFromJob = (job: HtmlDraftJobResponse) => {
    const questions = toolQuestionsFromJob(job)
    setActiveToolQuestions(questions)
    setToolQuestionIndex(0)
    setToolQuestionDrafts(() => {
      const drafts: Record<string, HtmlToolQuestionDraft> = {}
      questions.forEach((question) => {
        const recommended = job.recommendedDefaults[question.id]?.trim()
        const selectedOption = recommended
          ? question.options.find((option) => option.id === recommended || option.label === recommended)
          : null
        drafts[question.id] = {
          selectedOptionId: selectedOption?.id,
          customText: selectedOption?.label ?? recommended ?? '',
        }
      })
      return drafts
    })
  }

  const handleHtmlDraftJobSnapshot = (job: HtmlDraftJobResponse, statusMessageId: number) => {
    if (job.jobId) setActiveJobId(job.jobId)
    if (job.sessionId) setActiveSessionId(job.sessionId)
    setActiveRevisionNo(job.revisionNo)
    setActiveTargetPostId(job.targetPostId)
    if (job.remainingLycheeCount != null) setRemainingLycheeCount(job.remainingLycheeCount)
    appendAssistantMessageLine(statusMessageId, htmlDraftJobStatusLine(job), job.remainingLycheeCount)
    if (isHtmlDraftJobWaiting(job)) {
      setQuestionsFromJob(job)
      appendAssistantMessageLine(statusMessageId, job.message || '请补充下面的问题。', job.remainingLycheeCount)
      return 'waiting' as const
    }
    if (job.status === 'COMPLETED') {
      const snapshot = applyDraftResponseToEditor(job)
      resetToolQuestions()
      setActiveJobId(null)
      appendAssistantMessageLine(statusMessageId, job.message || '网页生成完成。', job.remainingLycheeCount, snapshot || null, job.revisionNo)
      if (job.sessionId) {
        void fetchHtmlDraftRevisions(job.sessionId).then(setDraftRevisions).catch(() => undefined)
      }
      if (!sidebarCollapsed) void loadDraftSessions()
      return 'done' as const
    }
    if (job.status === 'FAILED' || job.status === 'CANCELED') {
      setActiveJobId(null)
      resetToolQuestions()
      appendAssistantMessageLine(
        statusMessageId,
        job.errorMessage || job.message || (job.status === 'CANCELED' ? '已取消生成。' : '生成失败。'),
        job.remainingLycheeCount,
      )
      return 'done' as const
    }
    return 'running' as const
  }

  const pollHtmlDraftJob = async (jobId: string, statusMessageId: number, signal: AbortSignal) => {
    while (!signal.aborted) {
      await wait(1800)
      if (signal.aborted) return
      const snapshot = await fetchHtmlDraftJob(jobId)
      const state = handleHtmlDraftJobSnapshot(snapshot, statusMessageId)
      if (state !== 'running') return
    }
  }

  const monitorHtmlDraftJob = async (initialJob: HtmlDraftJobResponse, statusMessageId: number) => {
    const jobId = initialJob.jobId
    if (!jobId) throw new Error('后端没有返回任务 ID')
    activeJobAbortRef.current?.abort()
    const controller = new AbortController()
    activeJobAbortRef.current = controller
    const initialState = handleHtmlDraftJobSnapshot(initialJob, statusMessageId)
    if (initialState !== 'running') return
    try {
      await streamHtmlDraftJob(jobId, (snapshot) => {
        const state = handleHtmlDraftJobSnapshot(snapshot, statusMessageId)
        if (state !== 'running') controller.abort()
      }, controller.signal)
      if (!controller.signal.aborted) {
        const latest = await fetchHtmlDraftJob(jobId)
        const state = handleHtmlDraftJobSnapshot(latest, statusMessageId)
        if (state === 'running') await pollHtmlDraftJob(jobId, statusMessageId, controller.signal)
      }
    } catch (error) {
      if (controller.signal.aborted) return
      appendAssistantMessageLine(statusMessageId, '进度流已断开，正在切换为查询任务状态。')
      await pollHtmlDraftJob(jobId, statusMessageId, controller.signal)
    }
  }

  useEffect(() => {
    let canceled = false
    setLocalStateReady(false)
    const restored = initialDraft?.sessionId ? null : readHtmlEditorLocalState(localStateKey)
    if (restored) {
      setAssistantMessages(restored.assistantMessages.slice(-htmlAssistantThreadLimit))
      setActiveToolQuestions(restored.activeToolQuestions)
      setToolQuestionDrafts(restored.toolQuestionDrafts)
      setToolQuestionIndex(restored.toolQuestionIndex)
      setActiveJobId(restored.activeJobId)
      setActiveSessionId(restored.activeSessionId)
      setActiveRevisionNo(restored.activeRevisionNo)
      setActiveTargetPostId(restored.activeTargetPostId)
      setWorkTitle(restored.workTitle)
      setAssistantInput(restored.assistantInput)
      if (restored.activeToolQuestions.length) {
        setMobilePanel('assistant')
        showPublishNotice('已恢复上次等待回答的问题')
      }
    }
    setLocalStateReady(true)
    if (!restored?.activeJobId) {
      return () => {
        canceled = true
      }
    }
    const restoredJobId = restored.activeJobId
    const statusMessageId = Date.now()
    const restoreMessage: HtmlAssistantMessage = {
      id: statusMessageId,
      role: 'assistant',
      text: '正在恢复上次网页生成任务...',
      createdAt: statusMessageId,
    }
    setAssistantMessages((messages) => [
      ...messages,
      restoreMessage,
    ].slice(-htmlAssistantThreadLimit))
    setAssistantRunning(true)
    void (async () => {
      try {
        const job = await fetchHtmlDraftJob(restoredJobId)
        if (canceled) return
        if (isHtmlDraftJobWaiting(job)) {
          setMobilePanel('assistant')
          showPublishNotice('网页生成正在等待你补充问题')
        }
        await monitorHtmlDraftJob(job, statusMessageId)
      } catch (error) {
        if (!canceled) {
          updateAssistantMessage(statusMessageId, `上次网页生成任务读取失败：${error instanceof Error ? error.message : String(error)}`)
          setActiveJobId(null)
        }
      } finally {
        if (!canceled) setAssistantRunning(false)
      }
    })()
    return () => {
      canceled = true
    }
  }, [initialDraft?.sessionId, localStateKey])

  useEffect(() => {
    if (!localStateReady) return
    const state: HtmlEditorLocalState = {
      version: 1,
      savedAt: Date.now(),
      assistantMessages: assistantMessages.slice(-htmlAssistantThreadLimit),
      activeToolQuestions,
      toolQuestionDrafts,
      toolQuestionIndex,
      activeJobId,
      activeSessionId,
      activeRevisionNo,
      activeTargetPostId,
      workTitle,
      assistantInput,
    }
    writeHtmlEditorLocalState(localStateKey, hasHtmlEditorLocalStateContent(state) ? state : null)
  }, [
    activeJobId,
    activeRevisionNo,
    activeSessionId,
    activeTargetPostId,
    activeToolQuestions,
    assistantInput,
    assistantMessages,
    localStateKey,
    localStateReady,
    toolQuestionDrafts,
    toolQuestionIndex,
    workTitle,
  ])

  const sendAssistantPrompt = async (rawPrompt: string) => {
    const prompt = rawPrompt.trim()
    if (!prompt || assistantRunning) return

    const userMessageId = Date.now()
    const statusMessageId = userMessageId + 1
    const createdAt = Date.now()
    const displayPrompt = displayUserPrompt(prompt)
    const promptImages = uniqueMessageImages([
      ...imageResources.map((resource) => ({
        id: resource.id,
        name: resource.name,
        src: resource.dataUrl || resource.address,
      })),
      ...messageImagesFromText(prompt),
    ])
    setAssistantRunning(true)
    setAssistantInput('')
    setTemplateCenterOpen(false)
    resetToolQuestions()
    setAssistantMessages((messages) => {
      const nextMessages: HtmlAssistantMessage[] = [
        ...messages,
        { id: userMessageId, role: 'user', text: displayPrompt, createdAt, images: promptImages },
        {
          id: statusMessageId,
          role: 'assistant',
          text: '正在联系 AI...',
          createdAt: createdAt + 1,
        },
      ]
      return nextMessages.slice(-htmlAssistantThreadLimit)
    })
    let nextCode = ''
    let assistantText = ''
    let jobStarted = false
    try {
      const resourcePrompt = imageResources.length
        ? `${prompt}\n\n可用图片资源：\n${imageResources.map((resource, index) => `${index + 1}. ${resource.name}: ${resource.address}`).join('\n')}`
        : prompt
      const job = await createHtmlDraftJob({
        mode: currentProjectHtml.trim() ? 'IMPROVE' : 'GENERATE',
        sessionId: activeSessionId,
        title: workTitle,
        prompt: resourcePrompt,
        existingHtml: currentProjectHtml.trim() || null,
        files: currentProjectFiles,
        imageUrls: reusableImageUrls,
        placeId: publishContext.placeId,
      })
      jobStarted = true
      await monitorHtmlDraftJob(job, statusMessageId)
    } catch (error) {
      if (jobStarted) {
        assistantText = `AI 暂不可用：${formatHtmlAiError(error)}`
        updateAssistantMessage(statusMessageId, assistantText)
        return
      }
      if (isHtmlDraftValidationError(error)) {
        assistantText = `AI 暂不可用：${formatHtmlAiError(error)}`
        updateAssistantMessage(statusMessageId, assistantText)
        return
      }
      const fallbackError = error
      const localReplacement = isHtmlAiUnavailableError(fallbackError)
        ? applySimpleReplacementPrompt(prompt, currentProjectFiles)
        : null
      if (localReplacement) {
        const nextPreviewHtml = buildProjectPreviewHtml(localReplacement.files)
        nextCode = applyHtmlResourceContext(nextPreviewHtml, imageResources)
        setPreviewDocumentUrl(null)
        setProjectFromFiles(localReplacement.files.map((file) => (
          file.language === 'html' || /\.html?$/i.test(file.path)
            ? { ...file, content: applyHtmlResourceContext(file.content, imageResources) }
            : file
        )))
        assistantText = `AI 暂不可用，已先在本地把“${localReplacement.from}”替换为“${localReplacement.to}”（${localReplacement.count} 处）。后端恢复后可再让 AI 生成版本。`
        updateAssistantMessage(statusMessageId, assistantText, null, nextCode || null)
      } else {
        assistantText = `AI 暂不可用：${formatHtmlAiError(fallbackError)}`
        updateAssistantMessage(statusMessageId, assistantText)
      }
    } finally {
      setAssistantRunning(false)
    }
  }

  const runAssistant = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void sendAssistantPrompt(assistantInput)
  }

  const retryMessage = (message: HtmlAssistantMessage) => {
    const prompt = message.role === 'user'
      ? message.text
      : [...assistantMessages].reverse().find((item) => item.role === 'user' && item.id < message.id)?.text ?? ''
    if (prompt) void sendAssistantPrompt(prompt)
  }

  const restoreMessageVersion = (message: HtmlAssistantMessage) => {
    if (typeof message.revisionNo === 'number') {
      void restoreDraftRevisionNo(message.revisionNo, Boolean(message.revisionCurrent || activeRevisionNo === message.revisionNo))
      return
    }
    if (!message.htmlSnapshot?.trim()) return
    setSingleHtmlProject(message.htmlSnapshot)
    setPreviewDocumentUrl(null)
    setEditorMode('preview')
    setMobilePanel('preview')
  }

  const openDraftRevision = async (revision: HtmlDraftRevisionSummary) => {
    if (!activeSessionId || revisionActionId) return
    setRevisionActionId(revision.revisionNo)
    try {
      const detail = await fetchHtmlDraftRevision(activeSessionId, revision.revisionNo)
      if (detail.files.length) setProjectFromFiles(detail.files, true)
      setActiveRevisionNo(detail.revisionNo)
      setPreviewDocumentUrl(detail.previewDocumentUrl)
      setBackendResourceUrls(htmlDraftBackendResourceUrls(detail))
      setEditorMode('preview')
      setMobilePanel('preview')
      pushAssistantMessage(`已打开第 ${revision.revisionNo} 版预览。`)
    } catch (error) {
      pushAssistantMessage(`版本载入失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setRevisionActionId(null)
    }
  }

  const restoreDraftRevisionNo = async (revisionNo: number, revisionCurrent = false) => {
    if (!activeSessionId || revisionActionId || revisionCurrent) return
    setRevisionActionId(revisionNo)
    try {
      const draft = await restoreHtmlDraftRevision(activeSessionId, revisionNo)
      const files = draft.files.length ? draft.files : htmlFileFromCode(draft.html)
      if (files.length) setProjectFromFiles(files, true)
      setActiveRevisionNo(draft.revisionNo)
      setActiveTargetPostId(draft.targetPostId)
      setPreviewDocumentUrl(draft.previewDocumentUrl)
      setBackendResourceUrls(htmlDraftBackendResourceUrls(draft))
      if (draft.remainingLycheeCount != null) setRemainingLycheeCount(draft.remainingLycheeCount)
      if (draft.sessionId) {
        const revisions = await fetchHtmlDraftRevisions(draft.sessionId)
        setDraftRevisions(revisions)
      }
      if (!sidebarCollapsed) void loadDraftSessions()
      pushAssistantMessage(draft.message || `已回退到第 ${revisionNo} 版，并生成新的版本。`, draft.revisionNo)
    } catch (error) {
      pushAssistantMessage(`版本回退失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setRevisionActionId(null)
    }
  }

  const restoreDraftRevision = async (revision: HtmlDraftRevisionSummary) => {
    await restoreDraftRevisionNo(revision.revisionNo, revision.current)
  }

  const updateToolQuestionCustomText = (questionId: string, customText: string) => {
    setToolQuestionDrafts((drafts) => ({
      ...drafts,
      [questionId]: {
        selectedOptionId: undefined,
        customText,
        skipped: false,
      },
    }))
  }

  const formatToolQuestionAnswers = (answers: HtmlDraftJobAnswer[], skipRemaining: boolean) => {
    if (skipRemaining) return '跳过补充问题，继续生成'
    return answers
      .map((answer) => {
        const question = activeToolQuestions.find((item) => item.id === answer.questionId)
        const option = question?.options.find((item) => item.id === answer.selectedOptionId)
        const value = answer.customText || option?.label || '跳过'
        return `${question?.title ?? '补充'}\n${value}`
      })
      .join('\n')
  }

  const buildToolQuestionAnswers = (drafts: Record<string, HtmlToolQuestionDraft>): HtmlDraftJobAnswer[] => (
    activeToolQuestions.map((question) => {
      const draft = drafts[question.id]
      return {
        questionId: question.id,
        selectedOptionId: draft?.skipped ? null : (draft?.selectedOptionId ?? null),
        customText: draft?.skipped ? '' : (draft?.customText?.trim() ?? ''),
      }
    })
  )

  const submitToolQuestionAnswers = async (
    skipRemaining = false,
    nextDrafts: Record<string, HtmlToolQuestionDraft> = toolQuestionDrafts,
  ) => {
    if (!activeToolQuestions.length || assistantRunning) return
    const answers: HtmlDraftJobAnswer[] = buildToolQuestionAnswers(nextDrafts)
    const hasMissingAnswer = activeToolQuestions.some((question) => {
      const draft = nextDrafts[question.id]
      return !draft?.skipped && !draft?.selectedOptionId && !draft?.customText?.trim()
    })
    if (!skipRemaining && hasMissingAnswer) {
      pushAssistantMessage('请先完成所有补充问题，或直接跳过剩余问题。')
      return
    }
    if (!activeJobId) {
      const text = formatToolQuestionAnswers(answers, skipRemaining)
      resetToolQuestions()
      void sendAssistantPrompt(skipRemaining ? '跳过' : text)
      return
    }
    const statusMessageId = Date.now()
    const answerMessageId = statusMessageId - 1
    setAssistantRunning(true)
    const answerText = formatToolQuestionAnswers(answers, skipRemaining)
    const statusMessage: HtmlAssistantMessage = {
      id: statusMessageId,
      role: 'assistant',
      text: skipRemaining ? '正在继续生成...' : '正在整理你的回答...',
      createdAt: statusMessageId,
    }
    const answerMessage: HtmlAssistantMessage = {
      id: answerMessageId,
      role: 'user',
      text: answerText,
      createdAt: answerMessageId,
    }
    setAssistantMessages((messages) => [
      ...messages,
      answerMessage,
      statusMessage,
    ].slice(-htmlAssistantThreadLimit))
    try {
      resetToolQuestions()
      const job = await answerHtmlDraftJob(activeJobId, skipRemaining ? [] : answers, skipRemaining)
      await monitorHtmlDraftJob(job, statusMessageId)
    } catch (error) {
      updateAssistantMessage(statusMessageId, `提交补充信息失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setAssistantRunning(false)
    }
  }

  const submitCurrentToolQuestionAnswer = (skipCurrent = false) => {
    if (!activeToolQuestions.length || assistantRunning) return
    const currentIndex = Math.min(toolQuestionIndex, activeToolQuestions.length - 1)
    const question = activeToolQuestions[currentIndex]
    if (!question) return
    const draft = toolQuestionDrafts[question.id] ?? { customText: '' }
    const nextDraft: HtmlToolQuestionDraft = skipCurrent
      ? { selectedOptionId: undefined, customText: '', skipped: true }
      : {
        selectedOptionId: draft.selectedOptionId,
        customText: draft.customText.trim(),
        skipped: false,
      }
    if (!skipCurrent && !nextDraft.selectedOptionId && !nextDraft.customText) {
      pushAssistantMessage('请先填写这个问题，或直接 Skip。')
      return
    }
    const nextDrafts = {
      ...toolQuestionDrafts,
      [question.id]: nextDraft,
    }
    setToolQuestionDrafts(nextDrafts)
    const nextIndex = currentIndex + 1
    if (nextIndex < activeToolQuestions.length) {
      setToolQuestionIndex(nextIndex)
      return
    }
    void submitToolQuestionAnswers(false, nextDrafts)
  }

  const cancelActiveJob = async () => {
    if (!activeJobId) return
    const jobId = activeJobId
    activeJobAbortRef.current?.abort()
    setAssistantRunning(true)
    try {
      const job = await cancelHtmlDraftJob(jobId)
      pushAssistantMessage(job.message || '已取消生成。')
    } catch (error) {
      pushAssistantMessage(`取消失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setActiveJobId(null)
      resetToolQuestions()
      setAssistantRunning(false)
    }
  }

  const openTemplatePreview = (templateId: string) => {
    try {
      sessionStorage.setItem(templateCenterReturnKey, '1')
    } catch {
      // Returning still works through browser history when storage is unavailable.
    }
    window.location.href = `/works/${encodeURIComponent(templateId)}`
  }

  const useTemplate = async (template: HtmlTemplateItem) => {
    if (!currentUser) {
      setTemplateNotice('登录后可使用模板创建草稿')
      openAuth('login')
      return
    }
    if (templateActionId) return
    setTemplateActionId(template.id)
    try {
      const draft = await useHtmlTemplate(template.id)
      const files = draft.files.length ? draft.files : htmlFileFromCode(draft.html)
      if (files.length) setProjectFromFiles(files, true)
      setActiveSessionId(draft.sessionId)
      setActiveRevisionNo(draft.revisionNo)
      setActiveTargetPostId(draft.targetPostId)
      setPreviewDocumentUrl(draft.previewDocumentUrl)
      setBackendResourceUrls(htmlDraftBackendResourceUrls(draft))
      if (draft.sessionId) {
        void fetchHtmlDraftRevisions(draft.sessionId)
          .then(setDraftRevisions)
          .catch(() => undefined)
      }
      setWorkTitle(template.title)
      setAssistantMessages([])
      resetToolQuestions()
      setTemplateCenterOpen(false)
      setEditorMode('preview')
      setMobilePanel('preview')
      if (!sidebarCollapsed) void loadDraftSessions()
    } catch (error) {
      if (template.html.trim()) {
        const templateHtml = removeHtmlAutoCoverImages(template.html)
        const templateFiles = [{ path: 'index.html', language: 'html', content: templateHtml }]
        try {
          const file = makeProjectTextFile('index.html', templateHtml, 'text/html')
          const imported = await importHtmlDraftProject({ files: [file], placeId: publishContext.placeId })
          if (!imported.sessionId) throw new Error('后端没有返回草稿会话 ID')
          const importedFiles = imported.files.length ? imported.files : templateFiles
          if (importedFiles.length) setProjectFromFiles(importedFiles, true)
          setActiveSessionId(imported.sessionId)
          setActiveRevisionNo(imported.revisionNo)
          setActiveTargetPostId(null)
          setPreviewDocumentUrl(imported.previewDocumentUrl)
          setBackendResourceUrls(htmlDraftBackendResourceUrls(imported))
          void fetchHtmlDraftRevisions(imported.sessionId)
            .then(setDraftRevisions)
            .catch(() => undefined)
          setWorkTitle(template.title)
          setAssistantMessages([])
          resetToolQuestions()
          setTemplateCenterOpen(false)
          setEditorMode('preview')
          setMobilePanel('preview')
          if (!sidebarCollapsed) void loadDraftSessions()
          return
        } catch (fallbackError) {
          setProjectFromFiles(templateFiles, true)
          setActiveSessionId(null)
          setActiveRevisionNo(null)
          setActiveTargetPostId(null)
          setPreviewDocumentUrl(null)
          setBackendResourceUrls([])
          setWorkTitle(template.title)
          setAssistantMessages([])
          resetToolQuestions()
          setTemplateCenterOpen(false)
          setEditorMode('preview')
          setMobilePanel('preview')
          setTemplateNotice(`模板已在本地打开，联网保存失败：${fallbackError instanceof Error ? fallbackError.message : String(fallbackError)}`)
          return
        }
      }
      setTemplateNotice(`模板使用失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setTemplateActionId(null)
    }
  }

  const optimizePrompt = async () => {
    const prompt = assistantInput.trim()
    if (!prompt || promptOptimizing || assistantRunning) return
    if (!currentUser) {
      pushAssistantMessage('登录后可优化提示词。')
      openAuth('login')
      return
    }
    setPromptOptimizing(true)
    try {
      const result = await optimizeHtmlDraftPrompt({
        prompt,
        files: currentProjectFiles,
        placeId: publishContext.placeId,
      })
      if (result.remainingLycheeCount != null) setRemainingLycheeCount(result.remainingLycheeCount)
      if (result.optimizedPrompt) {
        setAssistantInput(result.optimizedPrompt)
        pushAssistantMessage(result.message || '提示词已优化。')
      } else {
        pushAssistantMessage(result.message || '暂时没有生成新的提示词。')
      }
    } catch (error) {
      pushAssistantMessage(`提示词优化失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setPromptOptimizing(false)
    }
  }

  const publishHtml = async () => {
    const title = workTitle.trim()
    setPublishPreviewError('')
    setSubmitting(true)
    try {
      const publishCode = await replaceHtmlResourceUrls(currentProjectHtml, imageResources)
      if (!publishCode.trim()) {
        showPublishNotice('正文不能为空')
        return
      }
      const publishImageUrls = getRestorableUploadedImageUrls(publishCode, imageResources, backendResourceUrls)
      const publishResourceUrls = Array.from(new Set([...resourceUrls, ...publishImageUrls]))
      const publishIssue = getHtmlPreviewIssue(publishCode, { allowedResourceUrls: publishResourceUrls })
      if (publishIssue) {
        pushAssistantMessage(`发布前需要先处理：${publishIssue}`)
        return
      }
      setPublishNotice('正在准备草稿...')
      let sessionId = activeSessionId
      let revisionNo = activeRevisionNo
      const publishFiles = currentProjectFiles.map((file) => (
        file.language === 'html' || /\.html?$/i.test(file.path)
          ? { ...file, content: publishCode }
          : file
      ))
      const currentProjectSignature = projectFilesSignature(currentProjectFiles)
      if (!sessionId) {
        const uploadFiles = publishFiles.map((file) => (
          makeProjectTextFile(file.path, file.content, file.language === 'html' ? 'text/html' : 'text/plain')
        ))
        const imported = await importHtmlDraftProject({ files: uploadFiles, placeId: publishContext.placeId })
        sessionId = imported.sessionId
        revisionNo = imported.revisionNo
        lastSavedProjectSignatureRef.current = currentProjectSignature
        setActiveSessionId(imported.sessionId)
        setActiveRevisionNo(imported.revisionNo)
        setActiveTargetPostId(null)
        setBackendResourceUrls(htmlDraftBackendResourceUrls(imported))
        void fetchHtmlDraftRevisions(imported.sessionId)
          .then(setDraftRevisions)
          .catch(() => undefined)
      } else if (revisionNo == null || currentProjectSignature !== lastSavedProjectSignatureRef.current) {
        const uploadFiles = publishFiles.map((file) => (
          makeProjectTextFile(file.path, file.content, file.language === 'html' ? 'text/html' : 'text/plain')
        ))
        const imported = await importHtmlDraftProject({ files: uploadFiles, placeId: publishContext.placeId })
        sessionId = imported.sessionId
        revisionNo = imported.revisionNo
        lastSavedProjectSignatureRef.current = currentProjectSignature
        setActiveSessionId(imported.sessionId)
        setActiveRevisionNo(imported.revisionNo)
        setActiveTargetPostId(null)
        setPreviewDocumentUrl(imported.previewDocumentUrl)
        setBackendResourceUrls(htmlDraftBackendResourceUrls(imported))
        if (imported.files.length) setProjectFromFiles(imported.files, true)
        void fetchHtmlDraftRevisions(imported.sessionId)
          .then(setDraftRevisions)
          .catch(() => undefined)
      }
      if (!sessionId) {
        const message = '发布没有完成，请稍后重试'
        pushAssistantMessage(message)
        showPublishNotice(message)
        return
      }
      let coverImageUrl: string | null = null
      let coverWarning = ''
      try {
        setPublishNotice('正在生成封面截图...')
        const { createHtmlScreenshotFile } = await import('../html/htmlScreenshot')
        const coverFile = await createHtmlScreenshotFile(publishCode, { allowedResourceUrls: publishResourceUrls })
        coverImageUrl = await uploadPostImage(coverFile, { usage: 'HTML_COVER' })
      } catch (coverError) {
        coverWarning = `封面截图失败，将不带封面继续提交：${coverError instanceof Error ? coverError.message : String(coverError)}`
      }
      setPublishPreview({
        sessionId,
        revisionNo,
        title,
        imageUrls: publishImageUrls,
        coverImageUrl,
      })
      setPublishPreviewError(coverWarning)
      setPublishNotice('')
    } catch (error) {
      const message = `发布失败：${error instanceof Error ? error.message : String(error)}`
      pushAssistantMessage(message)
      showPublishNotice(message)
    } finally {
      setSubmitting(false)
    }
  }

  const confirmPublishPreview = async () => {
    if (!publishPreview) return
    const nextTitle = publishPreview.title.trim()
    if (!nextTitle) {
      showPublishNotice('请填写作品名字')
      setPublishPreviewError('请填写作品名字')
      return
    }
    if (publishPreviewCoverUploading) {
      showPublishNotice('封面还在上传')
      setPublishPreviewError('封面还在上传')
      return
    }
    setSubmitting(true)
    setPublishPreviewError('')
    try {
      setPublishNotice('正在提交审核...')
      const publishInput = {
        revisionNo: publishPreview.revisionNo,
        title: nextTitle,
        campusId: undefined,
        placeId: publishContext.placeId,
        imageUrls: publishPreview.imageUrls,
        coverImageUrl: publishPreview.coverImageUrl,
      }
      try {
        await publishHtmlDraftSession(publishPreview.sessionId, publishInput)
      } catch (error) {
        if (!publishPreview.coverImageUrl || !isCoverImageReviewPendingError(error)) throw error
        await publishHtmlDraftSession(publishPreview.sessionId, {
          ...publishInput,
          coverImageUrl: null,
        })
      }
      setPublishPreview(null)
      setPublishPreviewError('')
      showPublishNotice('已提交审核')
      pushAssistantMessage('已提交审核')
      if (!sidebarCollapsed) void loadDraftSessions()
    } catch (error) {
      const message = `发布失败：${error instanceof Error ? error.message : String(error)}`
      pushAssistantMessage(message)
      setPublishPreviewError(message)
      showPublishNotice(message)
    } finally {
      setSubmitting(false)
    }
  }

  const updatePublishPreviewTitle = (nextTitle: string) => {
    setPublishPreview((preview) => preview ? { ...preview, title: nextTitle } : preview)
    setWorkTitle(nextTitle)
    if (publishPreviewError) setPublishPreviewError('')
    if (publishNotice) setPublishNotice('')
  }

  const handlePublishPreviewCoverUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0] ?? null
    event.currentTarget.value = ''
    if (!file || !publishPreview) return
    const issue = validateHtmlImageResource(file, [])
    if (issue) {
      showPublishNotice(issue)
      setPublishPreviewError(issue)
      return
    }
    setPublishPreviewCoverUploading(true)
    setPublishPreviewError('')
    try {
      const { createHtmlCoverFileFromImage } = await import('../html/htmlScreenshot')
      const coverFile = await createHtmlCoverFileFromImage(file)
      const uploadedUrl = await uploadPostImage(coverFile, { usage: 'HTML_COVER' })
      setPublishPreview((preview) => {
        if (!preview) return preview
        return {
          ...preview,
          coverImageUrl: uploadedUrl,
        }
      })
      setPublishNotice('')
    } catch (error) {
      const message = `封面上传失败：${error instanceof Error ? error.message : String(error)}`
      setPublishPreviewError(message)
      showPublishNotice(message)
    } finally {
      setPublishPreviewCoverUploading(false)
    }
  }

  const lycheeDisplay = remainingLycheeCount ?? currentUser?.lycheeCount ?? htmlStorageFallbackCount
  const activeSessionMenu = openSessionMenuId
    ? draftSessions.find((session) => session.sessionId === openSessionMenuId) ?? null
    : null
  const deleteSession = confirmDeleteSessionId
    ? draftSessions.find((session) => session.sessionId === confirmDeleteSessionId) ?? null
    : null
  const visibleTemplateItems = useMemo(() => {
    const query = templateQuery.trim().toLowerCase()
    return templateItems.filter((item) => {
      const matchesCategory = templateCategory === 'all' || item.category === templateCategory
      if (!matchesCategory) return false
      if (!query) return true
      return `${item.title} ${item.excerpt}`.toLowerCase().includes(query)
    })
  }, [templateCategory, templateItems, templateQuery])
  const templateEmptyMessage = !templateLoading && !templateNotice && !visibleTemplateItems.length
    ? templateItems.length ? '没有匹配的模板' : '暂时没有可用的模板'
    : ''
  const visibleToolQuestionIndex = activeToolQuestions.length
    ? Math.min(toolQuestionIndex, activeToolQuestions.length - 1)
    : 0
  const activeToolQuestion = activeToolQuestions[visibleToolQuestionIndex] ?? null
  const activeToolQuestionDraft = activeToolQuestion
    ? toolQuestionDrafts[activeToolQuestion.id] ?? { customText: '' }
    : null
  const toolQuestionReady = Boolean(
    activeToolQuestionDraft?.selectedOptionId || activeToolQuestionDraft?.customText?.trim(),
  )

  return (
    <section
      ref={editorShellRef}
      className={`html-editor-page html-editor-redesign ${sidebarCollapsed ? 'is-sidebar-collapsed' : ''} ${templateCenterOpen ? 'is-template-center-open' : ''} ${editorSplitResizing ? 'is-editor-split-resizing' : ''} mobile-panel-${mobilePanel}`}
      style={editorLayoutStyle}
    >
      <aside className="html-editor-sidebar" aria-label="网页编辑导航">
        {sidebarCollapsed ? (
          <div className="html-sidebar-collapsed">
            <button
              className="html-collapsed-brand-button"
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="展开侧边栏"
            >
              <img className="html-sidebar-favicon" src="/favicon.svg" alt="" aria-hidden="true" />
              <PanelLeft className="html-collapsed-open-icon" size={19} />
            </button>
            <button className="html-sidebar-icon-button" type="button" onClick={startNewDraftSession} aria-label="新建作品">
              <Plus size={22} />
            </button>
              <button className="html-sidebar-icon-button" type="button" onClick={() => {
                closeSessionMenu()
                setTemplateCenterOpen(true)
              }} aria-label="灵感模板">
              <LayoutGrid size={20} />
            </button>
          </div>
        ) : (
          <>
            <div className="html-sidebar-brand-row">
              <a
                className="html-sidebar-brand"
                href="/"
                data-guide="editor-back"
                aria-label="回到作品广场"
                onClick={(event) => {
                  event.preventDefault()
                  close()
                }}
              >
                <img className="html-sidebar-favicon" src="/favicon.svg" alt="" aria-hidden="true" />
                <strong>Aha！灵光一现</strong>
              </a>
              <button className="html-sidebar-collapse" type="button" onClick={() => {
                closeSessionMenu()
                setSidebarCollapsed(true)
              }} aria-label="收起侧边栏">
                <PanelLeft size={18} />
              </button>
            </div>
            <div className="html-sidebar-main-actions">
              <button className="html-sidebar-action is-primary" type="button" onClick={startNewDraftSession}>
                <Plus size={22} />
                <span>新建作品</span>
              </button>
              <button className="html-sidebar-action" type="button" onClick={() => {
                closeSessionMenu()
                setTemplateCenterOpen(true)
              }}>
                <LayoutGrid size={20} />
                <span>灵感模板</span>
              </button>
            </div>
            <section className="html-sidebar-history" aria-label="历史记录">
              <div className="html-sidebar-section-title">
                <span>历史记录</span>
                <button type="button" onClick={() => void loadDraftSessions()} aria-label="刷新历史记录" disabled={sessionLoading}>
                  <RefreshCw size={14} />
                </button>
              </div>
              {sessionNotice ? <p className="html-draft-notice">{sessionNotice}</p> : null}
              <div className="html-sidebar-history-list" onScroll={closeSessionMenu}>
                {!sessionLoading && !draftSessions.length ? <span className="html-draft-empty">暂无草稿会话</span> : null}
                {!sessionLoading && draftSessions.map((session) => (
                  <article className={session.sessionId === activeSessionId ? 'is-active' : ''} key={session.sessionId}>
                    {renamingSessionId === session.sessionId ? (
                      <input
                        className="html-session-rename-input"
                        value={renameDraftTitle}
                        onChange={(event) => setRenameDraftTitle(event.currentTarget.value)}
                        onBlur={saveRenameSession}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') saveRenameSession()
                          if (event.key === 'Escape') {
                            setRenamingSessionId(null)
                            setRenameDraftTitle('')
                          }
                        }}
                        autoFocus
                      />
                    ) : (
                      <button type="button" onClick={() => void openDraftSession(session.sessionId)} disabled={Boolean(sessionActionId)}>
                        <strong>{sessionDisplayTitle(session)}</strong>
                        <span>{sessionExcerpt(session)}</span>
                      </button>
                    )}
                    <div className="html-session-menu-slot">
                      <button
                        type="button"
                        className="html-session-menu-button"
                        aria-label={`${sessionDisplayTitle(session)} 更多操作`}
                        aria-expanded={openSessionMenuId === session.sessionId}
                        onClick={(event) => openSessionMenu(session.sessionId, event)}
                      >
                        <MoreHorizontal size={18} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
            {activeSessionId ? (
              <section className="html-sidebar-revisions" aria-label="版本记录">
                <div className="html-sidebar-section-title">
                  <span>版本记录</span>
                  <button
                    type="button"
                    onClick={() => void fetchHtmlDraftRevisions(activeSessionId).then(setDraftRevisions)}
                    aria-label="刷新版本记录"
                    disabled={revisionActionId !== null}
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>
                <div className="html-sidebar-revision-list">
                  {!draftRevisions.length ? <span className="html-draft-empty">暂无版本</span> : null}
                  {draftRevisions.map((revision) => (
                    <article className={revision.current ? 'is-current' : ''} key={revision.revisionNo}>
                      <button
                        type="button"
                        onClick={() => void openDraftRevision(revision)}
                        disabled={revisionActionId !== null}
                      >
                        <strong>第 {revision.revisionNo} 版</strong>
                        <span>{revision.changeSummary || revision.plainBody || revision.createdAt || '无版本摘要'}</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`回退到第 ${revision.revisionNo} 版`}
                        title="回退到此版本"
                        onClick={() => void restoreDraftRevision(revision)}
                        disabled={revision.current || revisionActionId !== null}
                      >
                        <Undo2 size={15} />
                      </button>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
            <section className="html-sidebar-storage" aria-label="荔枝余额">
              <img src="/favicon.svg" alt="" aria-hidden="true" />
              <div>
                <strong>荔枝</strong>
                <span>剩余：{lycheeDisplay}颗</span>
              </div>
            </section>
          </>
        )}
      </aside>

      {activeSessionMenu && sessionMenuPosition ? (
        <>
          <div className="html-session-menu-scrim" aria-hidden="true" onClick={closeSessionMenu} />
          <div
            className="html-session-menu html-session-floating-menu"
            role="menu"
            style={{ top: sessionMenuPosition.top, left: sessionMenuPosition.left }}
          >
            <button type="button" role="menuitem" onClick={() => beginRenameSession(activeSessionMenu)}>
              <Pencil size={14} />
              <span>重命名</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setConfirmDeleteSessionId(activeSessionMenu.sessionId)
                closeSessionMenu()
              }}
            >
              <Trash2 size={14} />
              <span>删除</span>
            </button>
          </div>
        </>
      ) : null}

      {deleteSession ? (
        <div
          className="html-delete-dialog-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setConfirmDeleteSessionId(null)
          }}
        >
          <section className="html-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="html-delete-dialog-title">
            <h2 id="html-delete-dialog-title">删除聊天？</h2>
            <p>这会永久删除“{sessionDisplayTitle(deleteSession)}”。</p>
            <span>真的很久...</span>
            <div>
              <button type="button" onClick={() => setConfirmDeleteSessionId(null)} disabled={sessionActionId === deleteSession.sessionId}>取消</button>
              <button type="button" onClick={() => void removeDraftSession(deleteSession.sessionId)} disabled={sessionActionId === deleteSession.sessionId}>删除</button>
            </div>
          </section>
        </div>
      ) : null}

      {publishPreview ? (
        <div
          className="html-delete-dialog-overlay html-publish-preview-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !submitting) {
              setPublishPreview(null)
              setPublishPreviewError('')
              setPublishNotice('')
            }
          }}
        >
          <section className="html-publish-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="html-publish-preview-title">
            <header className="html-publish-preview-head">
              <h2 id="html-publish-preview-title" className="sr-only">发布前确认</h2>
              <button
                type="button"
                aria-label="关闭发布预览"
                onClick={() => {
                  setPublishPreview(null)
                  setPublishPreviewError('')
                  setPublishNotice('')
                }}
                disabled={submitting}
              >
                <X size={18} />
              </button>
            </header>
            <article className="html-publish-preview-card">
              <div className="html-publish-preview-cover-wrap">
                {publishPreview.coverImageUrl ? (
                  <img className="html-publish-preview-cover" src={publishPreview.coverImageUrl} alt={publishPreview.title} />
                ) : (
                  <div className="html-publish-preview-cover is-empty" aria-hidden="true" />
                )}
                <input
                  ref={publishPreviewCoverInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePublishPreviewCoverUpload}
                  hidden
                />
                <button
                  type="button"
                  className="html-publish-preview-cover-button"
                  onClick={() => publishPreviewCoverInputRef.current?.click()}
                  disabled={submitting || publishPreviewCoverUploading}
                >
                  {publishPreviewCoverUploading ? '上传中' : '更换封面'}
                </button>
              </div>
              <div className="html-publish-preview-copy">
                <label className="html-publish-preview-title-field">
                  <span>作品名字</span>
                  <input
                    value={publishPreview.title}
                    onChange={(event) => updatePublishPreviewTitle(event.currentTarget.value)}
                    maxLength={120}
                    placeholder="作品名字"
                    disabled={submitting}
                  />
                </label>
              </div>
              {publishPreviewError ? (
                <div className="html-publish-preview-error" role="alert">{publishPreviewError}</div>
              ) : null}
            </article>
            <footer className="html-publish-preview-footer">
              <button
                type="button"
                onClick={() => {
                  setPublishPreview(null)
                  setPublishPreviewError('')
                  setPublishNotice('')
                }}
                disabled={submitting}
              >
                返回编辑
              </button>
              <button type="button" onClick={() => void confirmPublishPreview()} disabled={submitting}>
                {submitting ? '提交中' : '提交审核'}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      <nav className="html-mobile-tabs" aria-label="网页编辑视图">
        <button type="button" className={mobilePanel === 'assistant' ? 'is-active' : ''} aria-pressed={mobilePanel === 'assistant'} onClick={() => setMobilePanel('assistant')}>AI</button>
        <button
          type="button"
          className={mobilePanel === 'preview' ? 'is-active' : ''}
          aria-pressed={mobilePanel === 'preview'}
          onClick={() => {
            setEditorMode('preview')
            setMobilePanel('preview')
          }}
        >
          预览
        </button>
        <button
          type="button"
          className={mobilePanel === 'code' ? 'is-active' : ''}
          aria-pressed={mobilePanel === 'code'}
          onClick={() => {
            setEditorMode('code')
            setMobilePanel('code')
          }}
        >
          代码
        </button>
      </nav>

      <main className={templateCenterOpen ? 'html-template-center-page' : 'html-editor-column html-editor-chat-column'} id="html-editor-panel-assistant">
        {templateCenterOpen ? (
          <section className="html-template-center-shell" aria-label="灵感模板">
            <header className="html-template-center-head">
              <div>
                <h1>灵感模板</h1>
                <p>从精心设计的模板开始，让你的表达更有个性</p>
              </div>
            </header>
            <div className="html-template-toolbar">
              <label className="html-template-search">
                <span className="sr-only">搜索模板</span>
                <input
                  value={templateQuery}
                  onChange={(event) => setTemplateQuery(event.currentTarget.value)}
                  placeholder="搜索模板名称或关键词"
                />
                <Search size={20} />
              </label>
              <div className="html-template-categories" aria-label="模板分类">
                {htmlTemplateCategories.map((category) => (
                  <button
                    type="button"
                    className={templateCategory === category.id ? 'is-active' : ''}
                    aria-pressed={templateCategory === category.id}
                    onClick={() => setTemplateCategory(category.id)}
                    key={category.id}
                  >
                    {category.label}
                  </button>
                ))}
              </div>
              <button className="html-template-sort" type="button" onClick={() => void loadTemplateItems()}>
                <span>综合排序</span>
                <ArrowUpDown size={17} />
              </button>
            </div>
            {templateNotice ? <p className="html-template-notice">{templateNotice}</p> : null}
            <div className="html-template-grid" aria-busy={templateLoading}>
              {templateLoading ? <span className="html-template-loading"><SendSpinner label="正在同步模板" showLabel /></span> : null}
              {!templateLoading && visibleTemplateItems.map((template) => (
                <HtmlTemplateCard
                  template={template}
                  templateActionId={templateActionId}
                  openPreview={openTemplatePreview}
                  useTemplate={(item) => void useTemplate(item)}
                  key={template.id}
                />
              ))}
              {templateEmptyMessage ? (
                <span className="html-template-loading">{templateEmptyMessage}</span>
              ) : null}
            </div>
          </section>
        ) : (
          <section className={`html-ai-panel ${threadMessages.length === 0 && !activeToolQuestions.length ? 'is-empty-state' : ''}`} aria-label="Aha AI">
            <div className={`html-ai-thread ${threadMessages.length === 0 && !activeToolQuestions.length ? 'is-empty' : ''}`} aria-live="polite">
              {threadMessages.length === 0 && !activeToolQuestions.length ? (
                <div className="html-empty-welcome" aria-hidden="true">
                  <img src="/favicon.svg" alt="" />
                  <h1>我们今天做什么？</h1>
                </div>
              ) : null}
              {threadMessages.map((message) => {
                const actionable = message.text !== htmlAssistantIntroText && !message.text.startsWith('正在')
                const loadingMessage = assistantRunning && message.role === 'assistant' && message.text.startsWith('正在')
                const isRevisionEvent = message.kind === 'revision'
                const messageRevisionCurrent = Boolean(message.revisionCurrent || (message.revisionNo != null && activeRevisionNo === message.revisionNo))
                const canRestoreMessageVersion = typeof message.revisionNo === 'number'
                  && Boolean(activeSessionId && !messageRevisionCurrent && revisionActionId === null)
                const messageImages = message.role === 'user'
                  ? uniqueMessageImages([...(message.images ?? []), ...messageImagesFromText(message.text)])
                  : []
                return (
                  <article className={`html-ai-message is-${message.role}${isRevisionEvent ? ' is-revision-event' : ''}`} key={message.id}>
                    {messageImages.length ? (
                      <div className="html-message-images" aria-label="本次使用的图片">
                        {messageImages.map((image) => (
                          <img src={image.src} alt={image.name} title={image.name} key={image.id} />
                        ))}
                      </div>
                    ) : null}
                    <div className="html-message-bubble">
                      <p>{message.text}</p>
                      {actionable ? (
                        <div className="html-message-actions" aria-label="消息操作">
                          <span className="html-message-time">{messageTimeLabel(message.createdAt)}</span>
                          <CopyReplyButton text={message.text} />
                          {message.role === 'assistant' && typeof message.revisionNo === 'number' ? (
                            <button
                              className="ai-copy-button"
                              type="button"
                              aria-label={typeof message.revisionNo === 'number' ? `回退到第 ${message.revisionNo} 版` : '回退到此版本'}
                              title={typeof message.revisionNo === 'number' ? `回退到第 ${message.revisionNo} 版` : '回退到此版本'}
                              disabled={!canRestoreMessageVersion}
                              onClick={() => restoreMessageVersion(message)}
                            >
                              <Undo2 size={17} />
                            </button>
                          ) : null}
                          {!isRevisionEvent ? (
                            <button
                              className="ai-copy-button"
                              type="button"
                              aria-label="重试"
                              title="重试"
                              onClick={() => retryMessage(message)}
                              disabled={assistantRunning}
                            >
                              <RotateCcw size={17} />
                            </button>
                          ) : null}
                          {message.role === 'assistant' && message.remainingLycheeCount != null ? (
                            <span>剩余：{message.remainingLycheeCount}颗</span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </article>
                )
              })}
            </div>
            <div className="html-ai-bottom">
              {activeToolQuestion ? (
                <section className="html-tool-question-card" aria-label="AI 补充问题">
                  <div className="html-tool-question-list">
                    <div className="html-tool-question-item" key={activeToolQuestion.id}>
                      <h3>{activeToolQuestion.title}</h3>
                      <label className="html-tool-question-custom">
                        <Pencil size={16} />
                        <input
                          value={activeToolQuestionDraft?.customText ?? ''}
                          onChange={(event) => updateToolQuestionCustomText(activeToolQuestion.id, event.currentTarget.value)}
                          onKeyDown={(event) => {
                            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
                            event.preventDefault()
                            submitCurrentToolQuestionAnswer(false)
                          }}
                          placeholder="也可以自己补充"
                        />
                      </label>
                    </div>
                  </div>
                  <footer>
                    <button type="button" className="html-tool-question-other" onClick={() => submitCurrentToolQuestionAnswer(false)} disabled={assistantRunning || !toolQuestionReady}>
                      <Check size={18} />
                      <span>提交答案</span>
                    </button>
                    <button type="button" className="html-tool-question-skip" onClick={() => submitCurrentToolQuestionAnswer(true)} disabled={assistantRunning}>Skip</button>
                  </footer>
                </section>
              ) : null}
              <form className={`html-ai-compose ${promptOptimizing ? 'is-optimizing-prompt' : ''}`} data-guide="html-ai-compose" onSubmit={runAssistant}>
                <input id={projectUploadInputId} ref={projectUploadInputRef} type="file" multiple onChange={handleProjectFolderImport} hidden />
                <input id={imageUploadInputId} type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={handleImageResourceUpload} hidden />
                <div className="html-ai-input-wrap">
                  <textarea
                    ref={assistantInputRef}
                    value={assistantInput}
                    data-guide="html-ai-input"
                    onChange={(event) => setAssistantInput(event.currentTarget.value)}
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter' || event.shiftKey) return
                      if (event.nativeEvent.isComposing) return
                      event.preventDefault()
                      event.currentTarget.form?.requestSubmit()
                    }}
                    placeholder="或直接告诉我..."
                    rows={1}
                  />
                </div>
                <div className="html-ai-compose-toolbar">
                  <div className="html-ai-compose-tools">
                    <div className="html-ai-upload-menu">
                      <button className="html-ai-upload-trigger" type="button" aria-label="导入文件夹或图片资源">
                        <Plus size={21} strokeWidth={2.1} />
                      </button>
                      <div className="html-ai-upload-popover" role="menu">
                        <label htmlFor={projectUploadInputId} role="menuitem">
                          <FolderOpen size={15} />
                          <span>导入文件夹</span>
                        </label>
                        <label htmlFor={imageUploadInputId} role="menuitem">
                          <ImageIcon size={15} />
                          <span>图片资源</span>
                        </label>
                      </div>
                    </div>
                    <button
                      className="html-ai-prompt-optimize"
                      type="button"
                      aria-label={promptOptimizing ? '正在优化提示词' : '一键优化提示词'}
                      title={promptOptimizing ? '正在优化提示词' : '一键优化提示词'}
                      disabled={promptOptimizing || assistantRunning || !assistantInput.trim()}
                      onClick={() => void optimizePrompt()}
                    >
                      <WandSparkles size={17} />
                    </button>
                    {imageResources.length ? (
                      <button className="html-ai-resource-count" type="button" onClick={() => setImageResources([])} aria-label="清空已选图片">
                        <span>已选 {imageResources.length} 张</span>
                        <X size={12} />
                      </button>
                    ) : null}
                  </div>
                  <div className="html-ai-compose-send">
                    {assistantRunning ? (
                      <button
                        type="button"
                        className="is-stop"
                        data-guide="html-ai-submit"
                        aria-label="停止生成"
                        title="停止生成"
                        disabled={!activeJobId}
                        onClick={() => void cancelActiveJob()}
                      >
                        <span aria-hidden="true" />
                      </button>
                    ) : (
                      <button type="submit" data-guide="html-ai-submit" aria-label="发送" title="发送">
                        <ArrowUp size={20} strokeWidth={2.5} />
                      </button>
                    )}
                  </div>
                </div>
              </form>
            </div>
          </section>
        )}
      </main>

      {!templateCenterOpen ? (
      <div
        className="html-editor-split-resizer"
        role="separator"
        aria-label="调整 AI 对话和预览区域宽度"
        aria-orientation="vertical"
        aria-valuemin={20}
        aria-valuemax={80}
        aria-valuenow={Math.round(editorSplitPercent)}
        tabIndex={0}
        onPointerDown={beginEditorSplitResize}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          const delta = event.key === 'ArrowLeft' ? -4 : 4
          const bounds = getEditorSplitBounds()
          const minPercent = bounds?.minPercent ?? 20
          setEditorSplitPercent((value) => clampEditorSplit(value + delta, minPercent, 100 - minPercent))
        }}
      />
      ) : null}

      {!templateCenterOpen ? (
      <aside className={`html-preview-column is-${previewDevice}`}>
        <section className="html-preview-panel">
          <header className="html-preview-panel-head">
            <div className="html-preview-switch" role="tablist" aria-label="右侧视图">
              <button
                type="button"
                className={editorMode === 'preview' ? 'is-active' : ''}
                onClick={() => {
                  setEditorMode('preview')
                  setMobilePanel('preview')
                  setCodeMenuOpen(false)
                }}
                role="tab"
                aria-selected={editorMode === 'preview'}
              >
                预览
              </button>
              <div className="html-code-switch-menu" ref={codeMenuRef}>
                <button
                  type="button"
                  className={editorMode === 'code' || codeMenuOpen ? 'is-active' : ''}
                  onClick={(event) => {
                    event.stopPropagation()
                    setCodeMenuOpen((open) => !open)
                  }}
                  role="tab"
                  aria-selected={editorMode === 'code'}
                  aria-expanded={codeMenuOpen}
                >
                  <span>{editorMode === 'code' ? activeCodeLanguageLabel : '代码'}</span>
                  <ChevronDown size={14} />
                </button>
                {codeMenuOpen ? (
                  <div className="html-code-language-popover" role="menu" aria-label="选择代码语言">
                    {projectLanguageOptions.map((option) => (
                      <button type="button" role="menuitem" onClick={() => selectProjectLanguage(option.id)} key={option.id}>
                        {option.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
            <div className="html-preview-device-row">
              <div className="html-publish-cluster">
                <button className="editor-publish html-editor-publish" type="button" disabled={submitting} onClick={() => void publishHtml()}>
                  发布
                </button>
                {publishNotice ? <div className="html-publish-notice" role="status">{publishNotice}</div> : null}
              </div>
            </div>
          </header>
          <div className="html-preview-body">
            {editorMode === 'code' ? (
              <section className="code-panel" id="html-editor-panel-code" role="tabpanel" aria-label="项目代码">
                <div className="code-editor-shell">
                  <pre aria-hidden="true">{code.split('\n').map((_, index) => `${index + 1}`).join('\n')}</pre>
                  <textarea value={code} onChange={(event) => updateActiveFileContent(event.currentTarget.value)} spellCheck={false} />
                </div>
              </section>
            ) : openingSessionId ? (
              <div className="html-preview-frame html-preview-empty html-preview-loading" role="status" aria-live="polite">
                <RefreshCw size={58} strokeWidth={1.25} />
                <strong>正在读取草稿</strong>
                <span>正在载入会话内容和预览地址</span>
              </div>
            ) : normalizedPreviewDocumentUrl ? (
              <iframe key={previewFrameKey} className="html-preview-frame" title="网页实时预览" sandbox="allow-scripts allow-popups allow-same-origin" src={normalizedPreviewDocumentUrl} />
            ) : previewCode && !previewIssue ? (
              <iframe key={previewFrameKey} className="html-preview-frame" title="网页实时预览" sandbox="allow-scripts allow-popups" srcDoc={previewCode} />
            ) : (
              <div className="html-preview-frame html-preview-empty">
                <FileText size={74} strokeWidth={1.15} />
                <strong>{previewIssue || '文章预览将显示在这里'}</strong>
                <span>在左侧与 AI 对话生成内容</span>
              </div>
            )}
          </div>
        </section>
      </aside>
      ) : null}
    </section>
  )
}
