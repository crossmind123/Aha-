import { useEffect, useRef, useState } from 'react'
import { Check, Copy, ExternalLink, Loader2, Share2, X } from 'lucide-react'
import { createCache, rebuild } from 'rrweb-snapshot'
import type { serializedNodeWithId } from 'rrweb-snapshot'
import { UserErrorMeta } from '../../components/UserErrorMeta'
import {
  isToolAccessSessionExpired,
  uploadAiToolPageSnapshot,
  type AiToolAccessSession,
  type ToolSnapshot,
  type ToolSnapshotCaptureResult,
} from '../../lib/toolSnapshotApi'
import { safeUserErrorMessage, toUserError, type UserError } from '../../lib/userError'
import './snapshots.css'

type PageSnapshotShareControlProps = {
  iframe: HTMLIFrameElement | null
  session: AiToolAccessSession | null
  title: string
  enabled: boolean
}

function randomRequestId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function captureFile(value: unknown, fallbackName: string): File | null {
  if (value instanceof File) return value
  if (value instanceof Blob) return new File([value], fallbackName, { type: value.type })
  return null
}

function normalizeCaptureResult(value: unknown): ToolSnapshotCaptureResult {
  if (!value || typeof value !== 'object') throw new Error('页面没有返回有效的捕获结果。')
  const record = value as Record<string, unknown>
  const snapshot = captureFile(record.snapshot, 'snapshot.json.gz')
  if (!snapshot || !['application/gzip', 'application/x-gzip'].includes(snapshot.type)) {
    throw new Error('页面快照格式无效，请刷新应用后重试。')
  }
  const files = (Array.isArray(record.files) ? record.files : []).map((item, index) => {
    if (!item || typeof item !== 'object') throw new Error('页面资源格式无效。')
    const fileRecord = item as Record<string, unknown>
    const key = typeof fileRecord.key === 'string' ? fileRecord.key.trim() : ''
    const file = captureFile(fileRecord.file, key || `asset-${index}`)
    if (!key || !file) throw new Error('页面资源格式无效。')
    return { key, file }
  })
  const viewport = record.viewport && typeof record.viewport === 'object'
    ? record.viewport as Record<string, unknown>
    : {}
  const width = Number(viewport.width)
  const height = Number(viewport.height)
  const nodeCount = Number(record.nodeCount)
  const scrollX = Number(record.scrollX)
  const scrollY = Number(record.scrollY)
  if (![width, height, nodeCount, scrollX, scrollY].every(Number.isFinite) || width <= 0 || height <= 0 || nodeCount <= 0) {
    throw new Error('页面尺寸或节点信息无效。')
  }
  return {
    snapshot,
    files,
    warnings: Array.isArray(record.warnings)
      ? record.warnings.filter((item): item is string => typeof item === 'string' && Boolean(item.trim()))
      : [],
    nodeCount,
    viewport: { width, height },
    scrollX,
    scrollY,
  }
}

function replaceAssetReferences(value: unknown, assetUrls: Map<string, string>): unknown {
  if (typeof value === 'string') {
    let next = value
    assetUrls.forEach((url, key) => {
      const plainPlaceholder = `https://snapshot.invalid/__asset__/${key}`
      const encodedPlaceholder = `https://snapshot.invalid/__asset__/${encodeURIComponent(key)}`
      next = next.split(plainPlaceholder).join(url).split(encodedPlaceholder).join(url)
    })
    return next
  }
  if (Array.isArray(value)) return value.map((item) => replaceAssetReferences(item, assetUrls))
  if (value && typeof value === 'object') {
    Object.entries(value as Record<string, unknown>).forEach(([key, item]) => {
      ;(value as Record<string, unknown>)[key] = replaceAssetReferences(item, assetUrls)
    })
  }
  return value
}

function snapshotLink(snapshot: ToolSnapshot) {
  const shareUrl = snapshot.shareUrl || `/snapshots/${encodeURIComponent(snapshot.snapshotId)}`
  return new URL(shareUrl, window.location.origin).toString()
}

