// The theme follows the system until the reader chooses. The choice is kept for next time
// and applied before first paint by a line in each page's <head>.

export type Theme = 'light' | 'dark'

const system = matchMedia('(prefers-color-scheme: dark)')
const root = document.documentElement
const listeners = new Set<(theme: Theme) => void>()

export function currentTheme(): Theme {
  const chosen = root.dataset.theme
  return chosen === 'light' || chosen === 'dark' ? chosen : system.matches ? 'dark' : 'light'
}

/** Calls back whenever the theme changes, whether by the button or the system. */
export function onThemeChange(listener: (theme: Theme) => void) {
  listeners.add(listener)
}

const announce = () => listeners.forEach((listener) => listener(currentTheme()))

export function setUpThemeButton() {
  const button = document.querySelector<HTMLButtonElement>('.theme')
  if (!button) return
  const label = () => {
    const next = currentTheme() === 'dark' ? 'day' : 'night'
    button.setAttribute('aria-label', `Switch to ${next}`)
    button.dataset.shows = next === 'day' ? 'sun' : 'moon'
  }
  button.hidden = false
  label()
  onThemeChange(label)
  system.addEventListener('change', announce)
  button.addEventListener('click', () => {
    const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark'
    root.dataset.theme = next
    // The browser's own bar follows the choice too, not only the system setting.
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => (meta.content = next === 'dark' ? '#070b15' : '#edeff2'))
    try {
      localStorage.setItem('theme', next)
    } catch {
      // Private browsing: the choice lasts for this page only.
    }
    announce()
  })
}

/** Gives the fixed bar a backing once the page has scrolled, so text passing under it stays out of the way. */
export function setUpTopBar(scrolledPast: () => boolean = () => scrollY > 8) {
  const bar = document.querySelector('.top')
  if (!bar) return
  const update = () => bar.classList.toggle('is-solid', scrolledPast())
  addEventListener('scroll', update, { passive: true })
  addEventListener('resize', update)
  update()
}
