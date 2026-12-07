// Turns the saved OpenStreetMap data in alternatives/_shared/geo into what this site draws:
//
//   src/generated/career.json, demo.json   compact data for the live canvas (loaded lazily)
//   public/figures/*.svg                   still pictures for the plain document
//
// Run with `node scripts/build-geo.ts`; `pnpm build` does it first.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { caseStudy } from '../src/content/case-study.ts'
import { stops } from '../src/content/home.ts'
import { illustration, illustrationPoints } from '../src/map/illustration.ts'
import type { Label, Line, Packed } from '../src/map/packed.ts'
import { mapColors } from '../src/map/palette.ts'
import { screenMatrix, toWorld, type XY } from '../src/map/project.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const shared = join(root, '..', '_shared')
const read = <T>(path: string) => JSON.parse(readFileSync(join(shared, path), 'utf8')) as T

type RawRoad = { c: number; p: number[]; n?: string }
type Raw = {
  bbox: [number, number, number, number]
  roads: RawRoad[]
  rail: { t: string; p: number[] }[]
  water: number[][]
  parks: number[][]
  buildings?: { h: number; p: number[] }[]
}
type Routes = { features: { properties: Record<string, string | number>; geometry: { coordinates: XY[] } }[] }

/** Steps per metre in the saved numbers: half a metre is finer than a pixel at any zoom the map allows. */
const Q = 2

const project = (flat: number[]) => {
  const points: XY[] = []
  for (let i = 0; i < flat.length; i += 2) points.push(toWorld(flat[i], flat[i + 1]))
  return points
}

/** Douglas–Peucker: drops the points a line can lose without moving more than `tolerance` metres. */
function simplify(points: XY[], tolerance: number) {
  if (points.length < 3) return points
  const keep = new Uint8Array(points.length)
  keep[0] = keep[points.length - 1] = 1
  const stack: [number, number][] = [[0, points.length - 1]]
  while (stack.length) {
    const [first, last] = stack.pop()!
    const [ax, ay] = points[first]
    const [bx, by] = points[last]
    const length = Math.hypot(bx - ax, by - ay)
    let worst = 0
    let index = -1
    for (let i = first + 1; i < last; i++) {
      // A closed ring starts and ends on one point: measure from that point, not from a line of no length.
      const offset = length
        ? Math.abs((points[i][0] - ax) * (by - ay) - (points[i][1] - ay) * (bx - ax)) / length
        : Math.hypot(points[i][0] - ax, points[i][1] - ay)
      if (offset > worst) [worst, index] = [offset, i]
    }
    if (worst > tolerance) {
      keep[index] = 1
      stack.push([first, index], [index, last])
    }
  }
  return points.filter((_, i) => keep[i])
}

function encode(points: XY[]): Line {
  const line: Line = []
  let [px, py] = [0, 0]
  for (const [x, y] of points) {
    const [qx, qy] = [Math.round(x * Q), Math.round(y * Q)]
    if (line.length && qx === px && qy === py) continue
    line.push(qx - px, qy - py)
    ;[px, py] = [qx, qy]
  }
  return line
}

const length = (points: XY[]) =>
  points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - points[i][0], y - points[i][1]), 0)

const area = (points: XY[]) =>
  Math.abs(points.reduce((sum, [x, y], i) => sum + x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * y, 0)) / 2

/** Where a street's name would sit: half-way along, turned to follow the street there. */
function label(road: RawRoad, points: XY[]): Label | null {
  const metres = length(points)
  if (!road.n || road.c > 2 || metres < 70) return null
  let walked = 0
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]
    const [bx, by] = points[i]
    const step = Math.hypot(bx - ax, by - ay)
    if (walked + step >= metres / 2) {
      const t = (metres / 2 - walked) / (step || 1)
      const angle = Math.round(Math.atan2(by - ay, bx - ax) * 100) / 100
      return [road.n, Math.round(ax + (bx - ax) * t), Math.round(ay + (by - ay) * t), angle, road.c, Math.round(metres)]
    }
    walked += step
  }
  return null
}

