// The three drawings: the career map, the routing demo and the illustration of the editor.
// The base maps are files written at build time (scripts/build-maps.mjs); each layer is
// pulled in with <use> and takes its colours from this page's theme. That needs no
// JavaScript, and keeps the map geometry out of the HTML.
import { Fragment, useState } from 'react'
import { caseStudy } from './content/case-study.ts'
import { home, stops } from './content/home.ts'
import { maps } from './generated/maps.ts'

const ROADS = ['r3', 'r2', 'r1', 'r0'] as const

function BaseMap({ file, width, height }: { file: 'career' | 'demo'; width: number; height: number }) {
  const layers: readonly string[] = maps[file].layers
  const layer = (id: string, className: string) => layers.includes(id) && <use href={`./maps/${file}.svg#${id}`} className={className} />
  return (
    <g className="m-base">
      <rect width={width} height={height} className="m-land" />
      {layer('parks', 'm-parks')}
      {layer('water', 'm-water')}
      {layer('buildings', 'm-buildings')}
      {layer('rail', 'm-rail')}
      {layer('tram', 'm-rail m-tram')}
      {/* Every road's edge first, then every road, so junctions join cleanly. */}
      {ROADS.map((id) => (
        <Fragment key={id}>{layer(id, `m-case m-${id}`)}</Fragment>
      ))}
      {ROADS.map((id) => (
        <Fragment key={id}>{layer(id, `m-road m-${id}`)}</Fragment>
      ))}
    </g>
  )
}

function StreetNames({ labels }: { labels: readonly { text: string; x: number; y: number; angle: number }[] }) {
  return (
    <g className="m-names">
      {labels.map((label) => (
        <text key={label.text} transform={`translate(${label.x} ${label.y}) rotate(${label.angle})`} dy="-7">
          {label.text}
        </text>
      ))}
    </g>
  )
}

function Credit() {
  const { credit } = caseStudy.demo
  return (
    <a className="map-credit" href={credit.target.href}>
      {credit.label}
    </a>
  )
}

