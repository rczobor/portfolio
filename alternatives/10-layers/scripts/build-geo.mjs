// Turns the saved OpenStreetMap extracts into the few light SVG paths the drawings need,
// and writes them to src/generated/geo.ts. Run by `pnpm build`.
//
// Each sheet is a tight crop. Roads are clipped to it, simplified, snapped to whole units
// and joined into one path per weight of line, so a sheet is a handful of elements.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const shared = join(here, '..', '..', '_shared', 'geo')
const out = join(here, '..', 'src', 'generated', 'geo.ts')

if (!existsSync(join(shared, 'budapest-demo.json'))) {
  // The folder can be built on its own: the generated file is kept beside the source.
  console.log('build-geo: no source data beside this project, keeping src/generated/geo.ts')
  process.exit(0)
}

const load = (name) => JSON.parse(readFileSync(join(shared, name), 'utf8'))
const pairs = (flat) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i], flat[2 * i + 1]])

/** A sheet: a box of ground, `width` units across, north up. */
function sheet([west, south, east, north], width) {
  const narrowing = Math.cos((((south + north) / 2) * Math.PI) / 180)
  const scale = width / ((east - west) * narrowing)
  const height = Math.round((north - south) * scale)
  return {
    width,
    height,
    place: ([lon, lat]) => [(lon - west) * narrowing * scale, (north - lat) * scale],
  }
}

/** The parts of a line inside the box, cut at its edges (Liang–Barsky, one stretch at a time). */
function clipLine(points, w, h) {
  const runs = []
  let run = []
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1]
    const [x1, y1] = points[i]
    const dx = x1 - x0
    const dy = y1 - y0
    let t0 = 0
    let t1 = 1
    let inside = true
    for (const [p, q] of [[-dx, x0], [dx, w - x0], [-dy, y0], [dy, h - y0]]) {
      if (p === 0) {
        if (q < 0) inside = false
      } else {
        const t = q / p
        if (p < 0) t0 = Math.max(t0, t)
        else t1 = Math.min(t1, t)
      }
    }
    if (!inside || t0 > t1) {
      if (run.length > 1) runs.push(run)
      run = []
      continue
    }
    const a = [x0 + t0 * dx, y0 + t0 * dy]
    const b = [x0 + t1 * dx, y0 + t1 * dy]
    if (!run.length) run.push(a)
    run.push(b)
    if (t1 < 1) {
      runs.push(run)
      run = []
    }
  }
  if (run.length > 1) runs.push(run)
  return runs
}

