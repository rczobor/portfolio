import { readFileSync } from 'node:fs'
import { caseStudy } from '../content/case-study.ts'
import { plans } from '../content/demo-routes.ts'

// This module runs at build time only. It reads the saved OpenStreetMap data around the
// demo trip (0.2 MB) and keeps what the drawing shows, so the page carries a few
// kilobytes of paths and the browser never downloads the data.

type Road = { c: number; p: number[]; n?: string; b?: 1; w?: string }
type Geo = { roads: Road[]; water: number[][] }
type XY = [x: number, y: number]

const geo = JSON.parse(readFileSync(new URL('../../data/budapest-demo.json', import.meta.url), 'utf8')) as Geo
const { demo } = caseStudy

/** The drawing is a square of this many units, north up, around both routes. */
const SIZE = 1000
const CENTRE = { longitude: 19.0855, latitude: 47.4489 }
const HEIGHT_IN_DEGREES = 0.042
const SCALE = SIZE / HEIGHT_IN_DEGREES
// A degree of longitude is this much narrower than a degree of latitude is tall.
const NARROWING = Math.cos((CENTRE.latitude * Math.PI) / 180)
const place = (longitude: number, latitude: number): XY => [
  SIZE / 2 + (longitude - CENTRE.longitude) * NARROWING * SCALE,
  SIZE / 2 - (latitude - CENTRE.latitude) * SCALE,
]

/** A flat `[lon, lat, lon, lat, …]` list as places in the drawing. */
function places(flat: number[]) {
  const points: XY[] = []
  for (let index = 0; index < flat.length; index += 2) points.push(place(flat[index], flat[index + 1]))
  return points
}

const MARGIN = 20
const inside = ([x, y]: XY) => x > -MARGIN && x < SIZE + MARGIN && y > -MARGIN && y < SIZE + MARGIN

/** The stretches of a line that are in the drawing, each with one point beyond its ends. */
function visibleRuns(line: XY[]) {
  const runs: XY[][] = []
  let run: XY[] = []
  for (const [index, point] of line.entries()) {
    const near = inside(point) || (index > 0 && inside(line[index - 1])) || (index + 1 < line.length && inside(line[index + 1]))
    if (near) run.push(point)
    else if (run.length) {
      runs.push(run)
      run = []
    }
  }
  if (run.length) runs.push(run)
  return runs.filter((points) => points.length > 1)
}

/** Douglas–Peucker: drops the points a line can lose without moving by more than `tolerance`. */
function simplify(line: XY[], tolerance: number): XY[] {
  if (line.length < 3) return line
  const [ax, ay] = line[0]
  const [bx, by] = line[line.length - 1]
  const length = Math.hypot(bx - ax, by - ay) || 1
  let farthest = 0
  let distance = 0
  for (let index = 1; index < line.length - 1; index++) {
    const [x, y] = line[index]
    const off = Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length
    if (off > distance) {
      distance = off
      farthest = index
    }
  }
  if (distance <= tolerance) return [line[0], line[line.length - 1]]
  return [...simplify(line.slice(0, farthest + 1), tolerance).slice(0, -1), ...simplify(line.slice(farthest), tolerance)]
}

const d = (line: XY[], digits = 0) => `M${line.map(([x, y]) => `${x.toFixed(digits)} ${y.toFixed(digits)}`).join(' ')}`

/** All roads of some classes as one path. */
function roads(classes: number[], tolerance: number) {
  return geo.roads
    .filter((road) => classes.includes(road.c))
    .flatMap((road) => visibleRuns(places(road.p)))
    .map((run) => d(simplify(run, tolerance)))
    .join('')
}

const WATER = geo.water
  .map((ring) => places(ring))
  .filter((ring) => ring.some(inside))
  .map((ring) => `${d(simplify(ring, 0.8))}Z`)
  .join('')
const STREETS = roads([3, 4], 1.2)
const TERTIARY = roads([2], 0.8)
const MAIN = roads([0, 1], 0.6)

const ROUTES = plans.map((plan) => ({ id: plan.id, d: d(simplify(places(plan.route.flat()), 0.4), 1) }))
const ENDS = demo.trip.map(({ label }, index) => {
  const [longitude, latitude] = plans[0].route.at(-index)!
  return { label, at: place(longitude, latitude) }
})
const [bridgeStart, bridgeEnd] = demo.bridge.line.map(([longitude, latitude]) => place(longitude, latitude))
const BRIDGE: XY = [(bridgeStart[0] + bridgeEnd[0]) / 2, (bridgeStart[1] + bridgeEnd[1]) / 2]
/** How far the base map takes to dissolve at an edge of the drawing. */
const FADE = 70

/**
 * The demo trip on a map drawn from OpenStreetMap data: water, roads, the bridge with its
 * weight limit, and each vehicle's route. `styles.css` shows the route of the vehicle
 * chosen on the element with `data-selected`; with no choice made, as without JavaScript,
 * it shows both.
 */
export function DemoMap() {
  return (
    <svg className="demo-map" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={demo.description}>
      <defs>
        {/* The base map dissolves a little at its edges. */}
        <linearGradient id="demo-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="demo-map__fade" />
          <stop offset="1" className="demo-map__fade" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={WATER} className="demo-map__water" />
      <g className="demo-map__roads">
        <path d={STREETS} className="demo-map__street" />
        <path d={TERTIARY} className="demo-map__tertiary" />
        <path d={MAIN} className="demo-map__case" />
        <path d={MAIN} className="demo-map__main" />
      </g>
      <rect width={SIZE} height={FADE} fill="url(#demo-fade)" />
      <rect width={SIZE} height={FADE} fill="url(#demo-fade)" transform={`matrix(1 0 0 -1 0 ${SIZE})`} />
      <rect width={SIZE} height={FADE} fill="url(#demo-fade)" transform="matrix(0 1 1 0 0 0)" />
      <rect width={SIZE} height={FADE} fill="url(#demo-fade)" transform={`matrix(0 1 -1 0 ${SIZE} 0)`} />

      {/* Each route twice: as it shows when not chosen, and as it draws itself when chosen. */}
      {['demo-map__route', 'demo-map__route demo-map__route--drawn'].map((className) =>
        ROUTES.map((route) => (
          <path key={className + route.id} d={route.d} pathLength="1" className={className} data-vehicle={route.id} />
        )),
      )}

      <g className="demo-map__bridge">
        <circle cx={BRIDGE[0]} cy={BRIDGE[1]} r="32" />
        <text x={BRIDGE[0]} y={BRIDGE[1] + 8} textAnchor="middle">
          {demo.bridge.limit}
        </text>
        <text x={BRIDGE[0]} y={BRIDGE[1] + 68} textAnchor="middle" className="demo-map__name">
          {demo.bridge.name}
        </text>
      </g>
      {ENDS.map(({ label, at: [x, y] }) => (
        <g key={label} className="demo-map__end">
          <circle cx={x} cy={y} r="22" />
          <text x={x} y={y + 8} textAnchor="middle">
            {label}
          </text>
        </g>
      ))}
    </svg>
  )
}
