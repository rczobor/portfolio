import { caseStudy } from '../content/case-study.ts'

const ROADS =
  'M0 90L200 110L380 80L560 120L760 90M200 110L230 250L190 340M380 80L400 200L520 280L760 300M230 250L400 200M560 120L520 280'

/** A drawing of the map editor: an avoid area, a speed zone and a selected road with its panel. */
export function EditorFigure() {
  const { figure } = caseStudy.built
  return (
    <figure className="editor">
      {/* On a phone the whole drawing would be too small to read, so `styles.css` shows
          only the part around the selected road. */}
      <div className="editor__frame">
        <svg
          viewBox="0 0 760 340"
          role="img"
          aria-label="Illustration of the map editor with an avoid area, a speed zone and a selected road"
        >
          <rect width="760" height="340" className="editor__land" />
          <path d="M0 220C120 180 200 250 320 230C440 210 520 130 760 150V340H0Z" className="editor__forest" />
          <path d={ROADS} className="editor__case" />
          <path d={ROADS} className="editor__road" />
          {/* The speed zone. */}
          <path d="M230 250L400 200" className="editor__zone" />
          <circle cx="315" cy="225" r="14" className="editor__sign" />
          <text x="315" y="229" textAnchor="middle" className="editor__limit">
            {figure.speedLimit}
          </text>
          <path d="M560 40L700 60L720 190L600 210L540 130Z" className="editor__avoid" />
          <text x="592" y="100" className="editor__mono editor__avoid-label">
            {figure.avoidArea}
          </text>
          {/* The selected road and its panel. */}
          <path d="M380 80L400 200" className="editor__selected" />
          <rect x="418" y="112" width="212" height="74" className="editor__panel" />
          <text x="432" y="134" className="editor__title">
            {figure.panel.title}
          </text>
          <text x="432" y="153" className="editor__mono">
            {figure.panel.limit[0]}
          </text>
          <text x="616" y="153" textAnchor="end" className="editor__mono">
            {figure.panel.limit[1]}
          </text>
          <text x="432" y="171" className="editor__mono editor__status">
            {figure.panel.status}
          </text>
        </svg>
      </div>
      <figcaption>{figure.caption}</figcaption>
    </figure>
  )
}
