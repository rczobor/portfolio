// Plans the case study's demo trip once for each vehicle and saves both routes as GeoJSON,
// so the site never calls a routing service. Run it again only if the trip changes:
//
//   node scripts/fetch-demo-routes.ts
//
// The routes are OpenStreetMap data (© OpenStreetMap contributors, Open Database Licence),
// planned by the public Valhalla server FOSSGIS runs. Its lorry profile keeps off roads
// whose weight limit is below the vehicle's weight, and the weight is all that differs
// between the two requests. (Mapbox's Directions API can do the same, but its terms do not
// allow its answers to be saved.)

import { writeFile } from 'node:fs/promises'
import { caseStudy } from '../src/content/case-study.ts'

const ROUTER = 'https://valhalla1.openstreetmap.de/route'
const OUTPUT = new URL('../src/content/demo-routes.json', import.meta.url)

type Answer = { trip: { summary: { length: number; time: number }; legs: { shape: string }[] } }

/** Valhalla packs a line as text: each number is the change since the one before, six decimals kept. */
function unpack(shape: string) {
  const points: number[][] = []
  let index = 0
  let latitude = 0
  let longitude = 0
  const next = () => {
    let value = 0
    let shift = 0
    let byte: number
    do {
      byte = shape.charCodeAt(index++) - 63
      value |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20)
    return value & 1 ? ~(value >> 1) : value >> 1
  }
  while (index < shape.length) {
    latitude += next()
    longitude += next()
    // Five decimal places is about a metre.
    points.push([longitude, latitude].map((value) => Number((value / 1e6).toFixed(5))))
  }
  return points
}

const { trip, vehicles } = caseStudy.demo
const features = []
for (const vehicle of vehicles) {
  const response = await fetch(ROUTER, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      locations: trip.map(({ point: [lon, lat] }) => ({ lon, lat })),
      costing: 'truck',
      costing_options: { truck: { weight: vehicle.tonnes } },
      units: 'kilometers',
    }),
  })
  if (!response.ok) throw new Error(`${vehicle.id}: the router answered ${response.status}`)
  const { trip: planned } = (await response.json()) as Answer
  features.push({
    type: 'Feature',
    properties: {
      vehicle: vehicle.id,
      metres: Math.round(planned.summary.length * 1000),
      seconds: Math.round(planned.summary.time),
    },
    geometry: { type: 'LineString', coordinates: unpack(planned.legs[0].shape) },
  })
  // The server is shared: one request a second at most.
  await new Promise((resolve) => setTimeout(resolve, 1500))
}

await writeFile(OUTPUT, `${JSON.stringify({ type: 'FeatureCollection', features })}\n`)
console.log(`Saved ${features.length} routes to ${OUTPUT.pathname}`)
