// Builds the model's meshes from `city.bin`. Each kind of thing becomes one geometry, so
// the whole city is a handful of draw calls.
import { BufferAttribute, BufferGeometry } from 'three'
import { Earcut } from 'three/src/extras/Earcut.js'
import { LINE, SCALE, records, type CityHeader, type Span } from '../city/format.ts'
import { KIND } from './palette.ts'

const geometry = (attributes: Record<string, BufferAttribute>, index: Uint32Array | Uint16Array) => {
  const built = new BufferGeometry()
  for (const [name, attribute] of Object.entries(attributes)) built.setAttribute(name, attribute)
  built.setIndex(new BufferAttribute(index, 1))
  return built
}

/** A repeatable number from 0 to 1 for a place. */
const seedAt = (x: number, z: number) => {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453
  return n - Math.floor(n)
}

/**
 * Every building as walls and a flat roof. `info` carries what the shader needs to draw
 * windows: metres along the wall, a number for the building, and which stop it marks.
 */
export function buildings(data: Int16Array, span: Span) {
  let vertices = 0
  let indices = 0
  for (const { points } of records(data, span, 2)) {
    const corners = points.length / 2
    vertices += corners * 5
    indices += corners * 6 + (corners - 2) * 3
  }
  const position = new Float32Array(vertices * 3)
  const normal = new Int8Array(vertices * 3)
  const info = new Float32Array(vertices * 3)
  const index = new Uint32Array(indices)
  let v = 0
  let i = 0
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, along: number, seed: number, stop: number) => {
    position.set([x, y, z], v * 3)
    normal.set([nx * 127, ny * 127, nz * 127], v * 3)
    info.set([along, seed, stop], v * 3)
    return v++
  }

  for (const { head, points } of records(data, span, 2)) {
    const corners = points.length / 2
    const height = head[0] * SCALE
    const stop = head[1]
    const seed = seedAt(points[0], points[1])
    let along = 0
    for (let c = 0; c < corners; c++) {
      const [ax, az] = [points[c * 2], points[c * 2 + 1]]
      const [bx, bz] = [points[((c + 1) % corners) * 2], points[((c + 1) % corners) * 2 + 1]]
      const length = Math.hypot(bx - ax, bz - az) || 1
      // Rings run the same way round, so this side of each edge faces out.
      const [nx, nz] = [(bz - az) / length, -(bx - ax) / length]
      const first = put(ax, 0, az, nx, 0, nz, along, seed, stop)
      put(bx, 0, bz, nx, 0, nz, along + length, seed, stop)
      put(bx, height, bz, nx, 0, nz, along + length, seed, stop)
      put(ax, height, az, nx, 0, nz, along, seed, stop)
      index.set([first, first + 1, first + 2, first, first + 2, first + 3], i)
      i += 6
      along += length
    }
    const roof = v
    for (let c = 0; c < corners; c++) put(points[c * 2], height, points[c * 2 + 1], 0, 1, 0, 0, seed, stop)
    for (const corner of Earcut.triangulate(Array.from(points), undefined, 2)) index[i++] = roof + corner
  }
  return geometry(
    { position: new BufferAttribute(position, 3), normal: new BufferAttribute(normal, 3, true), info: new BufferAttribute(info, 3) },
    // An odd-shaped footprint can come out of the triangulation with fewer triangles than counted.
    index.subarray(0, i),
  )
}

/** The ground, the river and the parks: flat shapes at ground level. */
export function areas(data: Int16Array, span: Span) {
  const far = 30_000
  const position = [-far, 0, -far, far, 0, -far, far, 0, far, -far, 0, far]
  const kind: number[] = [KIND.ground, KIND.ground, KIND.ground, KIND.ground]
  const index = [0, 2, 1, 0, 3, 2]
  for (const { head, points } of records(data, span, 1)) {
    const first = position.length / 3
    for (let p = 0; p < points.length; p += 2) {
      position.push(points[p], 0, points[p + 1])
      kind.push(10 + head[0])
    }
    for (const corner of Earcut.triangulate(Array.from(points), undefined, 2)) index.push(first + corner)
  }
  return geometry({ position: new BufferAttribute(new Float32Array(position), 3), kind: new BufferAttribute(new Float32Array(kind), 1) }, new Uint32Array(index))
}

/** Metres wide, by kind of line. */
const WIDTH: Record<number, number> = { 0: 9, 1: 8, 2: 6.5, 3: 4.5, 4: 2.6, [LINE.tram]: 1.3, [LINE.rail]: 1.8, [LINE.avenue]: 10 }

