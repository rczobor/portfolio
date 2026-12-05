import { type ReactNode, type RefObject, useEffect, useEffectEvent, useRef, useState } from 'react'
import { whenIdle } from './when-idle.ts'

const TOKEN = import.meta.env.VITE_MAPBOX_TOKEN
/** A map loads once its card is this close to the screen. */
const NEAR = '300px'

/** Mapbox GL JS draws with WebGL 2 and nothing less. */
const hasWebGL2 = () => Boolean(document.createElement('canvas').getContext('webgl2'))

/**
 * Loads a live map over its poster when the card is near the screen and the browser is
 * idle. `load` fetches the map's own chunk, and `start` then starts the map with it, seeing
 * the component's state as it is by then. Without a token or WebGL 2 nothing is fetched and
 * the poster stays.
 *
 * Returns the ref for the map's container (see `MapFrame`), the running map, and whether
 * it has drawn itself and taken over from the poster.
 */
export function useLiveMap<Chunk, M extends { stop: () => void }>(
  load: () => Promise<Chunk>,
  start: (chunk: Chunk, container: HTMLElement, token: string, onReady: () => void) => M | null,
) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<M | null>(null)
  const [live, setLive] = useState(false)
  const loadChunk = useEffectEvent(load)
  const startMap = useEffectEvent(start)

  useEffect(() => {
    const container = containerRef.current
    if (!container || !TOKEN) return
    const token = TOKEN
    let unmounted = false
    let cancelIdle = () => {}
    let started: M | null = null

    async function begin() {
      // Asked here, not sooner: creating a WebGL context is itself work for an idle moment.
      if (!hasWebGL2()) return
      const chunk = await loadChunk()
      if (unmounted || !container) return
      started = startMap(chunk, container, token, () => setLive(true))
      setMap(started)
    }

    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        near.disconnect()
        cancelIdle = whenIdle(begin)
      },
      { rootMargin: NEAR },
    )
    near.observe(container)

    return () => {
      unmounted = true
      near.disconnect()
      cancelIdle()
      started?.stop()
    }
  }, [])

  return { containerRef, map, live }
}

type Props = {
  /** The drawing the map fades in over. It stays if the map cannot load. */
  poster: ReactNode
  containerRef: RefObject<HTMLDivElement | null>
  live: boolean
}

/** A poster with the live map over it, once there is one. */
export function MapFrame({ poster, containerRef, live }: Props) {
  return (
    <div className="relative">
      {poster}
      {/* Mapbox positions its container itself, so the fade lives on a wrapper. */}
      <div
        data-live={live || undefined}
        className="@container invisible absolute inset-0 opacity-0 transition-opacity duration-700 data-live:visible data-live:opacity-100 motion-reduce:transition-none"
      >
        {/* `outline-color` is how the map reads the accent colour. */}
        <div ref={containerRef} className="size-full outline-accent" />
      </div>
    </div>
  )
}
