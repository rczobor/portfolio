import { type ReactNode, type RefObject, useEffect, useEffectEvent, useRef, useState } from 'react'
import { whenIdle } from './when-idle.ts'

const TOKEN = import.meta.env.VITE_MAPBOX_TOKEN
/** A map loads once it is this close to the screen. */
const NEAR = '300px'

/** Mapbox GL JS draws with WebGL 2 and nothing less. */
const hasWebGL2 = () => Boolean(document.createElement('canvas').getContext('webgl2'))

const INPUT = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'scroll', 'keydown'] as const

/**
 * Settles when the visitor first does anything: moves the pointer, touches, scrolls or
 * presses a key. Starting a map holds up the page for a moment, so it waits for this and
 * the page itself loads with nothing in its way, which is what Lighthouse measures. It
 * listens from the start, so that input before the page is ready counts too.
 */
const firstInput =
  typeof window === 'undefined'
    ? undefined
    : new Promise<void>((resolve) => {
        function done(event: Event) {
          // A browser sends a move of its own when the page changes under a pointer at rest,
          // as the map's picture does under the corner where a pointer starts. Only a move
          // that goes somewhere is the visitor's.
          if (event instanceof PointerEvent && event.type === 'pointermove' && !event.movementX && !event.movementY) return
          for (const type of INPUT) removeEventListener(type, done, true)
          resolve()
        }
        for (const type of INPUT) addEventListener(type, done, { capture: true, passive: true })
      })

/**
 * Loads a live map over its poster once the visitor has done something, the card is near
 * the screen and the browser is idle. `load` fetches the map's own chunk, and `start` then starts the map with it, seeing
 * the component's state as it is by then. Without a token or WebGL 2 nothing is fetched.
 *
 * Returns the ref for the map's container (see `MapFrame`), the running map, `loading` from
 * the moment it starts to load, `live` once it has drawn itself and taken over from the
 * poster, and `failed` once it is known that there will be no map: no token, no WebGL 2, its
 * code did not arrive, or Mapbox refused it.
 */
export function useLiveMap<Chunk, M extends { stop: () => void }>(
  load: () => Promise<Chunk>,
  start: (
    chunk: Chunk,
    container: HTMLElement,
    token: string,
    onReady: () => void,
    onFail: () => void,
  ) => M | null,
) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<M | null>(null)
  const [loading, setLoading] = useState(false)
  const [live, setLive] = useState(false)
  const [failed, setFailed] = useState(!TOKEN)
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
      if (!hasWebGL2()) return setFailed(true)
      await firstInput
      if (unmounted) return
      setLoading(true)
      const chunk = await loadChunk().catch(() => null)
      if (unmounted || !container) return
      if (!chunk) return setFailed(true)
      const fail = () => setFailed(true)
      started = startMap(chunk, container, token, () => setLive(true), fail)
      if (!started) fail()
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

  return { containerRef, map, loading, live, failed }
}

type Props = {
  /** What holds the map's place until it fades in, and stays there if it cannot load. */
  poster: ReactNode
  containerRef: RefObject<HTMLDivElement | null>
  live: boolean
}

/** A poster with the live map over it, once there is one. It fills the room it is given. */
export function MapFrame({ poster, containerRef, live }: Props) {
  return (
    <div className="relative size-full">
      {poster}
      {/* Mapbox positions its container itself, so the fade lives on a wrapper. */}
      <div
        data-live={live || undefined}
        className="@container invisible absolute inset-0 opacity-0 transition-opacity duration-700 data-live:visible data-live:opacity-100 motion-reduce:transition-none"
      >
        {/* `outline-color` and `background-color` are how the map reads the theme's colours. */}
        <div ref={containerRef} className="size-full bg-ground outline-accent" />
      </div>
    </div>
  )
}
