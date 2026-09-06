import { useCallback, useEffect, useState } from 'react'
import { isMobileClassDevice } from '../../lib/device'

const mobileWorkspaceQuery = '(max-width: 900px)'

function mobileViewportMatches() {
  return typeof window !== 'undefined'
    && isMobileClassDevice()
    && window.matchMedia(mobileWorkspaceQuery).matches
}

export function useMobileWorkspaceChrome() {
  const [mobileViewport, setMobileViewport] = useState(mobileViewportMatches)
  const [conversationOpen, setConversationOpen] = useState(false)

  useEffect(() => {
    const query = window.matchMedia(mobileWorkspaceQuery)
    const sync = () => {
      const mobile = isMobileClassDevice() && query.matches
      setMobileViewport(mobile)
      if (!mobile) setConversationOpen(false)
    }
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])

  const openConversation = useCallback(() => setConversationOpen(true), [])
  const closeConversation = useCallback(() => setConversationOpen(false), [])

  return {
    mobileViewport,
    conversationOpen,
    openConversation,
    closeConversation,
  }
}
