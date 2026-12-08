import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { AUTH_SESSION_EXPIRED_EVENT, getToken } from '../../lib/api'
import { COMPUTE_BALANCE_CHANGED, fetchComputeOverview, relayUserError, type ComputeOverview } from '../../lib/communityComputeApi'
import type { UserError } from '../../lib/userError'

const Page = lazy(() => import('./CommunityComputePage'))
type Snapshot = { userId: string; session: string; at: number; data: ComputeOverview }
let last: Snapshot | null = null
const invalidate = () => { last = null }
window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, invalidate)
window.addEventListener(COMPUTE_BALANCE_CHANGED, invalidate)

function useAccount(userId: string | undefined, ready: boolean) {
  const [overview, setOverview] = useState<ComputeOverview | null>(null)
  const [error, setError] = useState<UserError | null>(null)
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision(n => n + 1), [])
  useEffect(() => {
    if (!ready || !userId) return
    const request = new AbortController()
    const session = getToken()
    setError(null)
    queueMicrotask(async () => {
      if (request.signal.aborted) return
      try {
        const data = await fetchComputeOverview(request.signal)
        if (request.signal.aborted) return
        last = data.linked && session && session === getToken() ? { userId, session, at: Date.now(), data } : null
        setOverview(data)
      } catch (reason) {
        if (request.signal.aborted) return
        invalidate()
        setError(relayUserError(reason, '暂时无法读取算力总览。'))
      }
    })
    return () => request.abort()
  }, [ready, userId, revision])
  const snapshot = ready && !overview && !error && last && last.userId === userId && last.session === getToken() && Date.now() - last.at < 60_000 ? last : null
  return { overview, setOverview, error, snapshot, revision, refresh }
}

export type ComputeAccount = ReturnType<typeof useAccount>

export default function CommunityComputeRoute(props: { userId?: string; authReady: boolean; navigate: (path: string) => void }) {
  const account = useAccount(props.userId, props.authReady)
  return <Suspense fallback={<main className="community-page"><h1>社区算力</h1></main>}>
    <Page {...props} account={account} />
  </Suspense>
}
