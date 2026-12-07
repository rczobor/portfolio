const THEMES = ['system', 'light', 'dark'] as const
const STORAGE_KEY = 'theme'
const GROUND = { light: '#f6f7f4', dark: '#0e1113' }

/**
 * Makes the theme button step through system, light and dark. The choice is an attribute
 * on <html>, which the CSS follows; the script in the page's head applies a stored choice
 * before anything is painted.
 */
export function initTheme() {
  const root = document.documentElement
  const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]')]
  const systemGround = metas.map((meta) => meta.content)

  /** The browser's own bars take the page's ground colour, chosen or the system's. */
  function colourBars() {
    const theme = root.dataset.theme
    for (const [index, meta] of metas.entries()) {
      meta.content = theme === 'light' || theme === 'dark' ? GROUND[theme] : systemGround[index]
    }
  }

  colourBars()
  document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
    const current = THEMES.find((theme) => theme === root.dataset.theme) ?? 'system'
    const next = THEMES[(THEMES.indexOf(current) + 1) % THEMES.length]
    if (next === 'system') delete root.dataset.theme
    else root.dataset.theme = next
    try {
      if (next === 'system') localStorage.removeItem(STORAGE_KEY)
      else localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Storage can be blocked. The choice then lasts until the page is left.
    }
    colourBars()
  })
}
