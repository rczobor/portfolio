// Draws the site's maps at build time from the saved OpenStreetMap data, so the browser
// never loads the raw data (1 MB) or does any geometry.
//
// Writes:
//   public/maps/career.svg, demo.svg   the base maps, one <path id> per layer, no colours:
//                                      the page pulls each layer in with <use> and colours it
//                                      with its own theme
//   public/maps/ground.svg             the board's contour lines
//   src/generated/maps.ts              the small things drawn on top (routes, markers, labels)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BLEED, BOARD } from '../src/board/layout.ts'
import { caseStudy } from '../src/content/case-study.ts'
import { distanceToPath } from '../src/content/geo.ts'
import { stops } from '../src/content/home.ts'

const here = dirname(fileURLToPath(import.meta.url))
const shared = join(here, '../../_shared/geo')
const load = (name) => JSON.parse(readFileSync(join(shared, name), 'utf8'))
const r1 = (n) => Math.round(n * 10) / 10

// ---------------------------------------------------------------- geometry helpers

/** Flat `[lon, lat, …]` to `[[x, y], …]` in map pixels. */
function projector([west, south, east, north], width) {
  const cos = Math.cos((47.5 * Math.PI) / 180)
  const k = width / ((east - west) * cos)
  const height = Math.round((north - south) * k)
  const point = (lon, lat) => [(lon - west) * cos * k, (north - lat) * k]
  const flat = (p) => {
    const out = []
    for (let i = 0; i < p.length; i += 2) out.push(point(p[i], p[i + 1]))
    return out
  }
  return { width, height, point, flat }
}

/** Douglas–Peucker: drops points that move the line by less than `tolerance`. */
function simplify(points, tolerance) {
  if (points.length < 3) return points
  const keep = new Uint8Array(points.length)
  keep[0] = keep[points.length - 1] = 1
  const stack = [[0, points.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()
    const [ax, ay] = points[a]
    const [bx, by] = points[b]
    const dx = bx - ax
    const dy = by - ay
    const length = Math.hypot(dx, dy) || 1
    let worst = 0
    let index = -1
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((points[i][0] - ax) * dy - (points[i][1] - ay) * dx) / length
      if (d > worst) [worst, index] = [d, i]
    }
    if (worst > tolerance) {
      keep[index] = 1
      stack.push([a, index], [index, b])
    }
  }
  return points.filter((_, i) => keep[i])
}

/** Cuts a line to a box (Liang–Barsky per segment). Returns the pieces inside. */
function clipLine(points, [x0, y0, x1, y1]) {
  const pieces = []
  let piece = []
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]
    const [bx, by] = points[i]
    let t0 = 0
    let t1 = 1
    const dx = bx - ax
    const dy = by - ay
    let inside = true
    for (const [p, q] of [
      [-dx, ax - x0],
      [dx, x1 - ax],
      [-dy, ay - y0],
      [dy, y1 - ay],
    ]) {
      if (p === 0) {
        if (q < 0) inside = false
      } else {
        const t = q / p
        if (p < 0) t0 = Math.max(t0, t)
        else t1 = Math.min(t1, t)
      }
    }
    if (!inside || t0 > t1) {
      if (piece.length > 1) pieces.push(piece)
      piece = []
      continue
    }
    const start = [ax + t0 * dx, ay + t0 * dy]
    const end = [ax + t1 * dx, ay + t1 * dy]
    if (!piece.length) piece.push(start)
    piece.push(end)
    if (t1 < 1) {
      pieces.push(piece)
      piece = []
    }
  }
  if (piece.length > 1) pieces.push(piece)
  return pieces
}

/** Cuts a polygon to a box (Sutherland–Hodgman). */
function clipPolygon(points, [x0, y0, x1, y1]) {
  let ring = points
  const edges = [
    [(p) => p[0] >= x0, (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= y0, (a, b) => [a[0] + ((b[0] - a[0]) * (y0 - a[1])) / (b[1] - a[1]), y0]],
    [(p) => p[1] <= y1, (a, b) => [a[0] + ((b[0] - a[0]) * (y1 - a[1])) / (b[1] - a[1]), y1]],
  ]
  for (const [inside, cross] of edges) {
    const next = []
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]
      const b = ring[(i + 1) % ring.length]
      if (inside(a)) {
        next.push(a)
        if (!inside(b)) next.push(cross(a, b))
      } else if (inside(b)) next.push(cross(a, b))
    }
    ring = next
    if (ring.length < 3) return []
  }
  return ring
}

const area = (ring) => Math.abs(ring.reduce((sum, [x, y], i) => sum + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0)) / 2