/** Sutherland–Hodgman: the part of a ring inside the box. */
function clipRing(ring, w, h) {
  const edges = [
    [(p) => p[0] >= 0, (a, b) => [0, a[1] + ((b[1] - a[1]) * (0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= w, (a, b) => [w, a[1] + ((b[1] - a[1]) * (w - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= 0, (a, b) => [a[0] + ((b[0] - a[0]) * (0 - a[1])) / (b[1] - a[1]), 0]],
    [(p) => p[1] <= h, (a, b) => [a[0] + ((b[0] - a[0]) * (h - a[1])) / (b[1] - a[1]), h]],
  ]
  let points = ring
  for (const [inside, cut] of edges) {
    const next = []
    for (let i = 0; i < points.length; i++) {
      const a = points[i]
      const b = points[(i + 1) % points.length]
      if (inside(a)) {
        next.push(a)
        if (!inside(b)) next.push(cut(a, b))
      } else if (inside(b)) next.push(cut(a, b))
    }
    points = next
    if (!points.length) break
  }
  return points
}

/** Douglas–Peucker: drops the points a straight line stands in for, within `tolerance` units. */
function simplify(points, tolerance) {
  if (points.length < 3) return points
  const keep = new Uint8Array(points.length)
  keep[0] = keep[points.length - 1] = 1
  const stack = [[0, points.length - 1]]
  while (stack.length) {
    const [first, last] = stack.pop()
    const [ax, ay] = points[first]
    const [bx, by] = points[last]
    const length = Math.hypot(bx - ax, by - ay) || 1
    let worst = 0
    let index = -1
    for (let i = first + 1; i < last; i++) {
      const d = Math.abs((bx - ax) * (ay - points[i][1]) - (ax - points[i][0]) * (by - ay)) / length
      if (d > worst) {
        worst = d
        index = i
      }
    }
    if (worst > tolerance) {
      keep[index] = 1
      stack.push([first, index], [index, last])
    }
  }
  return points.filter((_, i) => keep[i])
}

/** Path data in whole units, each point written as its step from the one before. */
function path(lines, close = false) {
  let d = ''
  for (const line of lines) {
    const points = line.map(([x, y]) => [Math.round(x), Math.round(y)])
    let [px, py] = points[0]
    let part = `M${px} ${py}`
    let steps = 0
    for (const [x, y] of points.slice(1)) {
      if (x === px && y === py) continue
      const dx = x - px
      const dy = y - py
      part += `${steps === 0 ? 'l' : dx < 0 ? '' : ' '}${dx}${dy < 0 ? '' : ' '}${dy}`
      px = x
      py = y
      steps++
    }
    if (steps) d += part + (close ? 'z' : '')
  }
  return d
}

const lengthOf = (line) => line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0)

/** Roads of the given classes as one path. */
function roads(data, s, classes, tolerance, shortest = 0) {
  const lines = data.roads
    .filter((road) => classes.includes(road.c))
    .flatMap((road) => clipLine(pairs(road.p).map(s.place), s.width, s.height))
    .map((line) => simplify(line, tolerance))
    .filter((line) => lengthOf(line) >= shortest)
  return path(lines)
}

function areas(rings, s, tolerance, smallest) {
  // A ring that repeats its first point at the end has no length from first to last, which
  // is what the simplifier measures against; the path closes itself anyway.
  const open = (ring) => (ring.length > 1 && ring[0].every((value, i) => value === ring.at(-1)[i]) ? ring.slice(0, -1) : ring)
  const kept = rings
    .map((ring) => simplify(open(clipRing(pairs(ring).map(s.place), s.width, s.height)), tolerance))
    .filter((ring) => ring.length > 2)
    .filter((ring) => {
      const xs = ring.map((p) => p[0])
      const ys = ring.map((p) => p[1])
      return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) >= smallest
    })
  return path(kept, true)
}

const round = (point) => point.map((value) => Math.round(value * 10) / 10)

// ---- The routing demo: Csepel to Pesterzsébet, across an arm of the Danube ----

const demoData = load('budapest-demo.json')
// Wide enough for the trip, tall enough for the HGV's whole way round to the north.
const DEMO_BOX = [19.06, 47.4262, 19.1114, 47.4697]
const demoSheet = sheet(DEMO_BOX, 1000)
const routes = load('demo-routes.json')
const demoRoutes = Object.fromEntries(
  routes.features.map((feature) => {
    const runs = clipLine(feature.geometry.coordinates.map(demoSheet.place), demoSheet.width, demoSheet.height)
    return [feature.properties.vehicle, path(runs.map((run) => simplify(run, 1)))]
  }),
)
const demoLines = (road) => clipLine(pairs(road.p).map(demoSheet.place), demoSheet.width, demoSheet.height)

/** The stretches of a named road whose every point passes `keep`. */
const named = (name, keep = () => true) =>
  path(
    demoData.roads
      .filter((road) => road.n === name)
      .flatMap(demoLines)
      .filter((line) => line.every(keep))
      .map((line) => simplify(line, 1)),
  )

/** The road that passes closest to a point on the sheet. */
function nearest([x, y]) {
  let best = { gap: Infinity, line: [] }
  for (const road of demoData.roads) {
    for (const line of demoLines(road)) {
      for (let i = 1; i < line.length; i++) {
        const [ax, ay] = line[i - 1]
        const [bx, by] = line[i]
        const length = (bx - ax) ** 2 + (by - ay) ** 2
        const t = length ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length)) : 0
        const gap = Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay))
        if (gap < best.gap) best = { gap, line }
      }
    }
  }
  return path([simplify(best.line, 1)])
}