function pack(id: Packed['id'], raw: Raw, route: number[][]): Packed {
  const [west, south, east, north] = raw.bbox
  const [x0, y0] = toWorld(west, north)
  const [x1, y1] = toWorld(east, south)
  const roads: Line[][] = [[], [], [], [], []]
  const labels: Label[] = []
  for (const road of raw.roads) {
    const points = project(road.p)
    roads[road.c].push(encode(simplify(points, 0.8)))
    const name = label(road, points)
    if (name) labels.push(name)
  }
  // The most important and the longest first: the canvas places them in this order.
  labels.sort((a, b) => a[4] - b[4] || b[5] - a[5])
  const ring = (flat: number[], tolerance: number) => encode(simplify(project(flat), tolerance))
  return {
    id,
    q: Q,
    bbox: [x0, y0, x1, y1].map(Math.round) as Packed['bbox'],
    roads,
    rail: raw.rail.filter((r) => r.t === 'rail').map((r) => ring(r.p, 1)),
    tram: raw.rail.filter((r) => r.t === 'tram').map((r) => ring(r.p, 1)),
    water: raw.water.map((p) => ring(p, 2)),
    parks: raw.parks.map((p) => ring(p, 1.5)),
    buildings: (raw.buildings ?? []).filter((b) => area(project(b.p)) > 45).map((b) => ring(b.p, 0.6)),
    labels,
    route,
  }
}

const career = read<Raw>('geo/budapest-career.json')
const demo = read<Raw>('geo/budapest-demo.json')
const careerRoute = read<Routes>('geo/career-route.json').features.map((f) => f.geometry.coordinates)
const demoRoutes = read<Routes>('geo/demo-routes.json').features

mkdirSync(join(root, 'src/generated'), { recursive: true })
mkdirSync(join(root, 'public/figures'), { recursive: true })
for (const packed of [
  pack(
    'career',
    career,
    careerRoute.map((leg) => leg.flatMap(([lon, lat]) => toWorld(lon, lat).map((n) => Math.round(n * 10) / 10))),
  ),
  pack('demo', demo, []),
]) {
  const text = JSON.stringify(packed)
  writeFileSync(join(root, `src/generated/${packed.id}.json`), text)
  console.log(`${packed.id}.json ${(text.length / 1024).toFixed(0)} KB`)
}

// ---------------------------------------------------------------------------------------
// Still pictures. Each is the same drawing the canvas makes, written once as SVG, so the
// document has its maps with JavaScript off. Their colours follow the page's theme.

type Frame = { centre: XY; scale: number; bearing: number; w: number; h: number }

