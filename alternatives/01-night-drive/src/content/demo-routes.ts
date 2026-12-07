import { caseStudy } from './case-study.ts'
import routes from './demo-routes.json' with { type: 'json' }
import { distanceToPath, type Point } from './geo.ts'

const { bridge, readouts, vehicles } = caseStudy.demo

const [start, end] = bridge.line
const BRIDGE_MIDDLE = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2]

/** Whether a route goes over the bridge. Its middle is over water, where no other road is near. */
export const crossesBridge = (route: Point[]) => distanceToPath(BRIDGE_MIDDLE, route) < 15

/**
 * The demo trip as planned for each vehicle, with its read-outs worked out from the route.
 * The routes are saved in the repository by `scripts/fetch-demo-routes.ts`, so the site
 * never calls a routing service.
 */
export const plans = vehicles.map((vehicle) => {
  const feature = routes.features.find(({ properties }) => properties.vehicle === vehicle.id)
  if (!feature) throw new Error(`No saved route for ${vehicle.id}: run scripts/fetch-demo-routes.ts`)
  const route = feature.geometry.coordinates
  return {
    ...vehicle,
    route,
    distance: `${(feature.properties.metres / 1000).toFixed(1)} km`,
    time: `${Math.round(feature.properties.seconds / 60)} min`,
    bridge: crossesBridge(route) ? readouts.allowed : readouts.avoided,
  }
})

/** The corners of the smallest box around both routes: south-west, then north-east. */
export const bounds = (() => {
  const points = plans.flatMap((plan) => plan.route)
  const longitudes = points.map((point) => point[0])
  const latitudes = points.map((point) => point[1])
  return [
    [Math.min(...longitudes), Math.min(...latitudes)],
    [Math.max(...longitudes), Math.max(...latitudes)],
  ] satisfies [[number, number], [number, number]]
})()
