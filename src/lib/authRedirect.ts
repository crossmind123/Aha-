const AUTH_RETURN_TO_KEY = 'aha:auth-return-to'
const AUTH_PROMPT_KEY = 'aha:auth-prompt'

function safeInternalPath(path: string | null | undefined) {
  if (!path || !path.startsWith('/') || path.startsWith('//')) return null
  return path
}

export function prepareAuthRedirect(returnTo: string, message?: string) {
  const safeReturnTo = safeInternalPath(returnTo)
  if (safeReturnTo) window.sessionStorage.setItem(AUTH_RETURN_TO_KEY, safeReturnTo)
  else window.sessionStorage.removeItem(AUTH_RETURN_TO_KEY)

  if (message) window.sessionStorage.setItem(AUTH_PROMPT_KEY, message)
  else window.sessionStorage.removeItem(AUTH_PROMPT_KEY)
}

export function takeAuthReturnTo(fallback = '/') {
  const returnTo = safeInternalPath(window.sessionStorage.getItem(AUTH_RETURN_TO_KEY))
  window.sessionStorage.removeItem(AUTH_RETURN_TO_KEY)
  return returnTo ?? fallback
}

export function takeAuthPrompt() {
  const message = window.sessionStorage.getItem(AUTH_PROMPT_KEY) ?? ''
  window.sessionStorage.removeItem(AUTH_PROMPT_KEY)
  return message
}
