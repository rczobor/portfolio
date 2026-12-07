// Everything that needs a script. The pages are complete HTML without it: this adds the
// theme button, starts each tile's motion when the tile is first seen, speaks the demo's
// read-outs, and starts the contour shader.
import './styles.css'

const root = document.documentElement
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

// The theme: the system's, unless the visitor has chosen. The button says which is on.
{
  const systemDark = matchMedia('(prefers-color-scheme: dark)')
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]')
  const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : systemDark.matches)
  const show = () => {
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(isDark())))
    // A phone's status bar takes the ground colour of the theme in use, not the system's.
    const ground = getComputedStyle(document.body).backgroundColor
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => (meta.content = ground))
  }
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const theme = isDark() ? 'light' : 'dark'
      root.dataset.theme = theme
      try {
        localStorage.setItem('theme', theme)
      } catch {
        // Private browsing: the choice lasts for this page only.
      }
      show()
    })
  }
  systemDark.addEventListener('change', show)
  show()
}

// A tile's own motion (a route drawing itself) waits until the tile is on screen.
{
  const seen = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('is-seen')
        seen.unobserve(entry.target)
      }
    },
    { threshold: 0.3 },
  )
  document.querySelectorAll('[data-seen]').forEach((tile) => seen.observe(tile))
}

// Choosing a vehicle changes the read-outs by style alone, which a screen reader does not
// announce, so the chosen set is repeated in a live region.
for (const status of document.querySelectorAll<HTMLElement>('[data-demo-status]')) {
  const demo = status.closest('.demo')
  demo?.addEventListener('change', (event) => {
    if (!(event.target instanceof HTMLInputElement) || event.target.name !== 'vehicle') return
    const readouts = demo.querySelectorAll(`[data-vehicle="${event.target.value}"] > div`)
    status.textContent = [...readouts].map((item) => [...item.children].map((part) => part.textContent).join(' ')).join(', ')
  })
}

// The contour shader is its own file, fetched when its tile comes near the screen and the
// browser is idle. Until then, and for good where WebGL is missing or motion is unwanted,
// the tile shows the same lines as a still drawing.
for (const canvas of document.querySelectorAll<HTMLCanvasElement>('canvas[data-topo]')) {
  if (reducedMotion.matches) break
  const near = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      near.disconnect()
      const start = async () => {
        const { startTopo } = await import('./topo-shader.ts')
        if (startTopo(canvas)) canvas.dataset.ready = ''
      }
      if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 2000 })
      else setTimeout(start, 200)
    },
    { rootMargin: '300px' },
  )
  near.observe(canvas)
}
