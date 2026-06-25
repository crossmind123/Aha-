const REGISTER_GUIDE_KEY = 'aha_show_guide_after_register'
const REGISTER_PROFILE_SETUP_KEY = 'aha_profile_setup_after_register'
const REGISTER_FLOW_TTL_MS = 30 * 60 * 1000

type RegisterFlowMarker = {
  userId: string
  requestedAt: number
}

function clearRegisterFlowMarkers() {
  sessionStorage.removeItem(REGISTER_GUIDE_KEY)
  sessionStorage.removeItem(REGISTER_PROFILE_SETUP_KEY)
}

function readRegisterFlowMarker(key: string) {
  const raw = sessionStorage.getItem(key)
  if (!raw) return null
  try {
    const marker = JSON.parse(raw) as Partial<RegisterFlowMarker>
    if (!marker.userId || typeof marker.userId !== 'string' || typeof marker.requestedAt !== 'number') {
      clearRegisterFlowMarkers()
      return null
    }
    if (Date.now() - marker.requestedAt > REGISTER_FLOW_TTL_MS) {
      clearRegisterFlowMarkers()
      return null
    }
    return marker as RegisterFlowMarker
  } catch {
    clearRegisterFlowMarkers()
    return null
  }
}

function writeRegisterFlowMarker(key: string, userId: string) {
  sessionStorage.setItem(key, JSON.stringify({ userId, requestedAt: Date.now() }))
}

export function requestGuideAfterRegister(userId: string) {
  try {
    if (!userId) return
    writeRegisterFlowMarker(REGISTER_GUIDE_KEY, userId)
    writeRegisterFlowMarker(REGISTER_PROFILE_SETUP_KEY, userId)
  } catch {
    /* Ignore storage failures; registration should still succeed. */
  }
}

export function shouldSetupProfileAfterRegister(userId: string) {
  try {
    const marker = readRegisterFlowMarker(REGISTER_PROFILE_SETUP_KEY)
    return marker?.userId === userId
  } catch {
    return false
  }
}

export function completeProfileSetupAfterRegister(userId: string) {
  try {
    const marker = readRegisterFlowMarker(REGISTER_PROFILE_SETUP_KEY)
    if (marker && marker.userId !== userId) return
    sessionStorage.removeItem(REGISTER_PROFILE_SETUP_KEY)
  } catch {
    /* Ignore storage failures; profile has already been saved. */
  }
}

export function consumeGuideAfterRegister(userId: string) {
  try {
    const marker = readRegisterFlowMarker(REGISTER_GUIDE_KEY)
    const shouldOpen = marker?.userId === userId
    if (shouldOpen) sessionStorage.removeItem(REGISTER_GUIDE_KEY)
    return shouldOpen
  } catch {
    return false
  }
}