const demo = {
  box: DEMO_BOX,
  width: demoSheet.width,
  height: demoSheet.height,
  water: areas(demoData.water, demoSheet, 1.2, 60),
  major: roads(demoData, demoSheet, [0, 1], 1),
  middle: roads(demoData, demoSheet, [2], 1.4),
  minor: roads(demoData, demoSheet, [3], 1.8, 14),
  routes: demoRoutes,
  // Real roads that the drawn rules sit on. The rules themselves are an illustration.
  rules: {
    limit: named('Gubacsi híd'),
    closed: named('Kossuth Lajos utca', ([x, y]) => y > 1130 && x < 332),
    speed: nearest([721, 778]),
    selected: named('Határ út', ([x]) => x >= 724 && x <= 867),
  },
}

// ---- The career: the Váci út corridor ----

const careerData = load('budapest-career.json')
const CAREER_BOX = [19.0585, 47.5262, 19.0845, 47.559]
const careerSheet = sheet(CAREER_BOX, 560)
const careerRoute = load('career-route.json')

const career = {
  box: CAREER_BOX,
  width: careerSheet.width,
  height: careerSheet.height,
  water: areas(careerData.water, careerSheet, 1, 40),
  parks: areas(careerData.parks, careerSheet, 1.5, 500),
  major: roads(careerData, careerSheet, [0, 1], 0.8),
  middle: roads(careerData, careerSheet, [2], 1.2),
  minor: roads(careerData, careerSheet, [3], 1.6, 12),
  rail: path(
    careerData.rail
      .filter((line) => line.t === 'rail')
      .flatMap((line) => clipLine(pairs(line.p).map(careerSheet.place), careerSheet.width, careerSheet.height))
      .map((line) => simplify(line, 1.2))
      .filter((line) => lengthOf(line) >= 20),
  ),
  legs: careerRoute.features.map((feature) => path([simplify(feature.geometry.coordinates.map(careerSheet.place), 0.6)])),
}

const banner = `// Written by scripts/build-geo.mjs from OpenStreetMap data (© OpenStreetMap contributors, ODbL).
// Do not edit: run \`pnpm geo\`.
`
const body = `${banner}
/** The routing demo's sheet, north up, about 3.9 km across. \`box\` is west, south, east, north. */
export const demoGeo = ${JSON.stringify(demo, null, 2)}

/** The career's sheet: the Váci út corridor, north up, about 2 km across. */
export const careerGeo = ${JSON.stringify(career, null, 2)}
`
writeFileSync(out, body)

const size = (o) => Object.entries(o).map(([k, v]) => `${k} ${typeof v === 'string' ? v.length : JSON.stringify(v).length}`).join(', ')
console.log(`build-geo: demo ${size(demo)}`)
console.log(`build-geo: career ${size(career)}`)

// For choosing where the drawn rules go: `node scripts/build-geo.mjs --roads` lists named roads.
if (process.argv.includes('--roads')) {
  const seen = new Map()
  for (const road of demoData.roads) {
    if (!road.n) continue
    const line = clipLine(pairs(road.p).map(demoSheet.place), demoSheet.width, demoSheet.height)[0]
    if (!line) continue
    const entry = seen.get(road.n) ?? { c: road.c, parts: [] }
    entry.parts.push(`${round(line[0])}→${round(line.at(-1))}`)
    seen.set(road.n, entry)
  }
  for (const [name, { c, parts }] of seen) console.log(c, name, parts.slice(0, 6).join(' '))
}
