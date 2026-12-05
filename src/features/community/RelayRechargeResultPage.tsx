import { useEffect, useRef } from 'react'
import { prepareAuthRedirect } from '../../lib/authRedirect'
import { COMPUTE_BALANCE_CHANGED } from '../../lib/communityComputeApi'
import { RelayOrderCard, relayOrderSettled } from './RelayOrderCard'
import './CommunityComputePage.css'

export default function RelayRechargeResultPage({ userId, authReady, search, navigate }: {
  userId?: string
  authReady: boolean
  search: string
  navigate: (path: string, options?: { replace?: boolean }) => void
}) {
  const orderId = new URLSearchParams(search).get('order_id') ?? ''
  const valid = /^[1-9]\d{0,19}$/.test(orderId)
  const returnTo = `/relay/recharge/result?order_id=${encodeURIComponent(orderId)}`
  const prompted = useRef('')

  useEffect(() => {
    if (!valid || !authReady || userId || prompted.current === returnTo) return
    prompted.current = returnTo
    prepareAuthRedirect(returnTo)
    navigate('/login')
  }, [authReady, navigate, returnTo, userId, valid])

  return <main className="community-page compute-page relay-page">
    <h1>充值结果</h1>
    {!valid ? <div className="relay-status"><p>缺少有效订单号。请在社区算力的我的订单中查询。</p></div>
      : !authReady ? <p role="status">正在确认登录状态。</p>
        : !userId ? <div className="relay-card">
          <p>登录后可以查看这笔充值订单。</p>
          <button className="community-button is-primary" type="button" onClick={() => { prepareAuthRedirect(returnTo); navigate('/login') }}>登录查询</button>
        </div>
          : <RelayOrderCard key={`${userId}:${orderId}`} orderId={orderId} onUpdate={(order) => {
            if (relayOrderSettled(order.status)) window.dispatchEvent(new Event(COMPUTE_BALANCE_CHANGED))
          }} />}
    <a className="community-text-link" href="/compute#relay-orders">前往我的订单</a>
  </main>
}
