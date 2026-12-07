import { distance, type Point } from './geo.ts'
import route from './route.json'

/**
 * The route between the stops, one leg for each stop after the first. It is saved in the
 * repository by `scripts/fetch-route.ts`, so the site never calls a routing service.
 */
export const legs = route.features.map((feature) => feature.geometry.coordinates)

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
