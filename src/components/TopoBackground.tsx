import { useEffect, useRef } from 'react'

/**
 * The generative background, self-contained so another effect can take its place: this
 * component is the canvas, and `topo-shader.ts` draws on it. To swap the effect, point the
 * import at a module with the same `startTopo(canvas)` contract.
 *
 * The shader is its own chunk, fetched once the browser is idle, so it never delays the
 * page. Without JavaScript or WebGL the canvas stays empty and invisible.
 */
export function TopoBackground({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let stop: (() => void) | null = null
    let unmounted = false

    async function start() {
      const { startTopo } = await import('./topo-shader.ts')
      if (unmounted || !canvas) return
      stop = startTopo(canvas)
      // Fades the canvas in, now that it has something to show.
      if (stop) canvas.dataset.ready = ''
    }

    let cancel: () => void
    if ('requestIdleCallback' in window) {
      const handle = requestIdleCallback(start, { timeout: 2000 })
      cancel = () => cancelIdleCallback(handle)
    } else {
      // Safari has no requestIdleCallback.
      const handle = setTimeout(start, 200)
      cancel = () => clearTimeout(handle)
    }

    return () => {
      unmounted = true
      cancel()
      stop?.()
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      // `color` and `outline-color` are how the shader reads the line and accent colours.
      className={`pointer-events-none text-topo opacity-0 outline-accent transition-opacity duration-1000 data-ready:opacity-100 motion-reduce:transition-none ${className}`}
    />
  )
}
