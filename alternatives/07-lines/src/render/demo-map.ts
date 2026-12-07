/**
 * The routing demo's map, drawn at build time from the saved OpenStreetMap extract and the
 * two saved routes. Only what is inside the frame is kept, simplified to the drawing's
 * resolution, so the page carries a few kilobytes of paths instead of the 200 kB extract.
 */
import { caseStudy } from '../content/case-study.ts'
import { plans } from '../content/demo-routes.ts'
import geo from '../data/budapest-demo.json'

type XY = [number, number]

const PAD = 0.0042
const allPoints = plans.flatMap((plan) => plan.route)
const west = Math.min(...allPoints.map((p) => p[0])) - PAD * 1.6
const east = Math.max(...allPoints.map((p) => p[0])) + PAD * 1.6
const south = Math.min(...allPoints.map((p) => p[1])) - PAD
const north = Math.max(...allPoints.map((p) => p[1])) + PAD

const COS = Math.cos((47.45 * Math.PI) / 180)
export const MAP_WIDTH = 600
const SCALE = MAP_WIDTH / ((east - west) * COS)
export const MAP_HEIGHT = Math.round((north - south) * SCALE)

const project = (lon: number, lat: number): XY => [(lon - west) * COS * SCALE, (north - lat) * SCALE]

const inside = ([x, y]: XY, margin = 40) => x > -margin && x < MAP_WIDTH + margin && y > -margin && y < MAP_HEIGHT + margin

/** Douglas–Peucker: drops points that sit within `tolerance` of the line through their neighbours. */
function simplify(points: XY[], tolerance: number): XY[] {
  if (points.length < 3) return points
  const [ax, ay] = points[0]
  const [bx, by] = points[points.length - 1]
  const dx = bx - ax
  const dy = by - ay
  const length = Math.hypot(dx, dy) || 1
  let worst = 0
  let index = 0
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i]
    const distance = Math.abs(dy * px - dx * py + bx * ay - by * ax) / length
    if (distance > worst) {
      worst = distance
      index = i
    }
  }
  if (worst <= tolerance) return [points[0], points[points.length - 1]]
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)]
}

const fromFlat = (flat: number[]) => {
  const points: XY[] = []
  for (let i = 0; i < flat.length; i += 2) points.push(project(flat[i], flat[i + 1]))
  return points
}

const n = (v: number) => Math.round(v * 10) / 10
const d = (points: XY[], closed = false) =>
  points.map(([x, y], i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`).join('') + (closed ? 'Z' : '')

/** Roads by class, from primary (0) to residential (3); footways are left out. */
function roads() {
  const byClass: string[][] = [[], [], [], []]
  for (const road of geo.roads) {
    if (road.c > 3) continue
    const points = fromFlat(road.p)
    if (!points.some((p) => inside(p))) continue
    byClass[road.c].push(d(simplify(points, 0.6)))
  }
  return byClass
    .map((paths, c) => `<path class="road road--${c}" d="${paths.join('')}"/>`)
    .reverse()
    .join('')
}

function water() {
  return geo.water
    .map((ring) => fromFlat(ring))
    .filter((points) => points.some((p) => inside(p, 400)))
    .map((points) => d(simplify(points, 0.8), true))
    .join('')
}

const route = (id: string) => {
  const plan = plans.find((p) => p.id === id)
  if (!plan) throw new Error(`No plan ${id}`)
  return d(simplify(plan.route.map(([lon, lat]) => project(lon, lat)), 0.4))
}

export function renderDemoMap() {
  const { trip, bridge, description } = caseStudy.demo
  const [b1, b2] = bridge.line.map(([lon, lat]) => project(lon, lat))
  const mid: XY = [(b1[0] + b2[0]) / 2, (b1[1] + b2[1]) / 2]
  // The restriction bar crosses the bridge at right angles.
  const along = Math.atan2(b2[1] - b1[1], b2[0] - b1[0])
  const bar = 17
  const [ux, uy] = [Math.cos(along + Math.PI / 2) * bar, Math.sin(along + Math.PI / 2) * bar]
  const ends = trip.map(({ label, point }) => ({ label, at: project(point[0], point[1]) }))

  // Both routes as dotted traces underneath, then each drawn line on top; only the chosen
  // vehicle's line is shown, so the order between them never matters.
  const ids = ['van', 'hgv']
  const routes =
    ids.map((id) => `<path class="route route--${id} route-ghost" d="${route(id)}"/>`).join('') +
    ids
      .map(
        (id) =>
          `<g class="route route--${id}"><path class="route-case" d="${route(id)}"/><path class="route-line" d="${route(id)}" pathLength="1"/></g>`,
      )
      .join('')

  const terminals = ends
    .map(({ label, at: [x, y] }, i) => {
      // A's letter sits to its left; B's sits above it, clear of both routes, which arrive
      // from either side and turn under it.
      const text = i === 0 ? `x="${n(x - 20)}" y="${n(y + 6)}" text-anchor="end"` : `x="${n(x)}" y="${n(y - 18)}" text-anchor="middle"`
      return `<g class="terminal"><circle cx="${n(x)}" cy="${n(y)}" r="9"/><text ${text}>${label}</text></g>`
    })
    .join('')

  return `<svg class="demo-map" viewBox="0 0 ${MAP_WIDTH} ${MAP_HEIGHT}" role="img" aria-label="${description}" xmlns="http://www.w3.org/2000/svg">
<defs>
<clipPath id="demo-clip"><rect width="${MAP_WIDTH}" height="${MAP_HEIGHT}"/></clipPath>
</defs>
<g clip-path="url(#demo-clip)">
<rect class="land" width="${MAP_WIDTH}" height="${MAP_HEIGHT}"/>
<path class="water" d="${water()}"/>
<g class="roads" fill="none">${roads()}</g>
<g class="routes" fill="none">${routes}</g>
<g class="restriction">
<line class="restriction-bar" x1="${n(mid[0] - ux)}" y1="${n(mid[1] - uy)}" x2="${n(mid[0] + ux)}" y2="${n(mid[1] + uy)}"/>
<text class="restriction-name" x="${n(mid[0] + 4)}" y="${n(mid[1] - 38)}" text-anchor="middle">${bridge.name}</text>
<text class="restriction-limit" x="${n(mid[0] + 4)}" y="${n(mid[1] - 21)}" text-anchor="middle">${bridge.limit}</text>
</g>
${terminals}
</g>
</svg>`
}
