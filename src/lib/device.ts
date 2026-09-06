type NavigatorWithUserAgentData = Navigator & {
  userAgentData?: {
    mobile?: boolean
    platform?: string
  }
}

export function isMobileClassDevice() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false

  const deviceNavigator = navigator as NavigatorWithUserAgentData
  if (deviceNavigator.userAgentData?.mobile === true) return true

  const userAgent = deviceNavigator.userAgent || ''
  if (/Android|iPhone|iPad|iPod|Windows Phone|IEMobile|Opera Mini|webOS|BlackBerry|Mobile/i.test(userAgent)) {
    return true
  }

  const iPadDesktopMode = deviceNavigator.platform === 'MacIntel' && deviceNavigator.maxTouchPoints > 1
  if (iPadDesktopMode) return true

  const coarsePointer = window.matchMedia('(pointer: coarse)').matches
  const cannotHover = window.matchMedia('(hover: none)').matches
  const screenShortSide = Math.min(window.screen.width, window.screen.height)
  return coarsePointer && cannotHover && deviceNavigator.maxTouchPoints > 0 && screenShortSide <= 1024
}

