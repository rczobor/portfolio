import type { FilmParts } from '../relief/index.ts'

/**
 * Starts the contour landscape once the browser is idle, from its own chunk, so it never
 * delays the page. If it cannot start, the page drops back to its plain layout.
 */
export function startReliefWhenIdle(parts?: () => FilmParts) {
  const root = document.documentElement
  const canvas = document.querySelector<HTMLCanvasElement>('[data-relief]')
  if (!canvas || !root.classList.contains('relief')) return

  async function start() {
    const { startRelief } = await import('../relief/index.ts')
    if (!canvas) return
    // Fades the canvas in, now that it has something to show.
    if (startRelief(canvas, parts?.())) canvas.dataset.ready = ''
    else root.classList.remove('relief')
  }

  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1500 })
  else setTimeout(start, 200)
}
