import { expect, test } from 'vitest'
import { stops } from './home.ts'
import { distance } from './geo.ts'
import { legs, stopProgress } from './route.ts'

const point = ({ coordinates }: (typeof stops)[number]) => [coordinates.longitude, coordinates.latitude]

test('each stop lies as far along the route as the legs before it are long', () => {
  const south = [
    [19, 47.01],
    [19, 47],
  ]
  const north = [
    [19, 47],
    [19, 47.02],
    [19, 47.03],
  ]
  const progress = stopProgress([south, north])
  expect(progress).toHaveLength(3)
  expect(progress[0]).toBe(0)
  expect(progress[1]).toBeCloseTo(0.25)
  expect(progress[2]).toBe(1)
})

test('the saved route joins the stops in order', () => {
  expect(legs).toHaveLength(stops.length - 1)
  for (const [index, leg] of legs.entries()) {
    // A leg starts and ends on the street nearest each office, not at its door.
    expect(distance(leg[0], point(stops[index]))).toBeLessThan(60)
    expect(distance(leg.at(-1)!, point(stops[index + 1]))).toBeLessThan(60)
  }
})