function picture(raw: Raw, frame: Frame, layers: { buildings?: boolean; minor?: boolean }, overlay: (at: (lonLat: XY) => XY) => string) {
  const [cx, cy] = toWorld(...frame.centre)
  const [a, b, c, d, e, f] = screenMatrix(cx, cy, frame.scale, frame.bearing, frame.w, frame.h)
  const at = ([lon, lat]: XY): XY => {
    const [x, y] = toWorld(lon, lat)
    return [a * x + c * y + e, b * x + d * y + f]
  }
  const r1 = (n: number) => Math.round(n * 10) / 10
  /** One path for a whole layer, without the lines that miss the picture altogether. */
  const path = (lines: number[][], close: boolean, tolerance: number) => {
    let out = ''
    for (const flat of lines) {
      const points: XY[] = []
      for (let i = 0; i < flat.length; i += 2) points.push(at([flat[i], flat[i + 1]]))
      const xs = points.map((p) => p[0])
      const ys = points.map((p) => p[1])
      if (Math.max(...xs) < 0 || Math.min(...xs) > frame.w || Math.max(...ys) < 0 || Math.min(...ys) > frame.h) continue
      out += simplify(points, tolerance).map(([x, y], i) => `${i ? 'L' : 'M'}${r1(x)} ${r1(y)}`).join('') + (close ? 'Z' : '')
    }
    return out
  }
  const roads = (classes: number[]) => path(raw.roads.filter((r) => classes.includes(r.c)).map((r) => r.p), false, 0.6)
  const { light, dark } = mapColors
  const vars = (c: typeof light) => Object.entries(c).map(([k, v]) => `--${k}:${v}`).join(';')
  const widths = [0, 1, 2, 3].map((c) => Math.max([2.4, 1.8, 1.4, 1][c], [16, 12, 9, 7][c] * frame.scale))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${frame.w} ${frame.h}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif">
<style>svg{${vars(light)}}@media (prefers-color-scheme:dark){svg{${vars(dark)}}}
path,polyline,polygon{fill:none;stroke-linecap:round;stroke-linejoin:round}text{fill:var(--label)}
.halo{paint-order:stroke;stroke:var(--halo);stroke-width:5px;stroke-linejoin:round}</style>
<rect width="${frame.w}" height="${frame.h}" fill="var(--ground)"/>
<path d="${path(raw.water, true, 0.8)}" style="fill:var(--water)"/>
<path d="${path(raw.parks, true, 0.8)}" style="fill:var(--park)"/>
${layers.buildings ? `<path d="${path((raw.buildings ?? []).map((b) => b.p), true, 0.5)}" style="fill:var(--building);stroke:var(--buildingLine);stroke-width:1"/>` : ''}
<path d="${path(raw.rail.filter((r) => r.t === 'rail').map((r) => r.p), false, 0.6)}" style="stroke:var(--rail);stroke-width:1.6;stroke-dasharray:7 5"/>
${layers.minor ? `<path d="${roads([3])}" style="stroke:var(--casing);stroke-width:${r1(widths[3] + 2)}"/>` : ''}
${[2, 1, 0].map((c) => `<path d="${roads([c])}" style="stroke:var(--casing);stroke-width:${r1(widths[c] + 2.4)}"/>`).join('\n')}
${layers.minor ? `<path d="${roads([3])}" style="stroke:var(--road);stroke-width:${r1(widths[3])}"/>` : ''}
${[2, 1, 0].map((c) => `<path d="${roads([c])}" style="stroke:var(--${c < 2 ? 'roadMajor' : 'road'});stroke-width:${r1(widths[c])}"/>`).join('\n')}
${overlay(at)}
</svg>
`
}

const points = (list: XY[]) => list.map(([x, y]) => `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`).join(' ')
const handles = (list: XY[], colour: string) =>
  list.map(([x, y]) => `<rect x="${(x - 4).toFixed(1)}" y="${(y - 4).toFixed(1)}" width="8" height="8" style="fill:var(--handle);stroke:var(--${colour});stroke-width:2"/>`).join('')
const save = (name: string, svg: string) => {
  writeFileSync(join(root, 'public/figures', name), svg)
  console.log(`${name} ${(svg.length / 1024).toFixed(0)} KB`)
}

// Each picture is drawn twice. The narrow one is half as wide with the lettering kept its
// size, so on a phone the names and the panel can still be read.
const SIZES = [
  { suffix: '', narrow: false },
  { suffix: '-narrow', narrow: true },
]

// The corridor on its side, north to the right, so all three offices fit a wide picture.
for (const { suffix, narrow } of SIZES) {
  const frame = narrow ? { scale: 0.155, w: 600, h: 380 } : { scale: 0.31, w: 1200, h: 460 }
  save(
    `career${suffix}.svg`,
    picture(career, { centre: [19.0712, 47.5423], bearing: 270, ...frame }, { minor: !narrow }, (at) => {
      const legs = careerRoute.map((leg) => `<polyline points="${points(leg.map(at))}"`)
      const marks = stops.map((stop) => {
        const [x, y] = at([stop.coordinates.longitude, stop.coordinates.latitude])
        // The route runs down to the right: only the name at its left end has room above it.
        const dy = stop.id === 'blackrock' ? -40 : 44
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" style="fill:var(--handle);stroke:var(--route);stroke-width:5"/>
<text class="halo" x="${x.toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="middle" font-size="24" font-weight="600" style="fill:var(--route)">${stop.marker[0]}</text>
<text class="halo" x="${x.toFixed(1)}" y="${(y + dy + 26).toFixed(1)}" text-anchor="middle" font-size="20">${stop.marker[1]}</text>`
      })
      return `${legs.map((leg) => `${leg} style="stroke:var(--halo);stroke-width:9"/>`).join('')}
${legs.map((leg) => `${leg} style="stroke:var(--route);stroke-width:4.5"/>`).join('')}
${marks.join('\n')}`
    }),
  )
}

