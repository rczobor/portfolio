import type { CSSProperties } from 'react'
import { caseStudy } from '../content/case-study.ts'
import { home, stops } from '../content/home.ts'
import maps from '../generated/maps.json'
import { Choice } from './Choice.tsx'
import { Link } from './Text.tsx'

/**
 * What must always be in view, in the map's metres: the three offices, their labels and
 * some street around them. The map keeps this box whole in any tile shape and shows more
 * of the city wherever the tile has room.
 */
const VIEW = '1480 770 2100 3500'

/** The Váci út corridor with the route through the three offices, and the text of the chosen one. */
export function CareerTile() {
  const { career } = maps
  const at = (id: string) => career.stops.find((stop) => stop.id === id)?.at ?? [0, 0]
  // How far along the route each office is; the stylesheet picks one by the chosen radio.
  const progress = Object.fromEntries(stops.map((stop, index) => [`--at-${stop.id}`, career.progress[index]])) as CSSProperties

  return (
    <section className="tile career" style={progress} data-seen>
      <div className="map">
        <svg viewBox={VIEW} role="img" aria-label={home.map.description}>
          <use href="./maps/career.svg#map" />
          <path className="route-all" d={career.route} />
          <path className="route" d={career.route} pathLength={1} />
          {stops.map((stop) => (
            <g key={stop.id} className="pin" data-pin={stop.id} transform={`translate(${at(stop.id).join(' ')})`}>
              <circle r="46" />
              <text x="96" y="6">
                {stop.marker[0]}
              </text>
              <text className="pin-years" x="96" y="128">
                {stop.marker[1]}
              </text>
            </g>
          ))}
        </svg>
        <Link link={caseStudy.demo.credit} from="home" className="credit" />
      </div>
      <div className="panel">
        <Choice
          name="stop"
          legend={home.map.description}
          options={stops.map((stop) => ({ id: stop.id, label: stop.button }))}
          chosen={stops[stops.length - 1].id}
        />
        <ol className="stops">
          {stops.map((stop) => (
            <li key={stop.id} data-stop={stop.id}>
              <h2>{stop.title}</h2>
              <p className="soft">{stop.years}</p>
              <p>{stop.text}</p>
              <Link link={stop.link} from="home" className="text-link" />
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