/** The Váci út corridor with the three offices and the way between them. */
export function CareerMap() {
  const { width, height, legs, markers, labels } = maps.career
  return (
    <>
      <div className="map-crop">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={home.map.description} className="map career-map">
          <BaseMap file="career" width={width} height={height} />
          <StreetNames labels={labels} />
          {legs.map((d) => (
            <path key={d} d={d} className="route-case" />
          ))}
          {legs.map((d) => (
            <path key={d} d={d} className="route-line" />
          ))}
          {markers.map((marker, index) => {
            const [name, years] = stops[index].marker
            return (
              <g key={marker.id} transform={`translate(${marker.x} ${marker.y})`} className="marker">
                <circle r="19" />
                <text className="marker-number" dy="7">
                  {index + 1}
                </text>
                <text className="marker-name" x="34" dy="-3">
                  {name}
                </text>
                <text className="marker-years" x="34" dy="26">
                  {years}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
      <Credit />
    </>
  )
}

/** The same trip for a van and an HGV: the text and controls, then the map, as two places on the board. */
export function RoutingDemo({ panel, map }: { panel: React.CSSProperties; map: React.CSSProperties }) {
  const { demo } = caseStudy
  const { width, height, plans, ends, bridge, labels } = maps.demo
  // One saved route for each vehicle the content names.
  const routes: Record<string, string> = maps.demo.routes
  const [vehicle, setVehicle] = useState<string>(plans[0].id)
  const [[bx0, by0], [bx1, by1]] = bridge

  return (
    <>
      <div className="place prose" style={panel} id="demo" data-stop="demo" data-step>
        <h3>{demo.heading}</h3>
        <p className="detail">{demo.text}</p>
        <div className="vehicle detail needs-js" role="group" aria-label={demo.vehicleLabel}>
          <span>{demo.vehicleLabel}</span>
          {plans.map((plan) => (
            <button key={plan.id} type="button" aria-pressed={plan.id === vehicle} onClick={() => setVehicle(plan.id)}>
              {plan.button}
            </button>
          ))}
        </div>
        {/* Both plans are in the page; with JavaScript only the chosen one shows. */}
        <div className="detail" aria-live="polite">
          {plans.map((plan) => (
            <dl key={plan.id} className={plan.id === vehicle ? 'readouts' : 'readouts is-off'}>
              <div className="readouts-vehicle">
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
      </div>

      <figure className="place map-sheet" style={map} data-stop="demo" data-step>
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={demo.description} className="map demo-map">
          <BaseMap file="demo" width={width} height={height} />
          {plans.map((plan) => (
            <g key={plan.id} className={plan.id === vehicle ? `trip trip-${plan.id}` : `trip trip-${plan.id} is-off`}>
              <path d={routes[plan.id]} className="route-case" />
              <path d={routes[plan.id]} className="route-line" pathLength="1" />
            </g>
          ))}
          {/* Over the routes: a route runs along the very street a name sits on. */}
          <StreetNames labels={labels} />
          <g className={plans.find((plan) => plan.id === vehicle)?.bridge === demo.readouts.avoided ? 'bridge is-avoided' : 'bridge'}>
            <line x1={bx0} y1={by0} x2={bx1} y2={by1} />
            <g transform={`translate(${(bx0 + bx1) / 2} ${(by0 + by1) / 2 - 34})`}>
              <circle r="21" />
              <text className="bridge-limit" dy="5">
                {demo.bridge.limit}
              </text>
              <text className="bridge-name" x="30" dy="6">
                {demo.bridge.name}
              </text>
            </g>
          </g>
          {ends.map((end) => (
            <g key={end.label} transform={`translate(${end.x} ${end.y})`} className="marker">
              <circle r="15" />
              <text className="marker-number" dy="6">
                {end.label}
              </text>
            </g>
          ))}
        </svg>
        <Credit />
      </figure>
    </>
  )
}

const EDITOR_ROADS =
  'M-10 88L200 110L380 80L560 120L770 88M200 110L230 250L186 350M380 80L400 200L520 280L770 302M230 250L400 200M560 120L520 280M90 -10L120 99M300 -10L290 95M470 100L500 -10M400 200L330 350M645 105L690 296'
const EDITOR_LANES = 'M60 180L212 176M150 300L222 262M440 300L462 240M600 330L604 291M20 30L104 44M680 30L654 104'

/** A drawing of the map editor: an avoid area, a speed zone and a selected road with its panel. */
export function EditorFigure() {
  const { figure } = caseStudy.built
  return (
    <>
      <div className="editor-crop">
        <svg viewBox="0 0 760 340" role="img" aria-labelledby="editor-caption" className="editor-drawing">
          <rect width="760" height="340" className="m-land" />
          <path d="M-10 236C120 190 200 262 320 240C440 218 520 140 770 160V350H-10Z" className="m-parks" />
          <path d="M-10 318C140 290 260 330 420 318C560 308 660 330 770 316V350H-10Z" className="m-water" />
          <g strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d={EDITOR_LANES} className="m-case e-lane" />
            <path d={EDITOR_ROADS} className="m-case e-road" />
            <path d={EDITOR_LANES} className="m-road e-lane" />
            <path d={EDITOR_ROADS} className="m-road e-road" />
            {/* The speed zone. */}
            <path d="M230 250L400 200" className="e-zone" />
            {/* The selected road, with a handle at each end. */}
            <path d="M380 80L400 200" className="e-selected" />
          </g>
          <circle cx="380" cy="80" r="5.5" className="e-handle" />
          <circle cx="400" cy="200" r="5.5" className="e-handle" />
          <circle cx="315" cy="225" r="15" className="e-sign" />
          <text x="315" y="230" textAnchor="middle" className="e-sign-text">
            {figure.speedLimit}
          </text>
          <path d="M572 30L708 52L728 196L606 214L548 132Z" className="e-avoid" />
          <text x="596" y="92" className="e-avoid-text">
            {figure.avoidArea}
          </text>
          <g transform="translate(424 106)">
            <rect width="216" height="84" rx="3" className="e-panel" />
            <text x="16" y="27" className="e-panel-title">
              {figure.panel.title}
            </text>
            <line x1="16" y1="37" x2="200" y2="37" className="e-panel-rule" />
            <text x="16" y="55" className="e-panel-text">
              {figure.panel.limit[0]}
            </text>
            <text x="200" y="55" textAnchor="end" className="e-panel-text e-panel-value">
              {figure.panel.limit[1]}
            </text>
            <text x="16" y="72" className="e-panel-status">
              {figure.panel.status}
            </text>
          </g>
        </svg>
      </div>
      <figcaption id="editor-caption">{figure.caption}</figcaption>
    </>
  )
}
