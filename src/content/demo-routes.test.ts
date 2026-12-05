import { expect, test } from 'vitest'
import { caseStudy } from './case-study.ts'
import { crossesBridge, plans } from './demo-routes.ts'
import { distance } from './geo.ts'

const { trip, readouts, bridge } = caseStudy.demo
const [van, hgv] = plans

test('both saved routes make the same trip', () => {
  for (const plan of plans) {
    // A route starts and ends on the street nearest each end of the trip.
    expect(distance(plan.route[0], trip[0].point), plan.id).toBeLessThan(60)
    expect(distance(plan.route.at(-1)!, trip[1].point), plan.id).toBeLessThan(60)
  }
})

test('the van crosses the bridge and the HGV goes the long way round', () => {
  expect(van.bridge).toBe(readouts.allowed)
  expect(hgv.bridge).toBe(readouts.avoided)
  expect(Number.parseFloat(hgv.distance)).toBeGreaterThan(Number.parseFloat(van.distance))
  expect(Number.parseInt(hgv.time)).toBeGreaterThan(Number.parseInt(van.time))
})

test('a route crosses the bridge only if it runs over it', () => {
  expect(crossesBridge(bridge.line)).toBe(true)
  // The same line 200 m to the north.
  expect(crossesBridge(bridge.line.map(([longitude, latitude]) => [longitude, latitude + 0.0018]))).toBe(false)
})