/** Path data with relative moves, which is about half the size of absolute ones. */
function pathData(lines, close = false) {
  let d = ''
  let cx = 0
  let cy = 0
  for (const line of lines) {
    const pts = line.map(([x, y]) => [r1(x), r1(y)])
    let first = true
    for (const [x, y] of pts) {
      const dx = r1(x - cx)
      const dy = r1(y - cy)
      if (!first && dx === 0 && dy === 0) continue
      d += (first ? 'm' : 'l') + dx + (dy < 0 ? '' : ' ') + dy
      cx = x
      cy = y
      first = false
    }
    if (close) {
      d += 'z'
      ;[cx, cy] = pts[0]
    }
  }
  return d
}

const absolute = (line) => line.map(([x, y], i) => (i ? 'L' : 'M') + r1(x) + ' ' + r1(y)).join('')

/** A base map as one SVG file: a path per layer, to be coloured by whoever uses it. */
function baseMap(data, bbox, width, { minBuilding = 14 } = {}) {
  const proj = projector(bbox, width)
  const box = [-4, -4, proj.width + 4, proj.height + 4]
  const lines = (items, tolerance = 0.45) => items.flatMap((item) => clipLine(proj.flat(item.p), box)).map((line) => simplify(line, tolerance))
  const polygons = (rings, tolerance, min = 0) =>
    rings
      .map((ring) => clipPolygon(proj.flat(ring), box))
      .filter((ring) => ring.length > 2 && area(ring) >= min)
      .map((ring) => simplify(ring, tolerance))
  const layers = {
    water: pathData(polygons(data.water, 0.5), true),
    parks: pathData(polygons(data.parks ?? [], 0.6, 30), true),
    buildings: pathData(polygons((data.buildings ?? []).map((b) => b.p), 0.5, minBuilding), true),
    rail: pathData(lines((data.rail ?? []).filter((r) => r.t === 'rail'))),
    tram: pathData(lines((data.rail ?? []).filter((r) => r.t === 'tram'))),
    r3: pathData(lines(data.roads.filter((r) => r.c >= 3))),
    r2: pathData(lines(data.roads.filter((r) => r.c === 2))),
    r1: pathData(lines(data.roads.filter((r) => r.c === 1))),
    r0: pathData(lines(data.roads.filter((r) => r.c === 0))),
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${proj.width} ${proj.height}">` +
    `<!-- Map data © OpenStreetMap contributors, https://www.openstreetmap.org/copyright -->` +
    Object.entries(layers)
      .filter(([, d]) => d)
      .map(([id, d]) => `<path id="${id}" d="${d}"/>`)
      .join('') +
    `</svg>`
  return { proj, svg, layers: Object.keys(layers).filter((id) => layers[id]) }
}

/** Where to write a street's name: the middle of its longest run inside the map, turned to follow it. */
function streetLabel(data, proj, name, size) {
  const box = [36, 36, proj.width - 36, proj.height - 36]
  const runs = data.roads.filter((r) => r.n === name).flatMap((r) => clipLine(proj.flat(r.p), box))
  // Ways are saved in pieces: join the ones that share an end.
  for (let joined = true; joined; ) {
    joined = false
    outer: for (let i = 0; i < runs.length; i++) {
      for (let j = 0; j < runs.length; j++) {
        if (i === j) continue
        const a = runs[i]
        const b = runs[j]
        if (Math.hypot(a.at(-1)[0] - b[0][0], a.at(-1)[1] - b[0][1]) < 0.5) {
          runs[i] = a.concat(b.slice(1))
          runs.splice(j, 1)
          joined = true
          break outer
        }
      }
    }
  }
  const length = (run) => run.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - run[i][0], p[1] - run[i][1]), 0)
  const run = runs.sort((a, b) => length(b) - length(a))[0]
  // The stretch must be long enough to carry the whole name.
  if (!run || length(run) < name.length * size * 0.6) return null
  const at = (distance) => {
    let left = distance
    for (let i = 1; i < run.length; i++) {
      const step = Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1])
      if (left <= step) {
        const t = step ? left / step : 0
        return [run[i - 1][0] + (run[i][0] - run[i - 1][0]) * t, run[i - 1][1] + (run[i][1] - run[i - 1][1]) * t]
      }
      left -= step
    }
    return run.at(-1)
  }
  const total = length(run)
  const [x, y] = at(total / 2)
  const [ax, ay] = at(Math.max(0, total / 2 - 40))
  const [bx, by] = at(Math.min(total, total / 2 + 40))
  let angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI
  if (angle > 90) angle -= 180
  if (angle < -90) angle += 180
  return { text: name, x: r1(x), y: r1(y), angle: Math.round(angle) }
}

