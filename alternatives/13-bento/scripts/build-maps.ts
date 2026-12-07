// Draws the maps once, ahead of the build: `pnpm maps`.
//
// Reads the saved OpenStreetMap data in `../_shared/geo` and writes
//   public/maps/career.svg, demo.svg   the base maps, one <path> per layer
//   public/maps/contours.svg           a still frame of the contour lines
//   src/generated/maps.json            routes, stops and markers in the same coordinates
//
// The pages reference the base maps with <use href="maps/career.svg#map">, so the 1 MB of
// source data never reaches a visitor, the drawn map is a cacheable file outside the HTML,
// and it still takes its colours from the page: every layer is styled with the page's
// custom properties, which a <use> passes down.
//
// One unit is one metre: x east and y south of a fixed corner of each map (ORIGIN), not of
// the data's own bounds, so the data can be cut again without moving anything drawn on it.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

type Xy = [x: number, y: number]
type Road = { c: number; p: number[]; n?: string; b?: 1; w?: string }
type Geo = {
  bbox: [west: number, south: number, east: number, north: number]
  roads: Road[]
  rail: { t: 'tram' | 'subway' | 'rail'; p: number[] }[]
  water: number[][]
  parks: number[][]
  buildings?: { h: number; p: number[] }[]
}
type Routes = { features: { properties: Record<string, string | number>; geometry: { coordinates: number[][] } }[] }

const shared = new URL('../../_shared/', import.meta.url)
const out = new URL('../', import.meta.url)
const read = <T>(path: string) => JSON.parse(readFileSync(new URL(path, shared), 'utf8')) as T

const METRES_PER_DEGREE = 111_320
const SQUASH = Math.cos((47.5 * Math.PI) / 180)

/** Each map's corner: `[longitude, latitude]` of the point that is `0 0`. */
const ORIGIN = { career: [19.04, 47.565], demo: [19.045, 47.478] }

function projection([west, north]: number[]) {
  return (lon: number, lat: number): Xy => [(lon - west) * SQUASH * METRES_PER_DEGREE, (north - lat) * METRES_PER_DEGREE]
}

function points(flat: number[], project: (lon: number, lat: number) => Xy) {
  const result: Xy[] = []
  for (let i = 0; i < flat.length; i += 2) result.push(project(flat[i], flat[i + 1]))
  return result
}

/** Douglas–Peucker: drops the points that lie within `tolerance` of the line through their neighbours. */
function simplify(line: Xy[], tolerance: number): Xy[] {
  if (line.length < 3) return line
  const keep = new Uint8Array(line.length)
  keep[0] = keep[line.length - 1] = 1
  const stack: [number, number][] = [[0, line.length - 1]]
  while (stack.length) {
    const [first, last] = stack.pop()!
    const [ax, ay] = line[first]
    const [bx, by] = line[last]
    const length = Math.hypot(bx - ax, by - ay)
    let worst = 0
    let index = -1
    for (let i = first + 1; i < last; i++) {
      // A closed ring starts and ends at one point, so there is no line to measure from.
      const distance = length
        ? Math.abs((bx - ax) * (ay - line[i][1]) - (ax - line[i][0]) * (by - ay)) / length
        : Math.hypot(line[i][0] - ax, line[i][1] - ay)
      if (distance > worst) [worst, index] = [distance, i]
    }
    if (worst > tolerance && index > 0) {
      keep[index] = 1
      stack.push([first, index], [index, last])
    }
  }
  return line.filter((_, i) => keep[i])
}

function area(ring: Xy[]) {
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i]
    const [bx, by] = ring[(i + 1) % ring.length]
    sum += ax * by - bx * ay
  }
  return Math.abs(sum) / 2
}

