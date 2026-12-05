import { useEffect, useState } from 'react'
import { fetchSiteConfig, type SiteConfig } from '../../lib/communityContentApi'

const configPages = new Set(['/', '/works', '/compute', '/subscription', '/campus'])

export function useSiteConfig(pathname: string) {
  const [config, setConfig] = useState<SiteConfig | null>(null)

  useEffect(() => {
    if (!configPages.has(pathname)) return
    const request = new AbortController()
    fetchSiteConfig(request.signal).then(
      (data) => { if (!request.signal.aborted) setConfig(data) },
      () => { if (!request.signal.aborted) setConfig(null) },
    )
    return () => request.abort()
  }, [pathname])

  return config
}
