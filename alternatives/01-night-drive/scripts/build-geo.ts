// Turns the saved OpenStreetMap data in `data/` into what the site draws:
//
//   public/city.bin          the avenue's buildings, roads, water and lamps for the 3D film
//   public/plan-*.svg        a flat plan of the same streets, shown until the film is ready
//   public/demo-*.svg        the streets under the routing demo
//   src/generated/maps.ts    the routes and markers drawn over those plans
//
// Run with `node scripts/build-geo.ts` (it runs before every build).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { caseStudy } from '../src/content/case-study.ts'
import { stops } from '../src/content/home.ts'
import { AREA, LINE, SCALE, type CityHeader, type Span } from '../src/city/format.ts'

type Pt = [x: number, z: number]
type Road = { c: number; p: number[]; n?: string; b?: 1; w?: string }
type Geo = {
  bbox: [west: number, south: number, east: number, north: number]
  roads: Road[]
  rail: { t: 'tram' | 'subway' | 'rail'; p: number[] }[]
  water: number[][]
  parks: number[][]
  buildings?: { h: number; p: number[] }[]
}
type Routes = { features: { properties: Record<string, string | number>; geometry: { coordinates: [number, number][] } }[] }

const here = new URL('..', import.meta.url)
const load = <T>(name: string): T => JSON.parse(readFileSync(new URL(`data/${name}`, here), 'utf8'))
const save = (name: string, content: string | Uint8Array) => {
  const url = new URL(name, here)
  mkdirSync(new URL('.', url), { recursive: true })
  writeFileSync(url, content)
  console.log(`${name.padEnd(28)} ${(content.length / 1024).toFixed(1)} kB`)
}

// ---------------------------------------------------------------- geometry helpers

const METRES_PER_DEGREE = 111_194.93

/** A flat projection around `(lon0, lat0)`: metres east and metres south. */
const projection = (lon0: number, lat0: number) => {
  const k = Math.cos((lat0 * Math.PI) / 180) * METRES_PER_DEGREE
  return (lon: number, lat: number): Pt => [(lon - lon0) * k, -(lat - lat0) * METRES_PER_DEGREE]
}

const pairs = (flat: number[], project: (lon: number, lat: number) => Pt) => {
  const points: Pt[] = []
  for (let i = 0; i < flat.length; i += 2) points.push(project(flat[i], flat[i + 1]))
  return points
}

function segmentDistance(p: Pt, a: Pt, b: Pt) {
  const dx = b[0] - a[0]
  const dz = b[1] - a[1]
  const length = dx * dx + dz * dz
  const t = length ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / length)) : 0
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz)
}

const pathDistance = (p: Pt, path: Pt[]) => {
  let nearest = Infinity
  for (let i = 1; i < path.length; i++) nearest = Math.min(nearest, segmentDistance(p, path[i - 1], path[i]))
  return nearest
}

const pathLength = (path: Pt[]) => path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0)

/** Douglas–Peucker: drops the points that move the line by less than `tolerance` metres. */
function simplify(points: Pt[], tolerance: number) {
  if (points.length < 3) return points
  const keep = new Uint8Array(points.length)
  keep[0] = keep[points.length - 1] = 1
  const stack: [number, number][] = [[0, points.length - 1]]
  for (let span = stack.pop(); span; span = stack.pop()) {
    const [a, b] = span
    let worst = 0
    let at = -1
    for (let i = a + 1; i < b; i++) {
      const d = segmentDistance(points[i], points[a], points[b])
      if (d > worst) [worst, at] = [d, i]
    }
    if (worst > tolerance) {
      keep[at] = 1
      stack.push([a, at], [at, b])
    }
  }
  return points.filter((_, i) => keep[i])
}

/** Moves a line `by` metres to the right of its direction of travel. */
function offsetRight(points: Pt[], by: number) {
  const right = (a: Pt, b: Pt): Pt => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [-(b[1] - a[1]) / length, (b[0] - a[0]) / length]
  }
  return points.map((p, i): Pt => {
    const before = right(points[Math.max(i - 1, 0)], points[Math.max(i, 1)])
    const after = right(points[Math.min(i, points.length - 2)], points[Math.min(i + 1, points.length - 1)])
    const mx = before[0] + after[0]
    const mz = before[1] + after[1]
    const length = Math.hypot(mx, mz) || 1
    // A mitre joint, held back at sharp corners so it cannot spike.
    const reach = by / Math.max((mx / length) * before[0] + (mz / length) * before[1], 0.6)
    return [p[0] + (mx / length) * reach, p[1] + (mz / length) * reach]
  })
}

