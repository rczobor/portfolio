// Fetches the route between the career stops once and saves it as GeoJSON, so the site
// never calls a routing service. Run it again only if the stops move:
//
//   node scripts/fetch-route.ts
//
// The route is OpenStreetMap data (© OpenStreetMap contributors, Open Database Licence),
// routed by the public server FOSSGIS runs. The cycling profile keeps to the avenue; the
// driving one detours around one-way streets.

import { writeFile } from 'node:fs/promises'
import { stops } from '../src/content/home.ts'

const ROUTER = 'https://routing.openstreetmap.de/routed-bike/route/v1/bike'
const OUTPUT = new URL('../src/content/route.json', import.meta.url)

type Answer = { code: string; routes: { geometry: { coordinates: number[][] } }[] }

const features = []
for (const [index, to] of stops.entries()) {
  if (index === 0) continue
  const from = stops[index - 1]
  const ends = [from, to].map(({ coordinates }) => `${coordinates.longitude},${coordinates.latitude}`)
  const response = await fetch(`${ROUTER}/${ends.join(';')}?overview=full&geometries=geojson`)
  if (!response.ok) throw new Error(`${from.id} to ${to.id}: the router answered ${response.status}`)
  const answer = (await response.json()) as Answer
  if (answer.code !== 'Ok') throw new Error(`${from.id} to ${to.id}: the router answered ${answer.code}`)
  features.push({
    type: 'Feature',
    properties: { from: from.id, to: to.id },
    geometry: {
      type: 'LineString',
      // Five decimal places is about a metre.
      coordinates: answer.routes[0].geometry.coordinates.map((point) => point.map((value) => Number(value.toFixed(5)))),
    },
  })
}

await writeFile(OUTPUT, `${JSON.stringify({ type: 'FeatureCollection', features })}\n`)
console.log(`Saved ${features.length} legs to ${OUTPUT.pathname}`)