// ---------------------------------------------------------------- the career map

const careerData = load('budapest-career.json')
// The whole saved width, and as much height as holds the three offices with room for labels.
const career = baseMap(careerData, [19.04, 47.5254, 19.1, 47.5592], 1200)
const careerRoute = load('career-route.json').features.map((f) => absolute(simplify(career.proj.flat(f.geometry.coordinates.flat()), 0.4)))
const careerMarkers = stops.map((stop) => {
  const [x, y] = career.proj.point(stop.coordinates.longitude, stop.coordinates.latitude)
  return { id: stop.id, x: r1(x), y: r1(y) }
})
const careerLabels = ['Váci út', 'Árpád híd', 'Dózsa György út', 'Lehel utca', 'Béke utca', 'Szegedi út', 'Dráva utca']
  .map((name) => streetLabel(careerData, career.proj, name, 17))
  .filter(Boolean)

// ---------------------------------------------------------------- the routing demo's map

const demoData = load('budapest-demo.json')
const demoRoutes = load('demo-routes.json').features
// Both routes with a margin: the lorry's detour runs well north of the direct way.
const DEMO_BBOX = [19.058, 47.4255, 19.1125, 47.4705]
const demo = baseMap(demoData, DEMO_BBOX, 840)
const demoPaths = Object.fromEntries(
  demoRoutes.map((f) => [f.properties.vehicle, absolute(simplify(demo.proj.flat(f.geometry.coordinates.flat()), 0.35))]),
)
const { trip, bridge, vehicles, readouts } = caseStudy.demo
// Each vehicle's read-outs, worked out here so that the browser is not sent the routes to do it.
const bridgeMiddle = [(bridge.line[0][0] + bridge.line[1][0]) / 2, (bridge.line[0][1] + bridge.line[1][1]) / 2]
const demoPlans = vehicles.map(({ id, button }) => {
  const route = demoRoutes.find((f) => f.properties.vehicle === id)
  if (!route) throw new Error(`No saved route for ${id}`)
  return {
    id,
    button,
    distance: `${(route.properties.metres / 1000).toFixed(1)} km`,
    time: `${Math.round(route.properties.seconds / 60)} min`,
    // The bridge's middle is over water, where no other road is near.
    bridge: distanceToPath(bridgeMiddle, route.geometry.coordinates) < 15 ? readouts.allowed : readouts.avoided,
  }
})
const demoEnds = trip.map(({ label, point }) => {
  const [x, y] = demo.proj.point(point[0], point[1])
  return { label, x: r1(x), y: r1(y) }
})
const bridgeLine = bridge.line.map(([lon, lat]) => demo.proj.point(lon, lat).map(r1))
const demoLabels = ['Soroksári út', 'Határ út', 'Helsinki út', 'Weiss Manfréd út', 'Corvin út', 'Illatos út', 'Gubacsi út', 'Könyves Kálmán körút']
  .map((name) => streetLabel(demoData, demo.proj, name, 20))
  .filter(Boolean)

// ---------------------------------------------------------------- the board's contour lines

/** Height of the board's made-up terrain at a point: a handful of smooth hills. */
function terrain() {
  let seed = 20240411
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
  const hills = Array.from({ length: 16 }, () => ({
    x: -BLEED.x + random() * (BOARD.w + 2 * BLEED.x),
    y: -BLEED.y + random() * (BOARD.h + 2 * BLEED.y),
    r: 500 + random() * 900,
    h: 0.5 + random() * 1.1,
  }))
  return (x, y) => {
    let h = 0.12 * Math.sin(x / 1300 + 1) + 0.1 * Math.cos(y / 900)
    for (const hill of hills) h += hill.h * Math.exp(-((x - hill.x) ** 2 + (y - hill.y) ** 2) / (2 * hill.r ** 2))
    return h
  }
}