/** Path data in whole units, each point written as its step from the one before. */
function pathData(lines: Xy[][], close = false) {
  let d = ''
  for (const line of lines) {
    let [x, y] = [Math.round(line[0][0]), Math.round(line[0][1])]
    let part = `M${x} ${y}l`
    let steps = 0
    for (const point of line.slice(1)) {
      const dx = Math.round(point[0]) - x
      const dy = Math.round(point[1]) - y
      if (!dx && !dy) continue
      part += `${steps && dx >= 0 ? ' ' : ''}${dx}${dy >= 0 ? ' ' : ''}${dy}`
      x += dx
      y += dy
      steps++
    }
    if (steps) d += part + (close ? 'z' : '')
  }
  return d
}

/** A route as absolute points, which is what `pathLength` and the markers are measured on. */
const routeData = (line: Xy[]) => 'M' + line.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join('L')

const layer = (style: string, d: string) => (d ? `<path style="${style}" d="${d}"/>` : '')

/** Road widths in metres by class, wider than life so they read at a tile's size. */
const ROAD_WIDTH = [26, 18, 12, 8, 5]

function baseMap(geo: Geo, origin: number[], detail: { tolerance: number; smallestBuilding: number; smallestPark: number }) {
  const project = projection(origin)
  const [left, top] = project(geo.bbox[0], geo.bbox[3]).map(Math.round)
  const [right, bottom] = project(geo.bbox[2], geo.bbox[1]).map(Math.round)
  const line = (flat: number[]) => simplify(points(flat, project), detail.tolerance)

  const water = geo.water.map(line)
  const parks = geo.parks.map(line).filter((ring) => area(ring) > detail.smallestPark)
  const buildings = (geo.buildings ?? []).map((b) => line(b.p)).filter((ring) => area(ring) > detail.smallestBuilding)
  const rail = geo.rail.filter((r) => r.t !== 'subway')
  const roads = (c: number, bridge: boolean) => geo.roads.filter((r) => r.c === c && Boolean(r.b) === bridge).map((r) => line(r.p))
  // Lesser roads first, so a main road is drawn over the streets that join it; bridges
  // last, over the water.
  const roadLayers = [false, true].flatMap((bridge) =>
    [4, 3, 2, 1, 0].map((c) =>
      layer(`stroke:var(--m-road${c < 2 ? '-main' : ''});stroke-width:${ROAD_WIDTH[c]}`, pathData(roads(c, bridge))),
    ),
  )

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${right - left} ${bottom - top}">`,
    '<g id="map" fill="none" stroke-linecap="round" stroke-linejoin="round">',
    layer('fill:var(--m-water)', pathData(water, true)),
    layer('fill:var(--m-park)', pathData(parks, true)),
    layer('fill:var(--m-building)', pathData(buildings, true)),
    layer('stroke:var(--m-rail);stroke-width:4', pathData(rail.filter((r) => r.t === 'rail').map((r) => line(r.p)))),
    layer('stroke:var(--m-rail);stroke-width:2.5', pathData(rail.filter((r) => r.t === 'tram').map((r) => line(r.p)))),
    ...roadLayers,
    '</g></svg>',
  ].join('')
  return { svg, project }
}

/** The parts of the roads with this name that lie inside a box, as path data. */
function namedRoad(geo: Geo, origin: number[], name: string, [left, top, right, bottom]: number[]) {
  const project = projection(origin)
  const inside = ([x, y]: Xy) => x >= left && x <= right && y >= top && y <= bottom
  return geo.roads
    .filter((road) => road.n === name)
    .map((road) => points(road.p, project).filter(inside))
    .filter((line) => line.length > 1)
    .map(routeData)
    .join('')
}

// ---------------------------------------------------------------------------------------
// The career map: the Váci út corridor, the route through the three offices.

const stops = [
  { id: 'ge-healthcare', point: [19.0732, 47.5445] },
  { id: 'blackrock', point: [19.0655, 47.529] },
  { id: 'tesco', point: [19.0765, 47.5556] },
]

