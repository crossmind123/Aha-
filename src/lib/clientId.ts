export function makeClientId() {
  const nativeId = globalThis.crypto?.randomUUID?.()
  if (nativeId) return nativeId

  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 10)}`
}
