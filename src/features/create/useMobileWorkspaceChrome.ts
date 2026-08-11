import { useCallback, useEffect, useState } from 'react'

const mobileWorkspaceQuery = '(max-width: 560px)'

function mobileViewportMatches() {
  return typeof window !== 'undefined' && window.matchMedia(mobileWorkspaceQuery).matches
}

export function useMobileWorkspaceChrome() {
  const [mobileViewport, setMobileViewport] = useState(mobileViewportMatches)
  const [conversationOpen, setConversationOpen] = useState(false)

  useEffect(() => {
    const query = window.matchMedia(mobileWorkspaceQuery)
    const sync = () => {
      setMobileViewport(query.matches)
      if (!query.matches) setConversationOpen(false)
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
