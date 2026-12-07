import { caseStudy } from '../content/case-study.ts'
import { plans } from '../content/demo-routes.ts'
import maps from '../generated/maps.json'
import type { PageName } from '../links.ts'
import { Choice } from './Choice.tsx'
import { Link } from './Text.tsx'

const { demo } = caseStudy
const routes: Record<string, string> = maps.demo.routes

/**
 * What must always be in view: both routes whole, so the HGV's detour can be followed, and
 * room under the trip's end for the map credit in the corner.
 */
const VIEW = '1560 1040 3140 4770'

/**
 * The routing demo: one trip, planned for a van and for an HGV. Both routes are in the
 * page; the chosen vehicle's is drawn in full and its read-outs shown.
 */
export function Demo({ from, heading: Heading = 'h2' }: { from: PageName; heading?: 'h2' | 'h3' }) {
  const [[x1, y1], [x2, y2]] = maps.demo.bridge
  return (
    <>
      <div className="demo-words">
        <Heading>{demo.heading}</Heading>
        <p>{demo.text}</p>
      </div>
      <div className="map">
        <svg viewBox={VIEW} role="img" aria-label={demo.description}>
          <use href="./maps/demo.svg#map" />
          {plans.map((plan) => (
            <path key={plan.id} className="route-all" d={routes[plan.id]} />
          ))}
          {plans.map((plan) => (
            <path key={plan.id} className="route" data-route={plan.id} d={routes[plan.id]} pathLength={1} />
          ))}
          <g className="bridge">
            <line x1={x1} y1={y1} x2={x2} y2={y2} />
            <text x={(x1 + x2) / 2} y={y1 - 250} textAnchor="middle">
              {demo.bridge.name}
            </text>
            <text className="bridge-limit" x={(x1 + x2) / 2} y={y1 - 95} textAnchor="middle">
              {demo.bridge.limit}
            </text>
          </g>
          {demo.trip.map((end, index) => {
            const [x, y] = index === 0 ? maps.demo.a : maps.demo.b
            return (
              <g key={end.label} className="end" transform={`translate(${x} ${y})`}>
                <circle r="112" />
                <text textAnchor="middle" y="47">
                  {end.label}
                </text>
              </g>
            )
          })}
        </svg>
        <Link link={demo.credit} from={from} className="credit" />
      </div>
      <div className="demo-controls">
        <Choice
          name="vehicle"
          legend={demo.vehicleLabel}
          options={demo.vehicles.map((vehicle) => ({ id: vehicle.id, label: vehicle.button }))}
          chosen={demo.vehicles[0].id}
        />
        <div className="readouts">
          {plans.map((plan) => (
            <dl key={plan.id} data-vehicle={plan.id}>
              {/* Says which vehicle these are for when both sets show, which is without scripts. */}
              <div className="no-js-only">
                <dt>{demo.vehicleLabel}</dt>
                <dd>{plan.button}</dd>
              </div>
              <div>
                <dt>{demo.readouts.distance}</dt>
                <dd>{plan.distance}</dd>
              </div>
              <div>
                <dt>{demo.readouts.time}</dt>
                <dd>{plan.time}</dd>
              </div>
              <div>
                <dt>{demo.bridge.name}</dt>
                <dd>{plan.bridge}</dd>
              </div>
            </dl>
          ))}
        </div>
        {/* A script repeats the chosen vehicle's read-outs here, for a screen reader. */}
        <p className="vh" role="status" data-demo-status />
      </div>
    </>
  )
}
