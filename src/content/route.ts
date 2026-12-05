import route from './route.json'

/** A place as GeoJSON writes it: `[longitude, latitude]`. */
type Point = number[]

/**
 * The route between the stops, one leg for each stop after the first. It is saved in the
 * repository by `scripts/fetch-route.ts`, so the site never calls a routing service.
 */
export const legs = route.features.map((feature) => feature.geometry.coordinates)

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

/**
 * How far along the whole route each stop lies, from 0 at the first stop to 1 at the last.
 * `legs[n]` leads from stop `n` to the stop after it.
 */
export function stopProgress(legs: Point[][]) {
  const lengths = legs.map((leg) => leg.slice(1).reduce((sum, point, index) => sum + distance(leg[index], point), 0))
  const total = lengths.reduce((sum, length) => sum + length, 0)
  let travelled = 0
  return [0, ...lengths.map((length) => (travelled += length) / total)]
}
