import { useEffect, useState } from 'react'
import { isMobileClassDevice } from '../../lib/device'

const mobileViewport = '(max-width: 760px)'

export function useDesktopExperienceGate() {
  const [restricted, setRestricted] = useState(
    () => isMobileClassDevice() || window.matchMedia(mobileViewport).matches,
  )

  useEffect(() => {
    const query = window.matchMedia(mobileViewport)
    const sync = () => setRestricted(isMobileClassDevice() || query.matches)
    query.addEventListener('change', sync)
    sync()
    return () => query.removeEventListener('change', sync)
  }, [])

  return restricted
}

export function DesktopExperienceGate() {
  return (
    <main className="aha-desktop-experience-gate">
      <img src="/aha-logo-horizontal.svg" alt="Aha！AI 创意社区" />
      <div>
        <h1>在电脑端体验更好哦</h1>
      </div>
    </main>
  )
}
