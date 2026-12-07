import type { CSSProperties } from 'react'
import { caseStudy } from '../content/case-study.ts'
import maps from '../generated/maps.json'

const [LEFT, TOP, RIGHT, BOTTOM] = maps.editor.box
const AVOID: [number, number][] = [
  [3766, 5260],
  [4066, 5170],
  [4206, 5440],
  [3996, 5630],
  [3786, 5550],
]

/** Where a point of the map falls in the frame, which shows exactly the box. */
const place = (x: number, y: number): CSSProperties => ({
  left: `${(((x - LEFT) / (RIGHT - LEFT)) * 100).toFixed(1)}%`,
  top: `${(((y - TOP) / (BOTTOM - TOP)) * 100).toFixed(1)}%`,
})

/**
 * A drawing of the map editor: an avoid area, a speed zone and a selected road with its
 * panel, on a corner of the demo's street map. The words sit over the drawing as HTML, so
 * they stay one size while the picture scales.
 */
export function EditorFigure() {
  const { figure } = caseStudy.built
  return (
    <figure className="tile editor">
      <div className="editor-frame">
        <svg
          viewBox={`${LEFT} ${TOP} ${RIGHT - LEFT} ${BOTTOM - TOP}`}
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-label="Illustration of the map editor with an avoid area, a speed zone and a selected road"
        >
          <use href="./maps/demo.svg#map" />
          <polygon className="editor-avoid" points={AVOID.map((point) => point.join(',')).join(' ')} />
          <path className="editor-zone" d={maps.editor.zone} />
          <path className="editor-selected" d={maps.editor.selected} />
        </svg>
        <p className="editor-label" style={place(3986, 5410)}>
          {figure.avoidArea}
        </p>
        <p className="editor-sign" style={place(4711, 5600)}>
          {figure.speedLimit}
        </p>
        <dl className="editor-panel">
          <dt className="editor-panel-title">{figure.panel.title}</dt>
          <dd>
            <span>{figure.panel.limit[0]}</span>
            <span>{figure.panel.limit[1]}</span>
          </dd>
          <dd className="soft">{figure.panel.status}</dd>
        </dl>
      </div>
      <figcaption>{figure.caption}</figcaption>
    </figure>
  )
}