const career = baseMap(read<Geo>('geo/budapest-career.json'), ORIGIN.career, { tolerance: 2.5, smallestBuilding: 420, smallestPark: 400 })
const careerLegs = read<Routes>('geo/career-route.json').features.map((feature) =>
  simplify(
    feature.geometry.coordinates.map(([lon, lat]) => career.project(lon, lat)),
    1.5,
  ),
)
const length = (line: Xy[]) => line.slice(1).reduce((sum, point, i) => sum + Math.hypot(point[0] - line[i][0], point[1] - line[i][1]), 0)
const legLengths = careerLegs.map(length)
const routeLength = legLengths.reduce((sum, value) => sum + value, 0)
let travelled = 0
/** How far along the route each stop is, from 0 to 1. */
const progress = [0, ...legLengths.map((value) => Number(((travelled += value) / routeLength).toFixed(4)))]

// ---------------------------------------------------------------------------------------
// The demo map: the trip from Csepel to Pesterzsébet, across an arm of the Danube.

const demoGeo = read<Geo>('geo/budapest-demo.json')
const demo = baseMap(demoGeo, ORIGIN.demo, { tolerance: 2, smallestBuilding: 0, smallestPark: 400 })
const demoRoutes = Object.fromEntries(
  read<Routes>('geo/demo-routes.json').features.map((feature) => [
    String(feature.properties.vehicle),
    routeData(
      simplify(
        feature.geometry.coordinates.map(([lon, lat]) => demo.project(lon, lat)),
        1.5,
      ),
    ),
  ]),
)
const EDITOR_BOX = [3676, 4710, 5076, 5710]
const xy = ([lon, lat]: number[], project: (lon: number, lat: number) => Xy) => project(lon, lat).map(Math.round)

// ---------------------------------------------------------------------------------------
// The contour lines' still frame: the same layered noise the shader draws, traced into
// lines, for a visitor without JavaScript or WebGL.

