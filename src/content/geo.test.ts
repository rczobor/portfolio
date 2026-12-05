import { expect, test } from 'vitest'
import { bearing, distance, distanceToPath } from './geo.ts'

test('distance is in metres', () => {
  // A degree of latitude is about 111 km anywhere.
  expect(distance([19, 47], [19, 48])).toBeCloseTo(111_195, -2)
  // A degree of longitude shrinks with latitude: about 76 km in Budapest.
  expect(distance([19, 47.5], [20, 47.5])).toBeCloseTo(75_120, -2)
})

test('bearing is a compass direction', () => {
  expect(bearing([19, 47], [19, 48])).toBeCloseTo(0)
  expect(bearing([19, 47], [20, 47])).toBeCloseTo(90)
  expect(bearing([19, 47], [19, 46])).toBeCloseTo(180)
  expect(bearing([19, 47], [18, 47])).toBeCloseTo(270)
})

test('distance to a path is to its nearest stretch, not its nearest corner', () => {
  // A path one kilometre north, then east. A degree of latitude is about 111 km.
  const path = [
    [19, 47],
    [19, 47.009],
    [19.02, 47.009],
  ]
  // Beside the middle of the first stretch, about 76 m east of it.
  expect(distanceToPath([19.001, 47.0045], path)).toBeCloseTo(75.8, 0)
  // Past the end: the distance to the last point.
  expect(distanceToPath([19.02, 47.01], path)).toBeCloseTo(111.2, 0)
  expect(distanceToPath([19, 47.005], path)).toBeCloseTo(0)
})
