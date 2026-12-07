/** A place as GeoJSON writes it: `[longitude, latitude]`. */
export type Point = number[]

const EARTH_RADIUS = 6_371_000
const RADIANS = Math.PI / 180

/** East and north of `from` in metres. Treats the ground as flat, which holds over a few kilometres. */
function offset(from: Point, to: Point) {
  const east = (to[0] - from[0]) * RADIANS * Math.cos(((from[1] + to[1]) / 2) * RADIANS) * EARTH_RADIUS
  const north = (to[1] - from[1]) * RADIANS * EARTH_RADIUS
  return { east, north }
}

/** Metres between two points. */
export function distance(from: Point, to: Point) {
  const { east, north } = offset(from, to)
  return Math.hypot(east, north)
}

/** The compass direction from one point to another, in degrees clockwise from north. */
export function bearing(from: Point, to: Point) {
  const { east, north } = offset(from, to)
  return (Math.atan2(east, north) / RADIANS + 360) % 360
}

/** Metres from a point to the nearest part of a line drawn through `path`. */
export function distanceToPath(point: Point, path: Point[]) {
  let nearest = Infinity
  for (const [index, end] of path.entries()) {
    if (index === 0) continue
    const along = offset(path[index - 1], end)
    const to = offset(path[index - 1], point)
    const length = along.east ** 2 + along.north ** 2
    // How far along this stretch the nearest spot is, from 0 at its start to 1 at its end.
    const t = length ? Math.max(0, Math.min(1, (to.east * along.east + to.north * along.north) / length)) : 0
    nearest = Math.min(nearest, Math.hypot(to.east - t * along.east, to.north - t * along.north))
  }
  return nearest
}
