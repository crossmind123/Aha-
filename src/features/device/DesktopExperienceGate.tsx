import { useState, type ReactNode } from 'react'
import { isMobileClassDevice } from '../../lib/device'

export function DesktopExperienceGate({ children }: { children: ReactNode }) {
  const [mobileDevice] = useState(isMobileClassDevice)

  if (!mobileDevice || window.location.pathname.startsWith('/apps/') || window.location.pathname === '/community') return children

  return (
    <main className="aha-desktop-experience-gate">
      <img src="/aha-logo-horizontal.svg" alt="Aha！AI 创意社区" />
      <div>
        <h1>请在电脑端体验</h1>
        <p>Aha！的创作与作品体验目前面向电脑浏览器开放。</p>
      </div>
    </main>
  )
}