function contours() {
  const WIDTH = 1800
  const HEIGHT = 1400
  const STEP = 12
  const hash = (x: number, y: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
    return s - Math.floor(s)
  }
  const noise = (x: number, y: number) => {
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    let fx = x - ix
    let fy = y - iy
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    const top = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * fx
    const bottom = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * fx
    return top + (bottom - top) * fy
  }
  const fbm = (x: number, y: number) => {
    let value = 0
    let weight = 0.5
    for (let i = 0; i < 4; i++) {
      value += weight * noise(x, y)
      x = x * 2.03 + 17
      y = y * 2.03 + 9
      weight *= 0.5
    }
    return value
  }

  const columns = WIDTH / STEP + 1
  const rows = HEIGHT / STEP + 1
  const field = new Float64Array(columns * rows)
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) field[j * columns + i] = fbm(((i * STEP) / HEIGHT) * 1.5 + 0.48, ((j * STEP) / HEIGHT) * 1.5 + 0.28) * 16

  const at = (i: number, j: number) => field[j * columns + i]
  let low = Infinity
  let high = -Infinity
  for (const value of field) {
    low = Math.min(low, value)
    high = Math.max(high, value)
  }

  const minor: Xy[][] = []
  const major: Xy[][] = []
  for (let level = Math.ceil(low); level <= Math.floor(high); level++) {
    // Each cell edge the level crosses is one point of a line; a cell joins its crossings
    // in pairs. Following those pairs from edge to edge gives the whole line.
    const pointOn = new Map<string, Xy>()
    const next = new Map<string, string[]>()
    const cross = (i0: number, j0: number, i1: number, j1: number) => {
      const key = `${i0},${j0},${i1},${j1}`
      if (!pointOn.has(key)) {
        const a = at(i0, j0)
        const t = (level - a) / (at(i1, j1) - a)
        pointOn.set(key, [(i0 + (i1 - i0) * t) * STEP, (j0 + (j1 - j0) * t) * STEP])
      }
      return key
    }
    const join = (a: string, b: string) => {
      next.set(a, [...(next.get(a) ?? []), b])
      next.set(b, [...(next.get(b) ?? []), a])
    }
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < columns - 1; i++) {
        const corners = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)].map((value) => value >= level)
        const edges = [
          corners[0] !== corners[1] && cross(i, j, i + 1, j),
          corners[1] !== corners[2] && cross(i + 1, j, i + 1, j + 1),
          corners[3] !== corners[2] && cross(i, j + 1, i + 1, j + 1),
          corners[0] !== corners[3] && cross(i, j, i, j + 1),
        ].filter((edge) => edge !== false)
        if (edges.length === 2) join(edges[0], edges[1])
        // A saddle: pair the crossings around each high corner.
        else if (edges.length === 4) {
          if (corners[0]) (join(edges[0], edges[3]), join(edges[1], edges[2]))
          else (join(edges[0], edges[1]), join(edges[2], edges[3]))
        }
      }
    }
    const seen = new Set<string>()
    const walk = (start: string) => {
      const line: Xy[] = []
      let current: string | undefined = start
      while (current && !seen.has(current)) {
        seen.add(current)
        line.push(pointOn.get(current)!)
        current = next.get(current)?.find((key) => !seen.has(key))
      }
      return line
    }
    // Lines that end at the edge of the picture first, from their ends; what is left is loops.
    const starts = [...next.keys()].sort((a, b) => next.get(a)!.length - next.get(b)!.length)
    for (const start of starts) {
      if (seen.has(start)) continue
      const line = walk(start)
      if (next.get(start)!.length === 2 && line.length > 2) line.push(line[0])
      if (line.length > 3) (level % 5 === 0 ? major : minor).push(simplify(line, 0.7))
    }
  }
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}">`,
    '<g id="lines" fill="none" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--c-line)">',
    `<path style="stroke-width:2;opacity:.6" d="${pathData(minor)}"/>`,
    `<path style="stroke-width:3.4" d="${pathData(major)}"/>`,
    '</g></svg>',
  ].join('')
  return { svg, size: [WIDTH, HEIGHT] }
}

// ---------------------------------------------------------------------------------------

const still = contours()
mkdirSync(new URL('public/maps/', out), { recursive: true })
mkdirSync(new URL('src/generated/', out), { recursive: true })
writeFileSync(new URL('public/maps/career.svg', out), career.svg)
writeFileSync(new URL('public/maps/demo.svg', out), demo.svg)
writeFileSync(new URL('public/maps/contours.svg', out), still.svg)
writeFileSync(
  new URL('src/generated/maps.json', out),
  JSON.stringify(
    {
      career: {
        stops: stops.map((stop) => ({ id: stop.id, at: xy(stop.point, career.project) })),
        route: routeData(careerLegs.flatMap((leg, i) => (i ? leg.slice(1) : leg))),
        progress,
      },
      demo: {
        // The trip's ends and the bridge, as in `content/case-study.ts`.
        a: xy([19.07, 47.4322], demo.project),
        b: xy([19.1008, 47.4318], demo.project),
        bridge: [xy([19.08734, 47.43602], demo.project), xy([19.08999, 47.43624], demo.project)],
        routes: demoRoutes,
      },
      // The illustration of the editor is drawn on a corner of the demo map: these are the
      // two streets it marks.
      editor: {
        box: EDITOR_BOX,
        selected: namedRoad(demoGeo, ORIGIN.demo, 'Baross utca', EDITOR_BOX),
        zone: namedRoad(demoGeo, ORIGIN.demo, 'Vágóhíd utca', EDITOR_BOX),
      },
      contours: { size: still.size },
    },
    null,
    1,
  ),
)
for (const name of ['career', 'demo', 'contours'])
  console.log(name, (readFileSync(new URL(`public/maps/${name}.svg`, out)).length / 1024).toFixed(0), 'kB')