// The made-up edits beside the Tesco office.
for (const { suffix, narrow } of SIZES) {
  const { figure } = caseStudy.built
  const xs = illustrationPoints.map((p) => p[0])
  const ys = illustrationPoints.map((p) => p[1])
  // East of the middle of the edits, to leave room for the panel beside the road.
  const centre: XY = [(Math.min(...xs) + Math.max(...xs)) / 2 + (narrow ? 0.0014 : 0.0004), (Math.min(...ys) + Math.max(...ys)) / 2]
  const frame = narrow ? { scale: 0.62, w: 600, h: 620 } : { scale: 0.86, w: 1200, h: 800 }
  const wide = narrow ? 304 : 318
  save(
    `editor${suffix}.svg`,
    picture(career, { centre, bearing: 0, ...frame }, { buildings: true, minor: true }, (at) => {
      const zone = illustration.speedZone.map(at)
      const avoid = illustration.avoidArea.map(at)
      const road = illustration.road.map(at)
      const [sx, sy] = at(illustration.speedSign)
      const [lx, ly] = at(illustration.avoidLabel)
      const [px, py] = road[road.length - 1]
      return `<defs><pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="9" style="stroke:var(--avoid);stroke-width:2;opacity:.5"/></pattern></defs>
<polygon points="${points(zone)}" style="fill:var(--zone);fill-opacity:.1;stroke:var(--zone);stroke-width:2.5;stroke-dasharray:10 7"/>
<polygon points="${points(avoid)}" style="fill:url(#hatch);stroke:var(--avoid);stroke-width:2.5"/>
${handles(avoid, 'avoid')}
<polyline points="${points(road)}" style="stroke:var(--select);stroke-width:16;opacity:.25"/>
<polyline points="${points(road)}" style="stroke:var(--select);stroke-width:5"/>
${handles(road, 'select')}
<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="25" fill="#fff" stroke="#d0271d" stroke-width="7"/>
<text x="${sx.toFixed(1)}" y="${(sy + 8).toFixed(1)}" text-anchor="middle" font-size="23" font-weight="700" style="fill:#14171a">${figure.speedLimit}</text>
<text class="halo" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-size="24" font-weight="600" style="fill:var(--avoid)">${figure.avoidArea}</text>
<g transform="translate(${(px + (narrow ? 14 : 22)).toFixed(1)} ${(py - 62).toFixed(1)})">
<rect width="${wide}" height="124" rx="10" style="fill:var(--handle);stroke:var(--frame);stroke-width:1.5"/>
<text x="18" y="36" font-size="22" font-weight="600" style="fill:var(--select)">${figure.panel.title}</text>
<text x="18" y="70" font-size="21">${figure.panel.limit[0]}</text>
<text x="${wide - 18}" y="70" font-size="21" font-weight="600" text-anchor="end">${figure.panel.limit[1]}</text>
<circle cx="25" cy="97" r="6" style="fill:var(--limit)"/>
<text x="40" y="104" font-size="${narrow ? 19 : 20}" style="fill:var(--limit)">${figure.panel.status}</text>
</g>`
    }),
  )
}

// The demo trip with both routes: the van's solid, the HGV's dotted.
for (const { suffix, narrow } of SIZES) {
  const { trip, bridge } = caseStudy.demo
  const route = (vehicle: string) => demoRoutes.find((f) => f.properties.vehicle === vehicle)!.geometry.coordinates
  const all = [...route('van'), ...route('hgv')]
  const lons = all.map((p) => p[0])
  const lats = all.map((p) => p[1])
  const centre: XY = [(Math.min(...lons) + Math.max(...lons)) / 2, (Math.min(...lats) + Math.max(...lats)) / 2]
  const [w, h] = narrow ? [600, 640] : [1200, 760]
  const [x0, y0] = toWorld(Math.min(...lons), Math.max(...lats))
  const [x1, y1] = toWorld(Math.max(...lons), Math.min(...lats))
  const scale = Math.min((w - (narrow ? 130 : 200)) / (x1 - x0), (h - (narrow ? 110 : 150)) / (y1 - y0))
  save(
    `demo${suffix}.svg`,
    picture(demo, { centre, scale, bearing: 0, w, h }, { minor: !narrow }, (at) => {
      const line = (list: XY[]) => `<polyline points="${points(list.map(at))}"`
      const [bx, by] = at(bridge.line[0] as XY)
      const pins = trip.map(({ label: name, point }) => {
        const [x, y] = at(point as XY)
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="17" style="fill:var(--route);stroke:var(--handle);stroke-width:3"/>
<text x="${x.toFixed(1)}" y="${(y + 7).toFixed(1)}" text-anchor="middle" font-size="20" font-weight="700" style="fill:var(--handle)">${name}</text>`
      })
      return `${line(route('hgv'))} style="stroke:var(--halo);stroke-width:9"/>
${line(route('hgv'))} style="stroke:var(--route);stroke-width:4.5;stroke-dasharray:3 10"/>
${line(route('van'))} style="stroke:var(--halo);stroke-width:9"/>
${line(route('van'))} style="stroke:var(--route);stroke-width:4.5"/>
${line(bridge.line as XY[])} style="stroke:var(--limit);stroke-width:7;stroke-linecap:butt"/>
<text class="halo" x="${bx.toFixed(1)}" y="${(by - 22).toFixed(1)}" text-anchor="middle" font-size="22" font-weight="600" style="fill:var(--limit)">${bridge.name} · ${bridge.limit}</text>
${pins.join('\n')}`
    }),
  )
}
