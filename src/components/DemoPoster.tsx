import { caseStudy } from '../content/case-study.ts'
import { bounds, plans } from '../content/demo-routes.ts'
import type { Point } from '../content/geo.ts'

const WIDTH = 760
const HEIGHT = 520
/** The room kept clear around the routes. */
const MARGIN = 64
/** The same room as a share of the width, for the live map to open on the same view. */
export const MARGIN_SHARE = MARGIN / WIDTH

const [[west, south], [east, north]] = bounds
// A degree of longitude is this much narrower than a degree of latitude is tall.
const NARROWING = Math.cos((((south + north) / 2) * Math.PI) / 180)
const SCALE = Math.min((WIDTH - 2 * MARGIN) / ((east - west) * NARROWING), (HEIGHT - 2 * MARGIN) / (north - south))

/** Where a place falls in the drawing, north up, with the routes centred. */
const place = ([longitude, latitude]: Point) => [
  WIDTH / 2 + (longitude - (west + east) / 2) * NARROWING * SCALE,
  HEIGHT / 2 - (latitude - (south + north) / 2) * SCALE,
]
const line = (route: Point[]) => `M${route.map((point) => place(point).map((value) => value.toFixed(1)).join(' ')).join('L')}`

const { demo } = caseStudy
const ROUTES = plans.map((plan) => ({ id: plan.id, d: line(plan.route) }))
const ENDS = demo.trip.map(({ label }, index) => ({ label, at: place(plans[0].route.at(-index)!) }))
const [bridgeStart, bridgeEnd] = demo.bridge.line.map(place)
const BRIDGE = [(bridgeStart[0] + bridgeEnd[0]) / 2, (bridgeStart[1] + bridgeEnd[1]) / 2]

/**
 * The demo trip drawn from its saved routes: both as roads, and the selected vehicle's in
 * the accent colour. It is what the live map fades in over, and what stays if that map
 * cannot load.
 */
export function DemoPoster({ selected, hidden }: { selected: string; hidden: boolean }) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={demo.description}
      // Once the live map covers the drawing, only the map is announced.
      aria-hidden={hidden}
      className="block h-auto w-full font-sans"
    >
      <rect width={WIDTH} height={HEIGHT} className="fill-map-land" />
      <g className="fill-none" strokeLinecap="round" strokeLinejoin="round">
        {ROUTES.map(({ id, d }) => (
          <path key={id} d={d} className="stroke-map-road-case stroke-[9]" />
        ))}
        {ROUTES.map(({ id, d }) => (
          <path key={id} d={d} className="stroke-map-road stroke-[6]" />
        ))}
      </g>
      {ROUTES.map(({ id, d }) => (
        <path key={id} d={d} pathLength="1" className={`route-leg ${id === selected ? 'on' : ''}`} />
      ))}
      <circle cx={BRIDGE[0]} cy={BRIDGE[1]} r="15" className="fill-card stroke-accent stroke-[3]" />
      <text x={BRIDGE[0]} y={BRIDGE[1] + 3.5} textAnchor="middle" className="fill-ink text-[10px] font-semibold">
        {demo.bridge.limit}
      </text>
      <text x={BRIDGE[0]} y={BRIDGE[1] - 24} textAnchor="middle" className="fill-ink font-mono text-[11px] font-medium">
        {demo.bridge.name}
      </text>
      {ENDS.map(({ label, at: [x, y] }) => (
        <g key={label}>
          <circle cx={x} cy={y} r="12" className="fill-ink" />
          <text x={x} y={y + 4} textAnchor="middle" className="fill-ground text-[11px] font-bold">
            {label}
          </text>
        </g>
      ))}
    </svg>
  )
}