function localSnapshotError(reason: unknown, fallback: string) {
  return safeUserErrorMessage(reason instanceof Error ? reason.message : '', fallback)
}

function SnapshotError({ error, className }: { error: string | UserError; className: string }) {
  const normalized = toUserError(error)
  return (
    <div className={className}>
      <span>{normalized.message}</span>
      <UserErrorMeta errorId={normalized.errorId} />
    </div>
  )
}

export function PageSnapshotShareControl({ iframe, session, title, enabled }: PageSnapshotShareControlProps) {
  const [capture, setCapture] = useState<ToolSnapshotCaptureResult | null>(null)
  const [previewNode, setPreviewNode] = useState<serializedNodeWithId | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [capturing, setCapturing] = useState(false)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [shareTitle, setShareTitle] = useState(title)
  const [publicConfirmed, setPublicConfirmed] = useState(false)
  const [error, setError] = useState<string | UserError | null>(null)
  const [uploadError, setUploadError] = useState<UserError | null>(null)
  const [created, setCreated] = useState<ToolSnapshot | null>(null)
  const [copied, setCopied] = useState(false)
  const [uploadRequestId, setUploadRequestId] = useState('')
  const previewFrameRef = useRef<HTMLIFrameElement | null>(null)
  const assetUrlsRef = useRef<string[]>([])

  useEffect(() => {
    if (!dialogOpen || !capture) return
    let alive = true
    setPreviewLoading(true)
    setPreviewNode(null)
    setError(null)
    assetUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    assetUrlsRef.current = []
    const buildPreview = async () => {
      if (typeof DecompressionStream === 'undefined') {
        throw new Error('当前浏览器无法解压页面快照，请升级浏览器后重试。')
      }
      const assetUrls = new Map<string, string>()
      capture.files.forEach(({ key, file }) => {
        const objectUrl = URL.createObjectURL(file)
        assetUrls.set(key, objectUrl)
        assetUrlsRef.current.push(objectUrl)
      })
      const decompressed = capture.snapshot.stream().pipeThrough(new DecompressionStream('gzip'))
      const raw = await new Response(decompressed).text()
      const parsed = replaceAssetReferences(JSON.parse(raw), assetUrls) as serializedNodeWithId
      if (!parsed || typeof parsed !== 'object') throw new Error('页面快照内容无效。')
      if (alive) setPreviewNode(parsed)
    }
    void buildPreview()
      .catch((reason) => {
        if (alive) setError(localSnapshotError(reason, '本地预览生成失败。'))
      })
      .finally(() => {
        if (alive) setPreviewLoading(false)
      })
    return () => {
      alive = false
    }
  }, [capture, dialogOpen])

  useEffect(() => {
    if (!dialogOpen || !previewNode || !previewFrameRef.current) return
    const frame = previewFrameRef.current
    const doc = frame.contentDocument
    if (!doc) {
      setError('本地预览容器不可用。')
      return
    }
    try {
      doc.open()
      doc.write('<!doctype html><html><head></head><body></body></html>')
      doc.close()
      rebuild(previewNode, {
        doc,
        cache: createCache(),
        hackCss: true,
        afterAppend: (node) => {
          if (node.nodeName.toLowerCase() !== 'head') return
          const policy = doc.createElement('meta')
          policy.httpEquiv = 'Content-Security-Policy'
          policy.content = "default-src 'none'; img-src blob: data:; media-src blob: data:; style-src 'unsafe-inline' blob: data:; font-src blob: data:"
          node.insertBefore(policy, node.firstChild)
        },
      })
      const style = doc.createElement('style')
      style.textContent = 'a,button,input,textarea,select,form,[role="button"]{pointer-events:none!important;cursor:default!important}html,body{overflow:auto!important}'
      doc.head?.appendChild(style)
      doc.querySelectorAll('a').forEach((link) => {
        link.removeAttribute('href')
        link.removeAttribute('target')
        link.setAttribute('tabindex', '-1')
        link.setAttribute('aria-disabled', 'true')
      })
      doc.querySelectorAll<HTMLButtonElement | HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('button,input,textarea,select').forEach((control) => {
        control.disabled = true
        control.setAttribute('tabindex', '-1')
      })
      doc.querySelectorAll('form').forEach((form) => {
        form.removeAttribute('action')
        form.removeAttribute('method')
      })
      doc.querySelectorAll<HTMLElement>('[role="button"]').forEach((control) => {
        control.setAttribute('tabindex', '-1')
        control.setAttribute('aria-disabled', 'true')
      })
      const preventInteraction = (event: Event) => event.preventDefault()
      doc.addEventListener('click', preventInteraction, true)
      doc.addEventListener('submit', preventInteraction, true)
      window.requestAnimationFrame(() => frame.contentWindow?.scrollTo(capture?.scrollX ?? 0, capture?.scrollY ?? 0))
    } catch (reason) {
      setError(localSnapshotError(reason, '本地预览重建失败。'))
    }
  }, [capture, dialogOpen, previewNode])

  useEffect(() => () => {
    assetUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    assetUrlsRef.current = []
  }, [])

  function closeDialog() {
    if (saving) return
    setDialogOpen(false)
    setCapture(null)
    setPreviewNode(null)
    setCreated(null)
    setError(null)
    setUploadError(null)
    setPublicConfirmed(false)
    setUploadRequestId('')
    assetUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    assetUrlsRef.current = []
  }

  async function requestCapture() {
    if (!enabled || !iframe || !session || isToolAccessSessionExpired(session)) return
    setCapturing(true)
    setError(null)
    const requestId = randomRequestId()
    try {
      const trustedOrigin = new URL(session.renderUrl).origin
      const trustedFrame = iframe
      const result = await new Promise<ToolSnapshotCaptureResult>((resolve, reject) => {
        const timeoutId = window.setTimeout(() => {
          window.removeEventListener('message', onMessage)
          reject(new Error('页面捕获超时，请确认应用已加载完成后重试。'))
        }, 30_000)
        function onMessage(event: MessageEvent) {
          if (event.source !== trustedFrame.contentWindow || event.origin !== trustedOrigin) return
          const message = event.data as Record<string, unknown> | null
          if (!message || message.type !== 'lychee_page_snapshot_capture_response' || message.requestId !== requestId) return
          window.clearTimeout(timeoutId)
          window.removeEventListener('message', onMessage)
          try {
            resolve(normalizeCaptureResult(message.result))
          } catch (reason) {
            reject(reason)
          }
        }
        window.addEventListener('message', onMessage)
        trustedFrame.contentWindow?.postMessage({ type: 'lychee_page_snapshot_capture_request', requestId }, trustedOrigin)
      })
      setCapture(result)
      setShareTitle(title.slice(0, 120))
      setUploadRequestId(randomRequestId())
      setCreated(null)
      setUploadError(null)
      setPublicConfirmed(false)
      setDialogOpen(true)
    } catch (reason) {
      setError(localSnapshotError(reason, '页面捕获失败。'))
      setDialogOpen(true)
    } finally {
      setCapturing(false)
    }
  }

  async function uploadSnapshot() {
    if (!capture || !session || !uploadRequestId || !shareTitle.trim() || !publicConfirmed || error) return
    if (isToolAccessSessionExpired(session)) {
      setError('本次体验会话已过期，请关闭窗口并重新进入作品。')
      return
    }
    setSaving(true)
    setUploadError(null)
    try {
      const snapshot = await uploadAiToolPageSnapshot(session.toolId, {
        requestId: uploadRequestId,
        usageSessionId: session.usageSessionId,
        title: shareTitle,
        pageUrl: iframe?.src || session.renderUrl,
        capture,
      })
      setCreated(snapshot)
    } catch (reason) {
      setUploadError(toUserError(reason, '快照上传失败，请重试。'))
    } finally {
      setSaving(false)
    }
  }

  async function copyCreatedLink() {
    if (!created) return
    await navigator.clipboard.writeText(snapshotLink(created))
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <>
      <button type="button" className="work-action-btn snapshot-share-trigger" disabled={!enabled || capturing} onClick={() => void requestCapture()}>
        {capturing ? <Loader2 size={16} className="snapshot-spin" /> : <Share2 size={16} />}
        {capturing ? '正在捕获' : '分享当前结果'}
      </button>
      {dialogOpen ? (
        <div className="snapshot-dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeDialog()
        }}>
          <section className="snapshot-dialog" role="dialog" aria-modal="true" aria-labelledby="snapshot-dialog-title">
            <header>
              <div>
                <h2 id="snapshot-dialog-title">分享当前结果</h2>
                <p>上传前请确认只读页面中的内容和隐私信息。</p>
              </div>
              <button type="button" aria-label="关闭" onClick={closeDialog} disabled={saving}><X size={19} /></button>
            </header>
            {created ? (
              <div className="snapshot-created-state">
                <Check size={28} />
                <h3>分享链接已生成</h3>
                <p>任何拿到链接的人都可以查看这份只读快照。</p>
                <div>
                  <button type="button" className="snapshot-secondary-btn" onClick={() => void copyCreatedLink()}>
                    <Copy size={16} />{copied ? '已复制' : '复制链接'}
                  </button>
                  <a className="snapshot-primary-btn" href={snapshotLink(created)}>
                    查看分享页<ExternalLink size={16} />
                  </a>
                </div>
              </div>
            ) : (
              <>
                <div className="snapshot-preview-shell">
                  {previewLoading ? <div className="snapshot-preview-state"><Loader2 size={22} className="snapshot-spin" />正在生成只读预览</div> : null}
                  {!previewLoading && previewNode ? (
                    <iframe ref={previewFrameRef} title="页面快照只读预览" sandbox="allow-same-origin" allow="autoplay; fullscreen" />
                  ) : null}
                  {!previewLoading && !previewNode && error ? <SnapshotError error={error} className="snapshot-preview-state is-error" /> : null}
                </div>
                {capture?.warnings.length ? (
                  <div className="snapshot-warning-list">
                    <strong>部分内容可能未完整保存</strong>
                    <ul>{capture.warnings.map((warning, index) => <li key={`${warning}-${index}`}>{warning}</li>)}</ul>
                  </div>
                ) : null}
                {error && previewNode ? <SnapshotError error={error} className="snapshot-inline-error" /> : null}
                {uploadError ? <SnapshotError error={uploadError} className="snapshot-inline-error" /> : null}
                <label className="snapshot-title-field">
                  <span>分享标题</span>
                  <input value={shareTitle} maxLength={120} onChange={(event) => setShareTitle(event.currentTarget.value)} />
                </label>
                <label className="snapshot-public-confirm">
                  <input type="checkbox" checked={publicConfirmed} onChange={(event) => setPublicConfirmed(event.currentTarget.checked)} />
                  <span>我已确认内容，了解持有链接的人均可查看</span>
                </label>
                <footer>
                  <button type="button" className="snapshot-secondary-btn" onClick={closeDialog} disabled={saving}>取消</button>
                  <button
                    type="button"
                    className="snapshot-primary-btn"
                    disabled={saving || previewLoading || !previewNode || Boolean(error) || !shareTitle.trim() || !publicConfirmed}
                    onClick={() => void uploadSnapshot()}
                  >
                    {saving ? <Loader2 size={16} className="snapshot-spin" /> : null}
                    {saving ? '正在生成链接' : '生成分享链接'}
                  </button>
                </footer>
              </>
            )}
          </section>
        </div>
      ) : null}
    </>
  )
}
