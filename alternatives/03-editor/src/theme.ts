const system = () => matchMedia('(prefers-color-scheme: dark)')

/** The theme follows the system until the reader picks one. */
export const isDark = () => (document.documentElement.dataset.theme ?? (system().matches ? 'dark' : 'light')) === 'dark'

export function toggleTheme() {
  const next = isDark() ? 'light' : 'dark'
  document.documentElement.dataset.theme = next
  try {
    localStorage.setItem('theme', next)
  } catch {
    // Storage is blocked: the choice lasts for this visit.
  }
  dispatchEvent(new Event('themechange'))
}

/** Calls back whenever the theme on screen may have changed. */
export function onTheme(listener: () => void) {
  const media = system()
  media.addEventListener('change', listener)
  addEventListener('themechange', listener)
  return () => {
    media.removeEventListener('change', listener)
    removeEventListener('themechange', listener)
  }
}
