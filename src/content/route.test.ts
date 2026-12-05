import { expect, test } from 'vitest'
import { stops } from './home.ts'
import { bearing, distance, legs, stopProgress } from './route.ts'

const point = ({ coordinates }: (typeof stops)[number]) => [coordinates.longitude, coordinates.latitude]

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
