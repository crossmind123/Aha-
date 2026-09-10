import { currentAppPath, normalizeAppPath } from './appLinks'

export function bindAppRouteBridge(iframe: HTMLIFrameElement, renderUrl: string) {
  const expectedOrigin = new URL(renderUrl, window.location.href).origin
  const workPathname = window.location.pathname
  let pendingNavigation: string | null = null
  const onMessage = (event: MessageEvent) => {
    if (event.source !== iframe.contentWindow || event.origin !== expectedOrigin || event.data?.type !== 'lychee_app_route_changed' || window.location.pathname !== workPathname) return
    const { action, appPath: rawPath } = event.data
    if (!['PUSH', 'REPLACE', 'POP', 'HASH', 'READY'].includes(action) || typeof rawPath !== 'string') return
    try {
      const appPath = normalizeAppPath(rawPath)
      if (action === 'READY') {
        iframe.contentWindow?.postMessage({ type: 'lychee_app_host_ready' }, expectedOrigin)
      }
      if (pendingNavigation !== null) {
        if (appPath === pendingNavigation) pendingNavigation = null
        return
      }
      const url = new URL(window.location.href)
      if (currentAppPath() === appPath) return
      url.searchParams.set('app_path', appPath)
      if (action === 'PUSH') window.history.pushState(window.history.state, '', url)
      else window.history.replaceState(window.history.state, '', url)
    } catch { /* Ignore invalid messages from an application. */ }
  }
  const onPopState = () => {
    if (window.location.pathname !== workPathname) return
    try {
      pendingNavigation = currentAppPath()
      iframe.contentWindow?.postMessage({ type: 'lychee_app_route_navigate', appPath: pendingNavigation }, expectedOrigin)
    } catch { /* Do not forward invalid paths. */ }
  }
  window.addEventListener('message', onMessage)
  window.addEventListener('popstate', onPopState)
  return () => {
    window.removeEventListener('message', onMessage)
    window.removeEventListener('popstate', onPopState)
  }
}
