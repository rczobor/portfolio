import { type ReactNode, useRef, useState } from 'react'
import { home, stops } from '../content/home.ts'
import { A } from './A.tsx'
import { BOX, CHOICE, DATA, GO, MAP_ROOM, TEXT, TITLE } from './layout.ts'
import { MapFrame, useLiveMap } from './LiveMap.tsx'
import { MapCredit, Sheet } from './Sheet.tsx'

/** The last stop is the present, so the page opens on it. */
const OPENING = stops.length - 1

/**
 * The top of the home page: the map of the stops, the page's own boxes on it (`children`),
 * and the map's key, which is one button per stop and the selected stop's details. Without
 * JavaScript the buttons hide and every stop is listed.
 *
 * Until the map is there, its room shows a picture of its opening view (see `CareerPicture`).
 * The map loads once the visitor has done something (see LiveMap.tsx), shows that it is
 * loading over the picture, then fades in over it. If there can be no map (no JavaScript,
 * token or WebGL 2, or Mapbox refuses it) the picture stays.
 */
export function CareerSheet({ children }: { children: ReactNode }) {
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
    <Sheet
      // The map keeps clear of the boxes: of the title box on the left of a wide screen and
      // of half the key on its right, which the route then ends above, and close to a stop,
      // of the whole key. Elsewhere it leaves room on the right for a stop's label.
      className={`${MAP_ROOM} [--map-foot:214px] [--map-left:12px] [--map-right:116px] wide:[--close-bottom:360px] wide:[--close-left:40px] wide:[--map-left:calc(var(--box)_+_40px)] wide:[--map-right:220px]`}
      map={
        <MapFrame
          poster={<CareerPicture hidden={live}>{loading && !live && !failed && <Loading />}</CareerPicture>}
          containerRef={containerRef}
          live={live}
        />
      }
    >
      {children}
      <div
        className={`${BOX} flex flex-col px-[26px] pt-9 wide:col-start-2 wide:row-span-2 wide:row-start-1 wide:w-[min(400px,100%)] wide:self-end wide:justify-self-end wide:p-0`}
      >
        <p className={`${DATA} pb-3.5 wide:order-last wide:border-t wide:border-ink wide:px-4 wide:py-3 wide:text-base`}>
          {home.map.caption}
        </p>
        <fieldset className="flex min-w-0 flex-col border-t border-ink wide:border-t-0 noscript:hidden">
          <legend className="sr-only">Career stop</legend>
          {stops
            .map((stop, index) => (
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
                className={`${CHOICE} group flex min-h-[50px] items-center gap-3 border-b border-ink px-3.5 text-left text-lg wide:px-4`}
              >
                {/* The stop's number on the map. */}
                <span
                  aria-hidden="true"
                  className="grid size-[26px] shrink-0 place-items-center rounded-full border-2 border-ink bg-ground text-sm font-bold text-ink group-aria-pressed:border-ground group-aria-pressed:bg-accent group-aria-pressed:text-on-accent"
                >
                  {index + 1}
                </span>
                {stop.button}
              </button>
            ))
            // The present first, as in a CV.
            .toReversed()}
        </fieldset>
        <ol aria-live="polite" className="flex flex-col pt-[18px] wide:px-4 wide:pb-2 noscript:gap-6 noscript:pt-0">
          {stops.map((stop, index) => (
            <li
              key={stop.id}
              data-selected={index === selected}
              className="flex flex-col gap-1.5 data-[selected=false]:hidden noscript:data-[selected=false]:flex"
            >
              <p className={`${TITLE} text-[19px] leading-[1.2] wide:text-lg`}>{stop.title}</p>
              <p className={DATA}>{stop.years}</p>
              {stop.text && <p className={TEXT}>{stop.text}</p>}
              <A target={stop.link.target} className={GO}>
                {stop.link.label}
              </A>
            </li>
          ))}
        </ol>
      </div>
    </Sheet>
  )
}

/**
 * A picture of the hero map's opening view (see `.career-poster` in styles.css), with its
 * credit. `children` go over it. For a `MapFrame`, or to fill a positioned box by itself.
 */
export function CareerPicture({ hidden = false, children }: { hidden?: boolean; children?: ReactNode }) {
  return (
    <>
      <div
        // A CSS background and not an <img>, so that the theme can choose the picture.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="img"
        aria-label={home.map.description}
        // Once the live map covers the picture, only the map is announced.
        aria-hidden={hidden}
        className="career-poster absolute inset-0"
      >
        {children}
      </div>
      {!hidden && <MapCredit links={home.map.credit} />}
    </>
  )
}

/**
 * Three dots taking turns, one for each stop, while the map loads. Still for reduced motion.
 * In a box, to stand out from the picture, in the middle of the room the page's boxes leave.
 */
function Loading() {
  return (
    <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center pt-(--map-top)">
      <div className="flex gap-2.5 bg-ground px-3.5 py-3">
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