const signedArea = (ring: Pt[]) => ring.reduce((sum, p, i) => sum + p[0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * p[1], 0) / 2

const centroid = (ring: Pt[]): Pt => [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length]

function contains(ring: Pt[], [x, z]: Pt) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i]
    const [xj, zj] = ring[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}

/** A closed ring without its repeated last point. */
const open = (ring: Pt[]) => {
  const [first, last] = [ring[0], ring[ring.length - 1]]
  return first[0] === last[0] && first[1] === last[1] ? ring.slice(0, -1) : ring
}

/** A repeatable number from 0 to 1 for a place, so every build picks the same heights. */
const hash = (x: number, z: number) => {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453
  return n - Math.floor(n)
}

// ---------------------------------------------------------------- the avenue, for the film

function buildCity() {
  const geo = load<Geo>('budapest-career.json')
  const legs = load<Routes>('career-route.json').features.map((f) => f.geometry.coordinates)
  const project = projection(19.071, 47.5423)
  const stopPoints = stops.map((stop) => project(stop.coordinates.longitude, stop.coordinates.latitude))

  // The model fades out away from the straight line between the southern and northern stop.
  const axis: [Pt, Pt] = [stopPoints[1], stopPoints[2]]
  const fromAxis = (p: Pt) => segmentDistance(p, axis[0], axis[1])
  const VISIBLE = 2000

  // Each leg keeps to the right, as traffic does, so the way back does not hide the way out.
  const lanes = legs.map((leg) => {
    const points = leg.map(([lon, lat]) => project(lon, lat)).filter((p, i, all) => i === 0 || p[0] !== all[i - 1][0] || p[1] !== all[i - 1][1])
    return simplify(offsetRight(points, 4.5), 2)
  })
  const route = lanes.flat()
  const stopsAt = [0, pathLength(lanes[0]), pathLength(route)]

  const values: number[] = []
  const q = (metres: number) => Math.max(-32768, Math.min(32767, Math.round(metres / SCALE)))
  // Each point after the first is stored as its step from the one before: small numbers compress well.
  const record = (points: Pt[], ...head: number[]) => {
    const flat = points.flatMap(([x, z]) => [q(x), q(z)])
    values.push(points.length, ...head, ...flat.map((value, i) => (i < 2 ? value : value - flat[i - 2])))
  }
  const section = (write: () => void): Span => {
    const start = values.length
    write()
    return [start, values.length - start]
  }

  // Buildings. A third have a recorded height; the rest get a plausible one for the district:
  // sheds and kiosks stay low, ordinary blocks are four to eight storeys.
  const rings = (geo.buildings ?? [])
    .map((building) => {
      let ring = open(pairs(building.p, project))
      if (signedArea(ring) < 0) ring = ring.reverse()
      const middle = centroid(ring)
      const area = Math.abs(signedArea(ring))
      const guess = area < 90 ? 4 + hash(...middle) * 3 : area < 500 ? 10 + hash(...middle) * 9 : 14 + hash(...middle) * 12
      return { ring, middle, height: building.h || guess, far: pathDistance(middle, route) }
    })
    .filter(({ ring }) => ring.length >= 3)
    .sort((a, b) => a.far - b.far)

  const marked = stopPoints.map((point) => {
    const inside = rings.find(({ ring }) => contains(ring, point))
    return inside ?? rings.reduce((best, b) => (Math.hypot(b.middle[0] - point[0], b.middle[1] - point[1]) < Math.hypot(best.middle[0] - point[0], best.middle[1] - point[1]) ? b : best))
  })

  /** How far from the route a phone still draws buildings, in metres. */
  const NEAR = 480
  let nearEnd = 0
  const buildings = section(() => {
    for (const building of rings) {
      record(building.ring, q(building.height), marked.indexOf(building) + 1)
      if (building.far < NEAR) nearEnd = values.length
    }
  })

  const lines = section(() => {
    const visible = (points: Pt[]) => points.some((p) => fromAxis(p) < VISIBLE)
    for (const kind of [4, 3, 2, 1, 0]) {
      for (const road of geo.roads.filter((r) => r.c === kind)) {
        const points = simplify(pairs(road.p, project), 0.6)
        if (visible(points)) record(points, road.n === 'Váci út' ? LINE.avenue : kind)
      }
    }
    // The metro runs under the avenue and is not part of the model.
    for (const track of geo.rail.filter((r) => r.t !== 'subway')) {
      const points = simplify(pairs(track.p, project), 0.6)
      if (visible(points)) record(points, LINE[track.t === 'tram' ? 'tram' : 'rail'])
    }
  })

  const areas = section(() => {
    for (const [kind, list] of [[AREA.water, geo.water], [AREA.park, geo.parks]] as const) {
      for (const flat of list) {
        const ring = simplify(open(pairs(flat, project)), 1.5)
        if (ring.length >= 3 && ring.some((p) => fromAxis(p) < VISIBLE)) record(ring, kind)
      }
    }
  })

  // Street lamps: every 36 m along the kerb of the avenue, sparser on the other main roads.
  const lamps = section(() => {
    for (const road of geo.roads.filter((r) => r.c === 0)) {
      const onAvenue = road.n === 'Váci út'
      const kerb = offsetRight(pairs(road.p, project), onAvenue ? 6.5 : 5)
      const gap = onAvenue ? 36 : 64
      let next = gap * hash(...kerb[0])
      for (let i = 1; i < kerb.length; i++) {
        const [a, b] = [kerb[i - 1], kerb[i]]
        const length = Math.hypot(b[0] - a[0], b[1] - a[1])
        for (; next < length; next += gap) {
          const p: Pt = [a[0] + ((b[0] - a[0]) * next) / length, a[1] + ((b[1] - a[1]) * next) / length]
          if (fromAxis(p) < 1500) values.push(q(p[0]), q(p[1]), onAvenue ? 0 : 1)
        }
        next -= length
      }
    }
  })

  const round = (n: number) => Math.round(n * 10) / 10
  const header: CityHeader = {
    buildings,
    nearBuildings: [buildings[0], nearEnd - buildings[0]],
    lines,
    areas,
    lamps,
    route: lanes.map((lane) => lane.flat().map(round)),
    stopsAt: stopsAt.map(round),
    stops: stops.map((stop, i) => ({ id: stop.id, x: round(marked[i].middle[0]), z: round(marked[i].middle[1]), height: round(marked[i].height) })),
    axis: [round(axis[0][0]), round(axis[0][1]), round(axis[1][0]), round(axis[1][1])],
  }
  let json = JSON.stringify(header)
  if (new TextEncoder().encode(json).length % 2) json += ' '
  const head = new TextEncoder().encode(json)
  const file = new Uint8Array(4 + head.length + values.length * 2)
  new DataView(file.buffer).setUint32(0, head.length, true)
  file.set(head, 4)
  file.set(new Uint8Array(Int16Array.from(values).buffer), 4 + head.length)
  save('public/city.bin', file)
  console.log(`  ${rings.length} buildings (${rings.filter((b) => b.far < NEAR).length} near the route), ${lamps[1] / 3} lamps`)

  // The same streets as a flat plan, five metres to the unit, for before the film is ready.
  const west = Math.min(...geo.roads.flatMap((r) => pairs(r.p, project).map((p) => p[0])))
  const north = project(geo.bbox[0], geo.bbox[3])[1]
  const south = project(geo.bbox[0], geo.bbox[1])[1]
  const east = project(geo.bbox[2], geo.bbox[3])[0]
  const left = Math.max(west, project(geo.bbox[0], geo.bbox[3])[0])
  const plan = flatMap({ left, top: north, right: east, bottom: south, metresPerUnit: 5 })
  save(
    'public/plan-roads.svg',
    plan.svg(
      [0, 1, 2, 3]
        .map((kind) => {
          const d = geo.roads.filter((r) => r.c === kind).map((r) => plan.path(simplify(pairs(r.p, project), 2))).join('')
          return `<path d="${d}" stroke-width="${[2.4, 1.7, 1.2, 0.7][kind]}" stroke-opacity="${[1, 0.8, 0.55, 0.3][kind]}"/>`
        })
        .reverse()
        .join(''),
      'fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round"',
    ),
  )
  save('public/plan-water.svg', plan.svg(`<path d="${geo.water.map((ring) => plan.path(simplify(pairs(ring, project), 3), true)).join('')}"/>`, 'fill="#000"'))

  return {
    width: plan.width,
    height: plan.height,
    route: plan.path(simplify(route, 1)),
    stops: stops.map((stop, i) => ({ id: stop.id, x: plan.x(marked[i].middle[0]), y: plan.y(marked[i].middle[1]) })),
  }
}

