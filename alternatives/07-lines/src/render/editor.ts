/**
 * A drawing of the map editor in the diagram's own hand: octolinear roads, a speed zone
 * marked like a line with its ring, a hatched avoid area, and a selected road with its panel.
 */
import { caseStudy } from '../content/case-study.ts'
import { esc } from './html.ts'

const ROADS = 'M0 70H640M120 0V360M120 70L330 280H640M520 0V360M0 200H120M330 0V70M520 170H640'

export function renderEditor() {
  const { figure } = caseStudy.built
  const { panel } = figure
  // On a phone the frame shows only x 200–640, y 40–330 of the drawing, around the selected
  // road, so its text stays readable (see .editor-frame in case.css).
  return `<figure class="editor">
<div class="editor-frame">
<svg viewBox="0 0 640 360" role="img" aria-label="Illustration of the map editor with an avoid area, a speed zone and a selected road" xmlns="http://www.w3.org/2000/svg">
<defs>
<pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="10" class="hatch"/></pattern>
</defs>
<rect class="ed-land" width="640" height="360"/>
<path class="ed-avoid" d="M372 98H616V170L592 194H372Z"/>
<path class="ed-road" d="${ROADS}"/>
<text class="ed-avoid-label" x="388" y="125">${esc(figure.avoidArea)}</text>
<path class="ed-zone" d="M400 280H640"/>
<g class="ed-limit"><circle cx="596" cy="280" r="17"/><text x="596" y="285" text-anchor="middle">${esc(figure.speedLimit)}</text></g>
<path class="ed-selected" d="M330 70V280"/>
<rect class="ed-handle" x="324" y="64" width="12" height="12"/>
<rect class="ed-handle" x="324" y="274" width="12" height="12"/>
<g class="ed-panel">
<rect x="348" y="206" width="216" height="64"/>
<text class="ed-panel-title" x="360" y="226">${esc(panel.title)}</text>
<text x="360" y="244">${esc(panel.limit[0])}</text>
<text x="552" y="244" text-anchor="end" class="ed-strong">${esc(panel.limit[1])}</text>
<text x="360" y="261" class="ed-muted">${esc(panel.status)}</text>
</g>
</svg>
</div>
<figcaption>${esc(figure.caption)}</figcaption>
</figure>`
}
