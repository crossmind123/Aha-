import { useEffect, useRef, useState } from 'react'
import { approveRelayRequest, relaySite, relayUserError } from '../../lib/communityComputeApi'
import { prepareAuthRedirect } from '../../lib/authRedirect'
import type { UserError } from '../../lib/userError'
import { RelayInlineError } from './RelayOrderCard'
import './CommunityComputePage.css'

export default function RelayAuthorizePage({ user, authReady, search, navigate }: {
  user: { id: string; name?: string; displayName?: string; phone?: string } | null
  authReady: boolean
  search: string
  navigate: (path: string, options?: { replace?: boolean }) => void
}) {
  const requestId = new URLSearchParams(search).get('request_id')?.trim() ?? ''
  const returnTo = `/relay/authorize?${new URLSearchParams({ request_id: requestId })}`
  const valid = requestId.length > 0 && requestId.length <= 512
  const prompted = useRef('')
  const pending = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<UserError | null>(null)

  useEffect(() => {
    if (!valid || !authReady || user || prompted.current === returnTo) return
    prompted.current = returnTo
    prepareAuthRedirect(returnTo)
    navigate('/login')
  }, [authReady, navigate, returnTo, user, valid])
  useEffect(() => {
    setError(null)
    setBusy(false)
    return () => {
      pending.current?.abort()
      pending.current = null
    }
  }, [requestId, user?.id])

  async function approve() {
    if (!user || !valid || pending.current) return
    const request = new AbortController()
    pending.current = request
    setBusy(true)
    setError(null)
    try {
      const destination = await approveRelayRequest(requestId, request.signal)
      if (!request.signal.aborted) window.location.replace(destination)
    } catch (reason) {
      if (!request.signal.aborted) setError(relayUserError(reason, '无法完成授权，请从中转站重新发起。'))
    } finally {
      if (pending.current === request) pending.current = null
      if (!request.signal.aborted) setBusy(false)
    }
  }

  return <main className="community-page compute-page relay-page">
    <h1>授权访问 API 中转站</h1>
    <section className="relay-card">
      {!valid ? <p>授权请求无效。请在中转站登录或绑定页面重新发起。</p>
        : !authReady ? <p role="status">正在确认 Aha 登录状态。</p>
          : !user ? <>
            <p>使用 Aha 账号登录或注册，然后确认授权。</p>
            <button className="community-button is-primary" type="button" onClick={() => { prepareAuthRedirect(returnTo); navigate('/login') }}>登录 Aha 账号</button>
            <button className="community-button" type="button" onClick={() => { prepareAuthRedirect(returnTo); navigate('/register') }}>注册 Aha 账号</button>
          </> : <>
            <p>当前 Aha 账号 <strong>{user.name || user.displayName || user.phone || user.id}</strong></p>
            <p>确认后会返回中转站，由中转站完成登录或绑定。授权请求有效期为 5 分钟。</p>
            {error ? <RelayInlineError error={error} /> : null}
            <button type="button" className="community-button is-primary" disabled={busy || error?.code === 'RELAY_OIDC_REQUEST_EXPIRED'} onClick={() => void approve()}>
              {busy ? '正在确认授权' : '继续到 API 中转'}
            </button>
          </>}
      <a className="community-text-link" href={relaySite}>返回中转站</a>
    </section>
  </main>
}