// ---------------------------------------------------------------- flat plans as SVG

function flatMap({ left, top, right, bottom, metresPerUnit }: { left: number; top: number; right: number; bottom: number; metresPerUnit: number }) {
  const n = (value: number) => Math.round(value * 10) / 10
  const x = (metres: number) => n((metres - left) / metresPerUnit)
  const y = (metres: number) => n((metres - top) / metresPerUnit)
  const width = x(right)
  const height = y(bottom)
  return {
    width,
    height,
    x,
    y,
    path: (points: Pt[], closed = false) => points.map((p, i) => `${i ? 'L' : 'M'}${x(p[0])} ${y(p[1])}`).join('') + (closed ? 'Z' : ''),
    svg: (content: string, attributes: string) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" ${attributes}>${content}</svg>`,
  }
}

// ---------------------------------------------------------------- the routing demo

function buildDemo() {
  const geo = load<Geo>('budapest-demo.json')
  const routes = load<Routes>('demo-routes.json')
  const { trip, bridge } = caseStudy.demo
  // The frame holds both routes: the van's straight across, and the HGV's long way round to the north.
  const view = { west: 19.0595, east: 19.1125, south: 47.4250, north: 47.4700 }
  const project = projection(view.west, view.north)
  const [right, bottom] = project(view.east, view.south)
  const map = flatMap({ left: 0, top: 0, right, bottom, metresPerUnit: 4 })
  const inView = (points: Pt[]) => points.some(([x, z]) => x > -100 && x < right + 100 && z > -100 && z < bottom + 100)

  save(
    'public/demo-roads.svg',
    map.svg(
      [0, 1, 2, 3]
        .map((kind) => {
          const d = geo.roads
            .filter((r) => r.c === kind)
            .map((r) => simplify(pairs(r.p, project), 2.5))
            .filter(inView)
            .map((points) => map.path(points))
            .join('')
          return `<path d="${d}" stroke-width="${[3.4, 2.6, 2, 1.1][kind]}" stroke-opacity="${[1, 0.8, 0.6, 0.34][kind]}"/>`
        })
        .reverse()
        .join(''),
      'fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round"',
    ),
  )
  save(
    'public/demo-water.svg',
    map.svg(`<path d="${geo.water.map((ring) => simplify(pairs(ring, project), 3)).filter(inView).map((ring) => map.path(ring, true)).join('')}"/>`, 'fill="#000"'),
  )

  const at = ([lon, lat]: number[]) => {
    const [x, z] = project(lon, lat)
    return { x: map.x(x), y: map.y(z) }
  }
  return {
    width: map.width,
    height: map.height,
    routes: Object.fromEntries(
      routes.features.map((f) => [String(f.properties.vehicle), map.path(simplify(f.geometry.coordinates.map(([lon, lat]) => project(lon, lat)), 2))]),
    ),
    bridge: { from: at(bridge.line[0]), to: at(bridge.line[1]) },
    trip: trip.map((end) => ({ label: end.label, ...at(end.point) })),
  }
}

const plan = buildCity()
const demoMap = buildDemo()
save(
  'src/generated/maps.ts',
  `// Written by scripts/build-geo.ts. Do not edit.\n\n/** The avenue as a flat plan. */\nexport const plan = ${JSON.stringify(plan, null, 2)}\n\n/** The streets under the routing demo. */\nexport const demoMap = ${JSON.stringify(demoMap, null, 2)}\n`,
)
