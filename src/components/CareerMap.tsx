import { useRef, useState } from 'react'
import { home, stops } from '../content/home.ts'
import { A } from './A.tsx'
import { SEGMENT } from './layout.ts'
import { MapFrame, useLiveMap } from './LiveMap.tsx'

/** The last stop is the present, so the card opens on it. */
const OPENING = stops.length - 1

/**
 * The map card: the map, one button per stop, and the selected stop's details. Without
 * JavaScript the buttons hide and every stop is listed.
 *
 * Until the map is there, the card shows a picture of its opening view (see `.career-poster`
 * in styles.css). The map loads once the visitor has done something (see LiveMap.tsx), shows
 * that it is loading over the picture, then fades in over it. If there can be no map (no
 * JavaScript, token or WebGL 2, or Mapbox refuses it) the picture stays.
 */
export function CareerMap() {
  const [selected, setSelected] = useState(OPENING)
  /** Whether the visitor has chosen a stop, which counts before the map has started. */
  const chosen = useRef(false)
  const { containerRef, map, loading, live, failed } = useLiveMap(
    () => import('./career-map.ts'),
    ({ startCareerMap }, container, token, onReady, onFail) => {
      // It opens as its picture shows it, then moves to the stop chosen.
      const started = startCareerMap(container, { token, selected: OPENING, onSelect: setSelected, onReady, onFail })
      if (chosen.current) started?.select(selected)
      return started
    },
  )

  return (
    <div>
      <div className="border border-ink bg-card">
        {/* The picture's size decides which picture it is. */}
        <div className="@container border-b border-ink">
          <MapFrame
            poster={
              <div
                // A CSS background and not an <img>, so that the theme can choose the picture.
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                role="img"
                aria-label={home.map.description}
                // Once the live map covers the picture, only the map is announced.
                aria-hidden={live}
                className="career-poster relative aspect-[19/13] bg-map-land"
              >
                {loading && !live && !failed && <Loading />}
              </div>
            }
            containerRef={containerRef}
            live={live}
          />
        </div>
        <div className="flex flex-col gap-4 px-5 py-[18px]">
          <fieldset className="flex min-w-0 flex-wrap pt-px pl-px noscript:hidden">
            <legend className="sr-only">Career stop</legend>
            {stops.map((stop, index) => (
              <button
                key={stop.id}
                type="button"
                aria-pressed={index === selected}
                onClick={() => {
                  setSelected(index)
                  chosen.current = true
                  // Also when it is already selected: the map opens over the whole route.
                  map?.select(index)
                }}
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

/**
 * Three dots taking turns, one for each stop, while the map loads. Still for reduced motion.
 * On a patch of card, to stand out from the picture.
 */
function Loading() {
  return (
    <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
      <div className="flex gap-2.5 border border-ink bg-card px-3.5 py-3">
        {stops.map((stop, index) => (
          <span
            key={stop.id}
            className="size-2.5 animate-stop-pulse rounded-full bg-accent motion-reduce:animate-none motion-reduce:opacity-60"
            style={{ animationDelay: `${index * 0.2}s` }}
          />
        ))}
      </div>
    </div>
  )
}
