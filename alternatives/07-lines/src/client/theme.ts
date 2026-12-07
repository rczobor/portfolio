/** The theme follows the system until someone picks one with the button; the pick is remembered. */
export function initTheme() {
  const button = document.getElementById('theme')
  if (!button) return
  const root = document.documentElement
  const media = matchMedia('(prefers-color-scheme: dark)')
  const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : media.matches)
  const sync = () => button.setAttribute('aria-pressed', String(isDark()))
  button.addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark'
    root.dataset.theme = next
    try {
      localStorage.setItem('theme', next)
    } catch {
      // Storage can be blocked; the choice then lasts for this page only.
    }
    sync()
  })
  media.addEventListener('change', sync)
  sync()
}
