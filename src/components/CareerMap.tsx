import { useEffect, useState } from 'react'
import { home, stops } from '../content/home.ts'
import { A } from './A.tsx'
import { SEGMENT } from './layout.ts'
import { MapFrame, useLiveMap } from './LiveMap.tsx'
import { MapPoster } from './MapPoster.tsx'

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

  function select(index: number) {
    setSelected(index)
    setFirstLoad(false)
  }

  const { containerRef, map, live } = useLiveMap(async () => {
    const { startCareerMap } = await import('./career-map.ts')
    return (container, token, onReady) => startCareerMap(container, { token, selected, onSelect: select, onReady })
  })
  // Also catches a stop chosen while the map was on its way.
  useEffect(() => map?.select(selected), [map, selected])

  return (
    <div>
      <div className="border border-ink bg-card">
        <MapFrame
          poster={<MapPoster selected={selected} firstLoad={firstLoad} hidden={live} />}
          containerRef={containerRef}
          live={live}
        />
        <div className="flex flex-col gap-4 border-t border-ink px-5 py-[18px]">
          <fieldset className="flex min-w-0 flex-wrap pt-px pl-px noscript:hidden">
            <legend className="sr-only">Career stop</legend>
            {stops.map((stop, index) => (
              <button
                key={stop.id}
                type="button"
                aria-pressed={index === selected}
                onClick={() => select(index)}
                className={`${SEGMENT} grow sm:grow-0`}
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