/** Marching squares over a grid, with the pieces joined into long lines. */
function contours(height, { x0, y0, x1, y1, step, levels }) {
  const cols = Math.ceil((x1 - x0) / step)
  const rows = Math.ceil((y1 - y0) / step)
  const grid = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, i) => height(x0 + i * step, y0 + j * step)))
  // An edge of the grid is named by its top or left corner and whether it runs across (0) or down (1).
  const key = (i, j, down) => (j * (cols + 1) + i) * 2 + down
  return levels.map((level) => {
    const links = new Map()
    const where = new Map()
    const link = (a, b) => {
      for (const [from, to] of [
        [a, b],
        [b, a],
      ]) links.set(from, [...(links.get(from) ?? []), to])
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const corners = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
        const edges = [
          [key(i, j, 0), 0, 1, i, j, 1, 0],
          [key(i + 1, j, 1), 1, 2, i + 1, j, 0, 1],
          [key(i, j + 1, 0), 3, 2, i, j + 1, 1, 0],
          [key(i, j, 1), 0, 3, i, j, 0, 1],
        ]
        const crossed = []
        for (const [id, a, b, ci, cj, dx, dy] of edges) {
          const ha = corners[a]
          const hb = corners[b]
          if (ha >= level === hb >= level) continue
          const t = (level - ha) / (hb - ha)
          where.set(id, [x0 + (ci + dx * t) * step, y0 + (cj + dy * t) * step])
          crossed.push(id)
        }
        if (crossed.length === 2) link(crossed[0], crossed[1])
        else if (crossed.length === 4) {
          // A saddle: pair the crossings by which side the middle of the cell falls on.
          const middle = (corners[0] + corners[1] + corners[2] + corners[3]) / 4 >= level
          if (middle === corners[0] >= level) {
            link(crossed[0], crossed[1])
            link(crossed[2], crossed[3])
          } else {
            link(crossed[0], crossed[3])
            link(crossed[1], crossed[2])
          }
        }
      }
    }
    const lines = []
    const used = new Set()
    const walk = (start) => {
      const line = [start]
      used.add(start)
      for (let at = start; ; ) {
        const next = (links.get(at) ?? []).find((id) => !used.has(id))
        if (next === undefined) break
        used.add(next)
        line.push(next)
        at = next
      }
      return line
    }
    // Open lines first (they start at an edge with one neighbour), then the closed loops.
    for (const [id, to] of links) if (to.length === 1 && !used.has(id)) lines.push(walk(id))
    for (const id of links.keys()) {
      if (used.has(id)) continue
      const loop = walk(id)
      loop.push(loop[0])
      lines.push(loop)
    }
    return lines.map((line) => line.map((id) => where.get(id)))
  })
}

/** Chaikin's corner cutting: rounds a line drawn through grid crossings. */
function smooth(line) {
  const closed = line[0] === line.at(-1) || (line[0][0] === line.at(-1)[0] && line[0][1] === line.at(-1)[1])
  const out = closed ? [] : [line[0]]
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1]
    const [bx, by] = line[i]
    out.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75])
  }
  if (closed) out.push(out[0])
  else out.push(line.at(-1))
  return out
}

const LEVELS = Array.from({ length: 30 }, (_, i) => 0.08 + i * 0.085)
const lines = contours(terrain(), { x0: -BLEED.x, y0: -BLEED.y, x1: BOARD.w + BLEED.x, y1: BOARD.h + BLEED.y, step: 50, levels: LEVELS })
const tidy = (level) => level.filter((line) => line.length > 4).map((line) => simplify(smooth(smooth(line)), 1.2))
// Every fifth line is an index contour, drawn heavier, as on a topographic map.
const index = pathData(lines.filter((_, i) => i % 5 === 0).flatMap(tidy))
const plain = pathData(lines.filter((_, i) => i % 5 !== 0).flatMap(tidy))
const ground =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-BLEED.x} ${-BLEED.y} ${BOARD.w + 2 * BLEED.x} ${BOARD.h + 2 * BLEED.y}">` +
  `<path id="index" d="${index}"/><path id="plain" d="${plain}"/></svg>`

// ---------------------------------------------------------------- write

const maps = join(here, '../public/maps')
mkdirSync(maps, { recursive: true })
mkdirSync(join(here, '../src/generated'), { recursive: true })
writeFileSync(join(maps, 'career.svg'), career.svg)
writeFileSync(join(maps, 'demo.svg'), demo.svg)
writeFileSync(join(maps, 'ground.svg'), ground)

const generated = {
  career: {
    width: career.proj.width,
    height: career.proj.height,
    layers: career.layers,
    legs: careerRoute,
    markers: careerMarkers,
    labels: careerLabels,
  },
  demo: {
    width: demo.proj.width,
    height: demo.proj.height,
    layers: demo.layers,
    plans: demoPlans,
    routes: demoPaths,
    ends: demoEnds,
    bridge: bridgeLine,
    labels: demoLabels,
  },
}
writeFileSync(
  join(here, '../src/generated/maps.ts'),
  `// Written by scripts/build-maps.mjs from the saved OpenStreetMap data. Do not edit.\nexport const maps = ${JSON.stringify(generated, null, 1)} as const\n`,
)

const kb = (s) => (s.length / 1024).toFixed(0) + ' kB'
console.log(`maps: career ${kb(career.svg)}, demo ${kb(demo.svg)}, ground ${kb(ground)}`)
