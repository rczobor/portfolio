import { caseStudy } from '../content/case-study.ts'

const ROADS =
  'M0 90L200 110L380 80L560 120L760 90M200 110L230 250L190 340M380 80L400 200L520 280L760 300M230 250L400 200M560 120L520 280'

const SMALL = 'font-stretch-condensed text-xs font-semibold'

/**
 * A drawing of the map editor: an avoid area, a speed zone and a selected road with its panel.
 * Grey as the site's maps are, with what a rule forbids in red.
 */
export function EditorFigure() {
  const { figure } = caseStudy.built
  return (
    <figure>
      {/* On a phone the whole drawing would be too small to read, so the frame shows only
          the part from x 296 to 666 and y 60 to 310, around the selected road. */}
      <div className="overflow-hidden bg-map max-sm:aspect-[37/25]">
        <svg
          viewBox="0 0 760 340"
          role="img"
          aria-label="Illustration of the map editor with an avoid area, a speed zone and a selected road"
          className="block h-auto w-full font-sans max-sm:-mt-[16.2%] max-sm:-ml-[80%] max-sm:w-[205.4%] max-sm:max-w-none"
        >
                    <path d="M0 220C120 180 200 250 320 230C440 210 520 130 760 150V340H0Z" className="fill-map-area" />
          <g className="fill-none" strokeLinecap="round" strokeLinejoin="round">
            <path d={ROADS} className="stroke-map-road-case stroke-[9]" />
            <path d={ROADS} className="stroke-map-road stroke-[6]" />
            {/* The speed zone. */}
            <path d="M230 250L400 200" className="stroke-accent stroke-[6]" />
          </g>
          <circle cx="315" cy="225" r="14" className="fill-ground stroke-limit stroke-[3]" />
          <text x="315" y="229" textAnchor="middle" className="fill-ink text-[11px] font-bold">
            {figure.speedLimit}
          </text>
          <path
            d="M560 40L700 60L720 190L600 210L540 130Z"
            strokeDasharray="6 5"
            className="fill-limit/15 stroke-limit stroke-2"
          />
          <text x="592" y="100" className={`fill-ink ${SMALL}`}>
            {figure.avoidArea}
          </text>
          {/* The selected road and its panel. */}
          <path d="M380 80L400 200" strokeLinecap="round" className="fill-none stroke-ink stroke-[6]" />
          <rect x="418" y="112" width="212" height="74" className="fill-ground" />
          <text x="432" y="134" className="fill-ink font-stretch-expanded text-xs font-bold">
            {figure.panel.title}
          </text>
          <text x="432" y="153" className={`fill-ink ${SMALL}`}>
            {figure.panel.limit[0]}
          </text>
          <text x="616" y="153" textAnchor="end" className={`fill-ink ${SMALL}`}>
            {figure.panel.limit[1]}
          </text>
          <text x="432" y="171" className={`fill-muted ${SMALL}`}>
            {figure.panel.status}
          </text>
        </svg>
      </div>
      <figcaption className="mt-2.5 font-stretch-condensed text-base font-semibold text-muted">{figure.caption}</figcaption>
    </figure>
  )
}
