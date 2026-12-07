import type { ReactNode } from 'react'
import { caseStudy } from '../content/case-study.ts'
import { plans } from '../content/demo-routes.ts'
import { demoGeo as G } from '../generated/geo.ts'
import { placer, type XY } from '../sheet.ts'
import { Callout, Frame, Layer, Pin, Scene } from './Iso.tsx'

const { demo, built } = caseStudy
const at = placer(G)

const ENDS = demo.trip.map(({ label, point }) => ({ label, at: at(point) }))
const [bridgeStart, bridgeEnd] = demo.bridge.line.map(at)
const BRIDGE: XY = [(bridgeStart[0] + bridgeEnd[0]) / 2, (bridgeStart[1] + bridgeEnd[1]) / 2]

// Where the drawn rules sit, in sheet units. They are an illustration, placed on real
// roads away from the two routes so they do not look like the reason for either.
const AVOID = 'M640 150L790 118L842 262L742 330L628 280Z'
const AVOID_EDGE: XY = [816, 190]
const AVOID_MIDDLE: XY = [733, 228]
const SPEED: XY = [736, 808]
const CLOSED: XY = [198, 1192]
const TURN: XY = [862, 105]
const SELECTED: XY = [795, 669]
const RATIO = G.width / G.height

/** The sheets' names, bottom to top. Each is a phrase of the case study's copy. */
export const LAYERS = [
  { id: 'base', number: '01', name: 'Base map' },
  { id: 'rules', number: '02', name: 'Rule layer' },
  { id: 'routes', number: '03', name: 'Routes' },
  { id: 'app', number: '04', name: 'Web application' },
] as const

/** Geometry both drawings of the stack share, so the map's lines are in the page once. */
export function StackDefs() {
  return (
    <svg className="defs" width="0" height="0" aria-hidden="true">
      <defs>
        <g id="demo-base">
          <path className="water" d={G.water} />
          <path className="road road--minor" d={G.minor} />
          <path className="road road--middle" d={G.middle} />
          <path className="road road--major" d={G.major} />
        </g>
        <pattern id="hatch" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line className="hatch" x1="0" y1="0" x2="0" y2="16" />
        </pattern>
      </defs>
    </svg>
  )
}

function Tag({ layer }: { layer: (typeof LAYERS)[number] }) {
  return (
    <span className="pin tag">
      <span className="tag__text">
        <span className="tag__number">{layer.number}</span> {layer.name}
      </span>
    </span>
  )
}

/** A round sign standing on a short post: a limit, or a symbol. */
function Sign({ at: point, children }: { at: XY; children: ReactNode }) {
  return (
    <Pin at={point} geo={G} className="mark">
      <span className="sign">{children}</span>
    </Pin>
  )
}

const NoEntry = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M5 10h10" />
  </svg>
)

const NoTurn = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M12.5 15.5V10a2 2 0 0 0-2-2H5M7.5 5.5L5 8l2.5 2.5M4 16L16 4" />
  </svg>
)

/**
 * The map as a stack of four sheets. `view` is how it is drawn: `exploded`, as an
 * axonometric with the sheets apart, or `flat`, from above with the sheets together.
 * The two are the same markup; only the angles and the gap differ (see iso.css).
 */
