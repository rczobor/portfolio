import { expect, test } from 'vitest'
import { caseStudyTargets } from './case-study.ts'
import { homeTargets, stops } from './home.ts'
import { site, type Target } from './site.ts'

const targets: Target[] = [
  ...site.nav.map((link) => link.target),
  site.cv.target,
  site.notFound.link.target,
  ...homeTargets,
  ...caseStudyTargets,
]

test('every outside link is a full https address, and every file link starts at the root', () => {
  const addresses = targets.flatMap((target) => ('href' in target ? [target.href] : []))
  expect(addresses.length).toBeGreaterThan(0)
  for (const address of addresses) {
    if (address.startsWith('/')) continue
    expect(new URL(address).protocol, address).toBe('https:')
  }
})

test('the stops are in order of time and each has a place on the map', () => {
  const startYears = stops.map((stop) => Number.parseInt(stop.years))
  expect(startYears).toEqual(startYears.toSorted((a, b) => a - b))

  for (const stop of stops) {
    // All three are in the north of Budapest.
    expect(stop.coordinates.latitude, stop.id).toBeGreaterThan(47.5)
    expect(stop.coordinates.latitude, stop.id).toBeLessThan(47.6)
    expect(stop.coordinates.longitude, stop.id).toBeGreaterThan(19)
    expect(stop.coordinates.longitude, stop.id).toBeLessThan(19.1)
  }
  expect(new Set(stops.map((stop) => stop.id)).size).toBe(stops.length)
})
