import { caseStudy } from '../content/case-study.ts'
import { bounds, plans } from '../content/demo-routes.ts'
import type { Point } from '../content/geo.ts'
import { mapInsets } from './map-insets.ts'

const { demo } = caseStudy

const [[west, south], [east, north]] = bounds
// A degree of longitude is this much narrower than a degree of latitude is tall.
const NARROWING = Math.cos((((south + north) / 2) * Math.PI) / 180)
/** The longer side of the box around the routes is this long in the drawing. */
const LONG_SIDE = 400
const SCALE = LONG_SIDE / Math.max((east - west) * NARROWING, north - south)
/** The room kept clear around the routes, for the marks at their ends. */
const MARGIN = 56
const WIDTH = (east - west) * NARROWING * SCALE + 2 * MARGIN
const HEIGHT = (north - south) * SCALE + 2 * MARGIN

/** Where a place falls in the drawing, north up. */
const place = ([longitude, latitude]: Point) => [
  MARGIN + (longitude - west) * NARROWING * SCALE,
  MARGIN + (north - latitude) * SCALE,
]
const line = (route: Point[]) => `M${route.map((point) => place(point).map((value) => value.toFixed(1)).join(' ')).join('L')}`
/** The same place as CSS, for a mark laid over the drawing: its middle sits on the place. */
const at = (point: Point) => {
  const [x, y] = place(point)
  return { left: `${(x / WIDTH) * 100}%`, top: `${(y / HEIGHT) * 100}%` }
}

const ROUTES = plans.map((plan) => ({ id: plan.id, d: line(plan.route) }))
const ENDS = demo.trip.map(({ label }, index) => ({ label, point: plans[0].route.at(-index)! }))
const [bridgeStart, bridgeEnd] = demo.bridge.line
const BRIDGE: Point = [(bridgeStart[0] + bridgeEnd[0]) / 2, (bridgeStart[1] + bridgeEnd[1]) / 2]

/**
 * The room to keep clear on each side of the live map in `container`, in pixels, for it to
 * open on the view the drawing shows: the drawing fits, whole and centred, in the room the
 * page's boxes leave (see `mapInsets`).
 */
export function drawingPadding(container: HTMLElement) {
  const insets = mapInsets(container)
  const width = container.clientWidth - insets.left - insets.right
  const height = container.clientHeight - insets.top - insets.bottom
  const scale = Math.min(width / WIDTH, height / HEIGHT)
  const across = (width - WIDTH * scale) / 2 + MARGIN * scale
  const down = (height - HEIGHT * scale) / 2 + MARGIN * scale
  return {
    top: insets.top + down,
    right: insets.right + across,
    bottom: insets.bottom + down,
    left: insets.left + across,
  }
}

const MARK = 'absolute -translate-1/2'
const DOT = 'grid place-items-center rounded-full font-bold'
// Lines keep their width however large the drawing is shown.
const ROAD = '[vector-effect:non-scaling-stroke]'

/**
 * The demo trip drawn from its saved routes: both ways there as roads, and the selected
 * vehicle's as the route. It is what the live map fades in over, and what stays if that map
 * cannot load. The marks are the live map's own, at the size of text whatever the size of
 * the drawing.
 */
export function DemoPoster({ selected, hidden }: { selected: string; hidden: boolean }) {
  return (
    // The room the page's boxes leave, with the drawing as large as fits in it.
    <div className="@container-[size] absolute top-(--map-top) right-(--map-right) bottom-(--map-bottom) left-(--map-left) grid place-items-center">
      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="img"
        aria-label={demo.description}
        // Once the live map covers the drawing, only the map is announced.
        aria-hidden={hidden}
        className="relative"
        style={{ aspectRatio: `${WIDTH} / ${HEIGHT}`, width: `min(100cqw, 100cqh * ${WIDTH / HEIGHT})` }}
      >
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" className="block size-full overflow-visible fill-none">
          <g strokeLinecap="round" strokeLinejoin="round">
            {ROUTES.map(({ id, d }) => (
              <path key={id} d={d} className={`${ROAD} stroke-map-road-case stroke-[10]`} />
            ))}
            {ROUTES.map(({ id, d }) => (
              <path key={id} d={d} className={`${ROAD} stroke-map-road stroke-[6]`} />
            ))}
            {ROUTES.map(({ id, d }) => (
              <g key={id} data-on={id === selected} className="opacity-0 transition-opacity duration-500 data-[on=true]:opacity-100 motion-reduce:transition-none">
                <path d={d} className={`${ROAD} stroke-ground stroke-[12]`} />
                <path d={d} className={`${ROAD} stroke-accent stroke-[7]`} />
              </g>
            ))}
          </g>
        </svg>
        <div aria-hidden="true" className={`${MARK} flex flex-col items-center gap-1`} style={at(BRIDGE)}>
          <span className="bg-ground px-1.5 py-0.5 font-stretch-condensed text-[13px] leading-tight font-semibold whitespace-nowrap">
            {demo.bridge.name}
          </span>
          {/* A limit sign: the one red thing on the map. */}
          <span className={`${DOT} size-[34px] border-[3px] border-limit bg-ground text-[11px]`}>{demo.bridge.limit}</span>
          {/* An empty box of the label's height below keeps the sign itself on the bridge. */}
          <span className="h-[22px]" />
        </div>
        {ENDS.map(({ label, point }) => (
          <span key={label} aria-hidden="true" className={`${MARK} ${DOT} size-[26px] bg-ink text-sm text-ground`} style={at(point)}>
            {label}
          </span>
        ))}
      </div>
    </div>
  )
}
