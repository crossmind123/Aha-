import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import { ArrowLeft } from 'lucide-react'
import { SendSpinner } from './SendSpinner'

type LegalDoc = {
  slug: string
  title: string
  path: string
  aliases?: string[]
}

export const LEGAL_DOCS: LegalDoc[] = [
  { slug: 'user-agreement', title: '用户协议', path: '/legal/user-agreement.md', aliases: ['/terms'] },
  { slug: 'privacy-policy', title: '隐私政策', path: '/legal/privacy-policy.md', aliases: ['/privacy'] },
  { slug: 'paid-service-agreement', title: '付费协议', path: '/legal/paid-service-agreement.md' },
  { slug: 'content-review', title: '内容审核规则', path: '/legal/content-review.md' },
  { slug: 'complaint-report', title: '投诉举报处理制度', path: '/legal/complaint-report.md' },
]

const LEGAL_CACHE_PREFIX = 'aha_legal_doc_v1:'
const LEGAL_CACHE_TTL = 7 * 24 * 60 * 60 * 1000

type LegalCacheEnvelope = {
  savedAt: number
  content: string
}

function readLegalCache(path: string): LegalCacheEnvelope | null {
  try {
    const raw = localStorage.getItem(`${LEGAL_CACHE_PREFIX}${path}`)
    return raw ? JSON.parse(raw) as LegalCacheEnvelope : null
  } catch {
    return null
  }
}

function writeLegalCache(path: string, content: string) {
  try {
    localStorage.setItem(`${LEGAL_CACHE_PREFIX}${path}`, JSON.stringify({ savedAt: Date.now(), content } satisfies LegalCacheEnvelope))
  } catch {
    // Static legal docs still load from the network when storage is unavailable.
  }
}

function sameOriginPath(url: URL) {
  return `${url.pathname}${url.search}${url.hash}` || '/'
}

function resolveLegalFallbackHref() {
  const referrerUrl = document.referrer ? new URL(document.referrer, window.location.href) : null
  if (!referrerUrl || referrerUrl.origin !== window.location.origin) return '/'
  return sameOriginPath(referrerUrl)
}

export function getLegalDocFromPath(pathname: string) {
  return LEGAL_DOCS.find((doc) => pathname === `/legal/${doc.slug}` || doc.aliases?.includes(pathname)) ?? null
}

function MarkdownBlock({ block, index }: { block: string; index: number }) {
  const lines = block.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  if (!lines.length) return null
  const first = lines[0]

  if (first.startsWith('# ')) return <h1 key={index}>{first.slice(2)}</h1>
  if (first.startsWith('## ')) return <h2 key={index}>{first.slice(3)}</h2>
  if (first.startsWith('### ')) return <h3 key={index}>{first.slice(4)}</h3>

  if (lines.every((line) => line.startsWith('- '))) {
    return (
      <ul key={index}>
        {lines.map((line, itemIndex) => <li key={itemIndex}>{line.slice(2)}</li>)}
      </ul>
    )
  }

  return (
    <p key={index}>
      {lines.map((line, lineIndex) => (
        <span key={lineIndex}>
          {line}
          {lineIndex < lines.length - 1 ? <br /> : null}
        </span>
      ))}
    </p>
  )
}

export function LegalPage() {
  const doc = getLegalDocFromPath(window.location.pathname)
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [backHref] = useState(resolveLegalFallbackHref)
  const goBack = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    if (window.history.length > 1) {
      window.history.back()
      return
    }
    window.location.href = backHref
  }

  useEffect(() => {
    if (!doc) return
    let alive = true
    const cached = readLegalCache(doc.path)
    const hasUsableCache = Boolean(cached && Date.now() - cached.savedAt <= LEGAL_CACHE_TTL)
    if (cached) setContent(cached.content)
    setLoading(!cached)
    setError('')
    if (hasUsableCache) return () => {
      alive = false
    }
    fetch(doc.path)
      .then((res) => {
        if (!res.ok) throw new Error('文档加载失败')
        return res.text()
      })
      .then((text) => {
        writeLegalCache(doc.path, text)
        if (alive) setContent(text)
      })
      .catch((err) => {
        if (alive && !cached) setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [doc])

  const blocks = useMemo(() => content.split(/\r?\n\r?\n+/).map((block) => block.trim()).filter(Boolean), [content])

  if (!doc) {
    return (
      <main className="legal-page">
        <a className="legal-brand" href="/" aria-label="回到 Aha！灵光一现首页">
          <span className="brand-lockup">
            <img className="brand-icon" src="/favicon.svg" alt="" aria-hidden="true" />
            <span>Aha！灵光一现</span>
          </span>
        </a>
        <section className="legal-shell">
          <a className="legal-back" href={backHref} onClick={goBack}><ArrowLeft size={18} /> 返回上一页</a>
          <h1>文档不存在</h1>
        </section>
      </main>
    )
  }

  return (
    <main className="legal-page">
      <a className="legal-brand" href="/" aria-label="回到 Aha！灵光一现首页">
        <span className="brand-lockup">
          <img className="brand-icon" src="/favicon.svg" alt="" aria-hidden="true" />
          <span>Aha！灵光一现</span>
        </span>
      </a>
      <section className="legal-shell">
        <header className="legal-head">
          <a className="legal-back" href={backHref} onClick={goBack}><ArrowLeft size={18} /> 返回上一页</a>
          <nav className="legal-nav" aria-label="平台规则">
            {LEGAL_DOCS.map((item) => (
              <a className={item.slug === doc.slug ? 'is-active' : ''} href={`/legal/${item.slug}`} key={item.slug}>
                {item.title}
              </a>
            ))}
          </nav>
        </header>
        <article className="legal-document">
          {loading ? <SendSpinner className="home-boot-loader" label="正在加载文档" showLabel /> : null}
          {error ? <p className="legal-error">{error}</p> : null}
          {!loading && !error ? blocks.map((block, index) => <MarkdownBlock block={block} index={index} key={index} />) : null}
        </article>
      </section>
    </main>
  )
}
