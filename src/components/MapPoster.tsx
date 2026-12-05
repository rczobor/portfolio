import { home, stops } from '../content/home.ts'

// Where each stop sits in the drawing, in order, and where its label goes.
const MARKERS = [
  { x: 448, y: 264, label: { x: 468, y: 262 } },
  { x: 110, y: 440, label: { x: 132, y: 452 } },
  { x: 650, y: 110, label: { x: 670, y: 124 } },
]

// The route to each stop from the one before it. It doubles back along the avenue, so each
// leg keeps to its own side of the road.
const LEGS = ['M448 264L432 239L108 437L110 440', 'M110 440L112 443L652 113L650 110']

const SIDE_STREETS =
  'M283 334L205 206M283 334L345 436M175 400L140 343M175 400L215 466M364 285L330 229M364 285L412 364M434 242L448 264L470 300M520 190L490 141M520 190L566 265M596 143L572 104M596 143L640 215M215 466L412 364L566 265L640 215L740 170M205 206L150 116'
const AVENUE = 'M20 495L740 55'

const MONO = 'font-mono text-[11px] font-medium'

/**
 * A drawn map of the three stops along Váci út, with the route drawn as far as the selected
 * stop. `firstLoad` plays the two legs one after the other. It is also what the live map
 * fades in over, and what stays if that map cannot load.
 */
export function MapPoster({ selected, firstLoad, hidden }: { selected: number; firstLoad: boolean; hidden: boolean }) {
  const { labels, description } = home.map
  return (
    <svg
      viewBox="0 0 760 520"
      role="img"
      aria-label={description}
      // Once the live map covers the drawing, only the map is announced.
      aria-hidden={hidden}
      className="block h-auto w-full font-sans"
    >
      <rect width="760" height="520" className="fill-map-land" />
      <path d="M-80 388C140 250 420 90 660 -70" className="fill-none stroke-map-water stroke-[86]" />
      <path d="M0 60L70 0H0Z" className="fill-map-forest" />
      <path d="M560 520L610 430L760 380V520Z" className="fill-map-forest" />
      <g className="fill-none stroke-map-contour">
        <ellipse cx="20" cy="40" rx="120" ry="70" transform="rotate(-31 20 40)" />
        <ellipse cx="20" cy="40" rx="80" ry="42" transform="rotate(-31 20 40)" />
      </g>
      <g className="fill-none" strokeLinecap="round" strokeLinejoin="round">
        <path d={SIDE_STREETS} className="stroke-map-road-case stroke-[6]" />
        <path d={SIDE_STREETS} className="stroke-map-road stroke-[3.5]" />
        <path d={AVENUE} className="stroke-map-road-case stroke-[13]" />
        <path d={AVENUE} className="stroke-map-road stroke-[10]" />
      </g>
      {LEGS.map((d, index) => (
        <path
          key={d}
          d={d}
          pathLength="1"
          className={`route-leg ${selected > index ? 'on' : ''} ${firstLoad && index > 0 ? 'late' : ''}`}
        />
      ))}
      <text transform="translate(250 150) rotate(-31)" className="fill-map-blue text-[13px] font-medium italic">
        {labels.river}
      </text>
      <text transform="translate(190 226) rotate(58)" className="fill-muted font-mono text-[10px] font-medium">
        {labels.bridge}
      </text>
      <text transform="translate(238 380) rotate(-31)" className="fill-muted text-[11px] font-semibold">
        {labels.avenue}
      </text>
      {stops.map((stop, index) => {
        const { x, y, label } = MARKERS[index]
        return (
          <g key={stop.id}>
            <circle cx={x} cy={y} r="12" className={index === selected ? 'fill-accent' : 'fill-ink'} />
            <text
              x={x}
              y={y + 4}
              textAnchor="middle"
              className={`text-[11px] font-bold ${index === selected ? 'fill-on-accent' : 'fill-ground'}`}
            >
              {index + 1}
            </text>
            <text x={label.x} y={label.y} className={`fill-ink ${MONO}`}>
              {stop.marker[0]}
            </text>
            <text x={label.x} y={label.y + 15} className={`fill-muted ${MONO}`}>
              {stop.marker[1]}
            </text>
          </g>
        )
      })}
      <g transform="translate(716 472)" aria-hidden="true">
        <path d="M0 14L13 0" className="fill-none stroke-ink stroke-[1.5]" />
        <path d="M13 0L5.6 2.7L10.8 7.5Z" className="fill-ink" />
        <text x="16" y="-3" className="fill-ink text-[10px] font-semibold">
          N
        </text>
      </g>
    </svg>
  )
}
