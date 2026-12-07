// Turns raw Overpass answers (OpenStreetMap data, © OpenStreetMap contributors, ODbL) into
// the compact files beside this script. Usage: node build-geo.mjs <dir with raw json>
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const raw = process.argv[2]
const out = dirname(fileURLToPath(import.meta.url))
const load = (name) => JSON.parse(readFileSync(join(raw, name), 'utf8')).elements
const r5 = (n) => Math.round(n * 1e5) / 1e5
const flat = (geometry) => geometry.flatMap((p) => [r5(p.lon), r5(p.lat)])

const ROAD_CLASS = {
  motorway: 0, trunk: 0, primary: 0, motorway_link: 0, trunk_link: 0, primary_link: 0,
  secondary: 1, secondary_link: 1, tertiary: 2, tertiary_link: 2,
  residential: 3, unclassified: 3, living_street: 3, pedestrian: 4,
}

/** Joins the outer ways of a multipolygon into closed rings. */
function rings(members) {
  const parts = members.filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry).map((m) => m.geometry.map((p) => [p.lon, p.lat]))
  const done = []
  while (parts.length) {
    let ring = parts.pop()
    for (let grew = true; grew; ) {
      grew = false
      const [hx, hy] = ring[0]
      const [tx, ty] = ring[ring.length - 1]
      if (ring.length > 3 && hx === tx && hy === ty) break
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i]
        const [ax, ay] = p[0]
        const [bx, by] = p[p.length - 1]
        if (ax === tx && ay === ty) ring = ring.concat(p.slice(1))
        else if (bx === tx && by === ty) ring = ring.concat(p.reverse().slice(1))
        else if (bx === hx && by === hy) ring = p.concat(ring.slice(1))
        else if (ax === hx && ay === hy) ring = p.reverse().concat(ring.slice(1))
        else continue
        parts.splice(i, 1)
        grew = true
        break
      }
    }
    done.push(ring)
  }
  return done
}

/** Sutherland–Hodgman: the part of a ring inside [w, s, e, n]. */
function clip(ring, [w, s, e, n]) {
  const edges = [
    [(p) => p[0] >= w, (a, b) => [w, a[1] + ((b[1] - a[1]) * (w - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= e, (a, b) => [e, a[1] + ((b[1] - a[1]) * (e - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= s, (a, b) => [a[0] + ((b[0] - a[0]) * (s - a[1])) / (b[1] - a[1]), s]],
    [(p) => p[1] <= n, (a, b) => [a[0] + ((b[0] - a[0]) * (n - a[1])) / (b[1] - a[1]), n]],
  ]
  let pts = ring
  for (const [inside, cut] of edges) {
    const next = []
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]
      const b = pts[(i + 1) % pts.length]
      if (inside(a)) {
        next.push(a)
        if (!inside(b)) next.push(cut(a, b))
      } else if (inside(b)) next.push(cut(a, b))
    }
    pts = next
    if (!pts.length) break
  }
  return pts
}

/** Drops points closer than `tolerance` degrees to the last kept one. */
function thin(pts, tolerance) {
  const kept = [pts[0]]
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = kept[kept.length - 1]
    if (Math.hypot(pts[i][0] - x, pts[i][1] - y) >= tolerance) kept.push(pts[i])
  }
  kept.push(pts[pts.length - 1])
  return kept
}

function area(bbox, roadFiles, areaFiles, buildingFile) {
  const roads = []
  const rail = []
  const water = []
  const parks = []
  const buildings = []
  const polygon = (ring) => {
    const c = clip(thin(ring, 0.00004), bbox)
    return c.length >= 3 ? c.flatMap(([x, y]) => [r5(x), r5(y)]) : null
  }
  for (const e of [...roadFiles, ...areaFiles].flatMap(load)) {
    const t = e.tags ?? {}
    if (e.type === 'way' && t.highway in ROAD_CLASS) {
      const road = { c: ROAD_CLASS[t.highway], p: flat(e.geometry) }
      if (t.name && road.c <= 2) road.n = t.name
      if (t.bridge && t.bridge !== 'no') road.b = 1
      if (t.maxweight) road.w = t.maxweight
      roads.push(road)
    } else if (e.type === 'way' && t.railway) {
      if (t.tunnel && t.tunnel !== 'no' && t.railway !== 'subway') continue
      rail.push({ t: t.railway, p: flat(e.geometry) })
    } else if (t.natural === 'water') {
      const all = e.type === 'relation' ? rings(e.members) : [e.geometry.map((p) => [p.lon, p.lat])]
      for (const ring of all) {
        const p = polygon(ring)
        if (p) water.push(p)
      }
    } else if (e.type === 'way' && t.leisure === 'park') {
      const p = polygon(e.geometry.map((q) => [q.lon, q.lat]))
      if (p) parks.push(p)
    }
  }
  if (buildingFile) {
    for (const e of load(buildingFile)) {
      const t = e.tags ?? {}
      if (e.type !== 'way' || !t.building || !e.geometry) continue
      const metres = parseFloat(t.height) || (parseFloat(t['building:levels']) || 0) * 3.2
      // h: metres from OpenStreetMap; 0 means the height is not recorded there.
      buildings.push({ h: Math.round(metres * 10) / 10, p: flat(e.geometry) })
    }
  }
  roads.sort((a, b) => b.c - a.c)
  return {
    credit: '© OpenStreetMap',
    creditUrl: 'https://www.openstreetmap.org/copyright',
    bbox, // [west, south, east, north]
    roads, rail, water, parks, ...(buildingFile ? { buildings } : {}),
  }
}

const career = area([19.04, 47.52, 19.1, 47.565], ['career-roads.json'], ['career-water.json'], 'career-buildings.json')
const demo = area([19.045, 47.415, 19.125, 47.478], ['demo-roads.json'], [], null)
for (const [name, data] of Object.entries({ 'budapest-career': career, 'budapest-demo': demo })) {
  const text = JSON.stringify(data)
  writeFileSync(join(out, name + '.json'), text)
  console.log(name, (text.length / 1024).toFixed(0) + ' KB', Object.entries(data).filter(([, v]) => Array.isArray(v) && typeof v[0] !== 'number').map(([k, v]) => `${k}:${v.length}`).join(' '))
}