/** Each point of a line with the direction across it there, for drawing the line as a ribbon. */
function* acrossLine(points: ArrayLike<number>) {
  const count = points.length / 2
  for (let p = 0; p < count; p++) {
    const [before, after] = [Math.max(p - 1, 0), Math.min(p + 1, count - 1)]
    const dx = points[after * 2] - points[before * 2]
    const dz = points[after * 2 + 1] - points[before * 2 + 1]
    const length = Math.hypot(dx, dz) || 1
    yield { x: points[p * 2], z: points[p * 2 + 1], nx: -dz / length, nz: dx / length, last: p === count - 1 }
  }
}

/** Roads and rails as flat ribbons, least important first so main roads are drawn on top. */
export function lines(data: Int16Array, span: Span) {
  const position: number[] = []
  const kind: number[] = []
  const index: number[] = []
  for (const { head, points } of records(data, span, 1)) {
    const half = (WIDTH[head[0]] ?? 4) / 2
    for (const { x, z, nx, nz, last } of acrossLine(points)) {
      const first = position.length / 3
      position.push(x + nx * half, 0, z + nz * half, x - nx * half, 0, z - nz * half)
      kind.push(head[0], head[0])
      if (!last) index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2)
    }
  }
  return geometry({ position: new BufferAttribute(new Float32Array(position), 3), kind: new BufferAttribute(new Float32Array(kind), 1) }, new Uint32Array(index))
}

/**
 * The route as a ribbon the shader widens itself. Each stretch between two points is its
 * own strip, so the ribbon cannot twist where the route doubles back on itself. `along` is
 * metres from the start, which is how the shader knows how much of the line the car has drawn.
 */
export function route(legs: number[][]) {
  const position: number[] = []
  const across: number[] = []
  const side: number[] = []
  const along: number[] = []
  const index: number[] = []
  let travelled = 0
  legs.forEach((leg, l) => {
    // The step across the road from the end of one leg to the start of the next counts as driven.
    if (l > 0) travelled += Math.hypot(leg[0] - legs[l - 1].at(-2)!, leg[1] - legs[l - 1].at(-1)!)
    for (let p = 2; p < leg.length; p += 2) {
      const [ax, az, bx, bz] = [leg[p - 2], leg[p - 1], leg[p], leg[p + 1]]
      const length = Math.hypot(bx - ax, bz - az)
      if (!length) continue
      const [nx, nz] = [-(bz - az) / length, (bx - ax) / length]
      const first = position.length / 3
      position.push(ax, 0.5, az, ax, 0.5, az, bx, 0.5, bz, bx, 0.5, bz)
      across.push(nx, nz, nx, nz, nx, nz, nx, nz)
      side.push(1, -1, 1, -1)
      along.push(travelled, travelled, travelled + length, travelled + length)
      index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2)
      travelled += length
    }
  })
  return geometry(
    {
      position: new BufferAttribute(new Float32Array(position), 3),
      across: new BufferAttribute(new Float32Array(across), 2),
      side: new BufferAttribute(new Float32Array(side), 1),
      along: new BufferAttribute(new Float32Array(along), 1),
    },
    new Uint16Array(index),
  )
}

/** Street lamps as points of light, a few metres up. */
export function lamps(data: Int16Array, [offset, length]: Span) {
  const position = new Float32Array(length)
  const size = new Float32Array(length / 3)
  for (let l = 0; l < length / 3; l++) {
    position.set([data[offset + l * 3] * SCALE, 8, data[offset + l * 3 + 1] * SCALE], l * 3)
    size[l] = data[offset + l * 3 + 2] === 0 ? 38 : 28
  }
  const built = new BufferGeometry()
  built.setAttribute('position', new BufferAttribute(position, 3))
  built.setAttribute('size', new BufferAttribute(size, 1))
  return built
}

/** One upright strip above each marked building; the shader turns it to face the camera. */
export function beams(stops: CityHeader['stops']) {
  const position: number[] = []
  const corner: number[] = []
  const stop: number[] = []
  const index: number[] = []
  stops.forEach(({ x, z, height }, s) => {
    for (const [cx, cy] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      position.push(x, height, z)
      corner.push(cx, cy)
      stop.push(s)
    }
    index.push(s * 4, s * 4 + 1, s * 4 + 2, s * 4, s * 4 + 2, s * 4 + 3)
  })
  return geometry(
    {
      position: new BufferAttribute(new Float32Array(position), 3),
      corner: new BufferAttribute(new Float32Array(corner), 2),
      stop: new BufferAttribute(new Float32Array(stop), 1),
    },
    new Uint16Array(index),
  )
}
