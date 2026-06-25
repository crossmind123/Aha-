export type ThemeMode = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'aha_theme'

export function readTheme(): ThemeMode {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

function themeDataset(theme: ThemeMode) {
  return theme === 'dark' ? 'night' : 'day'
}

export function applyTheme(theme: ThemeMode) {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = themeDataset(theme)
  const favicon = document.querySelector<HTMLLinkElement>('link[data-app-favicon]')
  if (favicon) favicon.href = '/favicon.svg'
}

export function writeTheme(theme: ThemeMode) {
  if (typeof document === 'undefined') return
  applyTheme(theme)
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // The visual theme still applies even when storage is unavailable.
  }
}

let themeSyncMounted = false

function syncThemeFromStorage() {
  applyTheme(readTheme())
}

export function initializeTheme() {
  syncThemeFromStorage()
  if (typeof window === 'undefined' || themeSyncMounted) return
  themeSyncMounted = true

  window.addEventListener('pageshow', syncThemeFromStorage)
  window.addEventListener('focus', syncThemeFromStorage)
  window.addEventListener('storage', (event) => {
    if (event.key === THEME_STORAGE_KEY) syncThemeFromStorage()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncThemeFromStorage()
  })
}
