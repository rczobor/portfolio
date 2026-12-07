import { stops } from '../content/home.ts'
import { careerGeo as G } from '../generated/geo.ts'
import { placer, vars } from '../sheet.ts'
import { Frame, Layer, Pin, Scene } from './Iso.tsx'

const at = placer(G)
const PLACES = stops.map((stop) => at([stop.coordinates.longitude, stop.coordinates.latitude]))

/**
 * The career as three sheets of the same street, oldest at the bottom. Each sheet adds
 * the office of its years and the drive there from the one before, so the top sheet
 * holds the whole route.
 */
export function Strata() {
  return (
    <Scene className="strata" ratio={G.width / G.height} layers={stops.length}>
      <svg className="defs" width="0" height="0" aria-hidden="true">
        <defs>
          <g id="corridor">
            <path className="water" d={G.water} />
            <path className="park" d={G.parks} />
            <path className="road road--minor" d={G.minor} />
            <path className="road road--middle" d={G.middle} />
            <path className="rail" d={G.rail} />
            <path className="road road--major" d={G.major} />
          </g>
        </defs>
      </svg>
      {stops.map((stop, index) => (
        <Layer key={stop.id} index={index} name={stop.id}>
          <svg className="sheet" viewBox={`0 0 ${G.width} ${G.height}`} aria-hidden="true">
            <rect className="film film--paper" width={G.width} height={G.height} />
            <use href="#corridor" />
            {G.legs.slice(0, index).map((leg) => (
              <path key={leg} className="leg" d={leg} />
            ))}
            {PLACES.slice(0, index).map(([x, y]) => (
              <circle key={`${x} ${y}`} className="earlier" cx={x} cy={y} r="9" />
            ))}
            <circle className="here" cx={PLACES[index][0]} cy={PLACES[index][1]} r="11" />
            <Frame geo={G} />
          </svg>
          {/* A line down from each later office to the sheets below it. */}
          <Pin at={PLACES[index]} geo={G} className="flag">
            {index > 0 && <i className="flag__drop" style={vars({ '--below': index })} />}
            <span className="flag__text">
              <b>{stop.marker[0]}</b>
              <span>{stop.marker[1]}</span>
            </span>
          </Pin>
        </Layer>
      ))}
    </Scene>
  )
}