export function Stack({ view }: { view: 'exploded' | 'flat' }) {
  const { figure } = built
  const flat = view === 'flat'
  return (
    <Scene className={`stack stack--${view}`} ratio={RATIO} layers={LAYERS.length}>
      {/* The vertical lines an exploded drawing uses to show what lines up with what. */}
      {!flat &&
        [
          [0, G.height],
          [G.width, 0],
          [G.width, G.height],
        ].map(([x, y]) => (
          <Pin key={`${x} ${y}`} at={[x, y]} geo={G} className="guide">
            <i>
              <i />
            </i>
          </Pin>
        ))}

      <Layer index={0} name="base">
        <svg className="sheet" viewBox={`0 0 ${G.width} ${G.height}`} aria-hidden="true">
          <rect className="film film--paper" width={G.width} height={G.height} />
          <use href="#demo-base" />
          <Frame geo={G} />
        </svg>
        <Tag layer={LAYERS[0]} />
      </Layer>

      <Layer index={1} name="rules">
        <svg className="sheet" viewBox={`0 0 ${G.width} ${G.height}`} aria-hidden="true">
          <rect className="film" width={G.width} height={G.height} />
          <path className="avoid" d={AVOID} />
          <path className="rule" d={G.rules.speed} />
          <path className="rule" d={G.rules.limit} />
          <path className="rule rule--closed" d={G.rules.closed} />
          <path className="barrier" d="M185 1134h32M180 1238h32" />
          <Frame geo={G} />
        </svg>
        <Sign at={SPEED}>{figure.speedLimit}</Sign>
        <Sign at={BRIDGE}>{demo.bridge.limit}</Sign>
        <Sign at={CLOSED}>
          <NoEntry />
        </Sign>
        <Sign at={TURN}>
          <NoTurn />
        </Sign>
        <Pin at={AVOID_MIDDLE} geo={G} className="inplane">
          <span>{figure.avoidArea}</span>
        </Pin>
        {/* The callouts are the phrases of the sentence beside the drawing, each led to its mark. */}
        <Callout at={TURN} geo={G} side="right" drop={-0.075}>
          control turns
          <br />
          per vehicle type
        </Callout>
        <Callout at={AVOID_EDGE} geo={G} side="right" drop={0.22}>
          draw areas to avoid
        </Callout>
        <Callout at={CLOSED} geo={G} side="left" drop={-0.14}>
          close roads
        </Callout>
        <Callout at={BRIDGE} geo={G} side="left" drop={0.012}>
          change the limits
          <br />
          on a road
        </Callout>
        <Callout at={SPEED} geo={G} side="left" drop={0.13}>
          set speed zones
        </Callout>
        <Tag layer={LAYERS[1]} />
      </Layer>

      <Layer index={2} name="routes">
        <svg className="sheet" viewBox={`0 0 ${G.width} ${G.height}`} aria-hidden="true">
          <rect className="film" width={G.width} height={G.height} />
          {plans.map((plan) => (
            <path key={plan.id} className="ghost" d={G.routes[plan.id as keyof typeof G.routes]} />
          ))}
          {plans.map((plan) => (
            <path
              key={plan.id}
              className="route"
              data-vehicle={plan.id}
              pathLength="1"
              d={G.routes[plan.id as keyof typeof G.routes]}
            />
          ))}
          <Frame geo={G} />
        </svg>
        {ENDS.map((end) => (
          <Pin key={end.label} at={end.at} geo={G} className="mark">
            <span className="stop">{end.label}</span>
          </Pin>
        ))}
        <Callout at={ENDS[0].at} geo={G} side="left" drop={-0.07} className="call--data">
          {plans.map((plan) => (
            <span key={plan.id} data-only={plan.id}>
              <b>{plan.distance}</b>
              <b>{plan.time}</b>
            </span>
          ))}
        </Callout>
        <Callout at={BRIDGE} geo={G} side="left" drop={0.03} className="call--data">
          {demo.bridge.name}
          {plans.map((plan) => (
            <b key={plan.id} data-only={plan.id}>
              {plan.bridge}
            </b>
          ))}
        </Callout>
        <Tag layer={LAYERS[2]} />
      </Layer>

      <Layer index={3} name="app">
        <svg className="sheet" viewBox={`0 0 ${G.width} ${G.height}`} aria-hidden="true">
          <rect className="film" width={G.width} height={G.height} />
          <path className="selected" d={G.rules.selected} />
          <path className="handle" d="M718 732h14v14h-14zM859 593h14v14h-14z" />
          <Frame geo={G} />
        </svg>
        <Callout at={SELECTED} geo={G} side="right" drop={-0.43} className="call--panel">
          <span className="panel">
            <b>{figure.panel.title}</b>
            <span className="panel__row">
              <span>{figure.panel.limit[0]}</span>
              <span>{figure.panel.limit[1]}</span>
            </span>
            <span className="panel__status">{figure.panel.status}</span>
          </span>
        </Callout>
        <Tag layer={LAYERS[3]} />
      </Layer>
    </Scene>
  )
}
