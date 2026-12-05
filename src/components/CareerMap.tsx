import { useEffect, useRef, useState } from 'react'
import { home, stops } from '../content/home.ts'
import { A } from './A.tsx'
import type { CareerMap as LiveMap } from './career-map.ts'
import { MapPoster } from './MapPoster.tsx'
import { whenIdle } from './when-idle.ts'

const TOKEN = import.meta.env.VITE_MAPBOX_TOKEN
/** The map loads once the card is this close to the screen. */
const NEAR = '300px'

/** Mapbox GL JS draws with WebGL 2 and nothing less. */
const hasWebGL2 = () => Boolean(document.createElement('canvas').getContext('webgl2'))

/**
 * The map card: the map, one button per stop, and the selected stop's details. Without
 * JavaScript the buttons hide and every stop is listed.
 *
 * The map starts as a drawing. The live map loads over it when the card is near the screen
 * and the browser is idle, then fades in. Without a token or WebGL 2 the drawing stays, and
 * the buttons work the same.
 */
export function CareerMap() {
  // The last stop is the present, so the card opens on it.
  const [selected, setSelected] = useState(stops.length - 1)
  const [firstLoad, setFirstLoad] = useState(true)
  const containerRef = useRef<HTMLDivElement>(null)
  /** The stop selected right now, for the map to open on whenever it starts. */
  const selectedRef = useRef(selected)
  const [map, setMap] = useState<LiveMap | null>(null)
  /** The live map has drawn itself and taken over from the drawing. */
  const [live, setLive] = useState(false)

  function select(index: number) {
    setSelected(index)
    setFirstLoad(false)
  }

  useEffect(() => {
    const container = containerRef.current
    if (!container || !TOKEN) return
    const token = TOKEN
    let unmounted = false
    let cancelIdle = () => {}
    let started: LiveMap | null = null

    async function start() {
      // Asked here, not sooner: creating a WebGL context is itself work for an idle moment.
      if (!hasWebGL2()) return
      const { startCareerMap } = await import('./career-map.ts')
      if (unmounted || !container) return
      started = startCareerMap(container, {
        token,
        selected: selectedRef.current,
        onSelect: select,
        onReady: () => setLive(true),
      })
      setMap(started)
    }

    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        near.disconnect()
        cancelIdle = whenIdle(start)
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

  useEffect(() => {
    selectedRef.current = selected
    map?.select(selected)
  }, [map, selected])

  return (
    <div>
      <div className="border border-ink bg-card">
        <div className="relative">
          <MapPoster selected={selected} firstLoad={firstLoad} hidden={live} />
          {/* Mapbox positions its container itself, so the fade lives on a wrapper. */}
          <div
            data-live={live || undefined}
            className="@container invisible absolute inset-0 opacity-0 transition-opacity duration-700 data-live:visible data-live:opacity-100 motion-reduce:transition-none"
          >
            {/* `outline-color` is how the map reads the route colour. */}
            <div ref={containerRef} className="size-full outline-accent" />
          </div>
        </div>
        <div className="flex flex-col gap-4 border-t border-ink px-5 py-[18px]">
          <fieldset className="flex min-w-0 flex-wrap pt-px pl-px noscript:hidden">
            <legend className="sr-only">Career stop</legend>
            {stops.map((stop, index) => (
              <button
                key={stop.id}
                type="button"
                aria-pressed={index === selected}
                onClick={() => select(index)}
                className="-mt-px -ml-px min-h-11 grow cursor-pointer sm:grow-0 border border-ink bg-card px-[18px] text-sm font-medium aria-pressed:bg-ink aria-pressed:text-ground"
              >
                {stop.button}
              </button>
            ))}
          </fieldset>
          <ol aria-live="polite" className="flex flex-col noscript:gap-6">
            {stops.map((stop, index) => (
              <li
                key={stop.id}
                data-selected={index === selected}
                className="flex flex-col gap-1.5 data-[selected=false]:hidden noscript:data-[selected=false]:flex"
              >
                <p className="text-lg font-semibold">{stop.title}</p>
                <p className="font-mono text-[13px] font-medium text-muted">{stop.years}</p>
                <p className="mt-1 text-[15px] leading-[1.55]">{stop.text}</p>
                <A target={stop.link.target} className="mt-1 inline-flex min-h-11 items-center self-start text-[15px] font-semibold">
                  {stop.link.label}
                </A>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <p className="mt-3.5 text-sm leading-normal text-muted">{home.map.caption}</p>
    </div>
  )
}
