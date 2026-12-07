/** Draws the network as SVG markup at build time, so the diagram is there before any script. */
import { esc } from '../render/html.ts'
import { HEIGHT, VIEW_WIDTH, VIEW_X, lineById, lineLabels, lines, stations, type Line, type Pt, type Station } from './network.ts'

const CORNER = 26
const PRESENT_X = 1160
/** How long a line takes to draw, per 1000 units of its length. */
const SECONDS_PER_1000 = 0.85

const r = (n: number) => Math.round(n * 10) / 10
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]]
const len = (a: Pt) => Math.hypot(a[0], a[1])
const unit = (a: Pt): Pt => {
  const l = len(a)
  return [a[0] / l, a[1] / l]
}

/** A polyline with each bend turned into a short curve, as the classic diagrams draw them. */
export function roundedPath(points: readonly Pt[], corner = CORNER) {
  let d = `M${r(points[0][0])} ${r(points[0][1])}`
  for (let i = 1; i < points.length - 1; i++) {
    const [prev, at, next] = [points[i - 1], points[i], points[i + 1]]
    const into = unit(sub(at, prev))
    const out = unit(sub(next, at))
    const c = Math.min(corner, len(sub(at, prev)) / 2, len(sub(next, at)) / 2)
    d += `L${r(at[0] - into[0] * c)} ${r(at[1] - into[1] * c)}Q${r(at[0])} ${r(at[1])} ${r(at[0] + out[0] * c)} ${r(at[1] + out[1] * c)}`
  }
  const last = points[points.length - 1]
  return `${d}L${r(last[0])} ${r(last[1])}`
}

const pathLength = (points: readonly Pt[]) =>
  points.slice(1).reduce((sum, point, i) => sum + len(sub(point, points[i])), 0)

const duration = (line: Line) => (pathLength(line.path) / 1000) * SECONDS_PER_1000

/** How far along a polyline a point lies, as a share of its length (the point must be on it). */
function shareAlong(points: readonly Pt[], at: Pt) {
  let travelled = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    const seg = len(sub(b, a))
    const toA = len(sub(at, a))
    const toB = len(sub(b, at))
    if (Math.abs(toA + toB - seg) < 1.5) return (travelled + toA) / pathLength(points)
    travelled += seg
  }
  return 1
}

/** When the first line to reach a station gets there, so the station appears as it is drawn. */
function arrival(station: Station) {
  const times = station.lines.map((id) => {
    const line = lineById(id)
    return line.delay + duration(line) * shareAlong(line.path, station.at)
  })
  return Math.min(...times)
}

const LABEL_SIZE = 15
const SUB_SIZE = 12.5
const LINE_GAP = 18
/** Rough width of a run of text in the diagram's face, for hit areas only. */
const textWidth = (text: string, size: number) => text.length * size * 0.54

function labelBox(station: Station) {
  const { at, anchor, text, wrapped } = station.label
  const width = Math.max(...text.map((t, i) => textWidth(t, i && !wrapped ? SUB_SIZE : LABEL_SIZE)))
  const x = anchor === 'start' ? at[0] : anchor === 'end' ? at[0] - width : at[0] - width / 2
  const top = at[1] - LABEL_SIZE - 2
  const bottom = top + LINE_GAP * (text.length - 1) + LABEL_SIZE + 10
  // A label above or below its line reaches to the line, so no gap between them misses.
  const upright = station.dir && station.dir[0] === 0
  const y = upright ? Math.min(top, station.at[1]) : top
  return { x: x - 6, y, w: width + 12, h: (upright ? Math.max(bottom, station.at[1]) : bottom) - y }
}

function labelSvg(station: Station) {
  const { at, anchor, text, strong, wrapped } = station.label
  const name = strong ? 'lbl-strong' : 'lbl-name'
  const spans = text
    .map((t, i) =>
      i === 0
        ? `<tspan class="${name}">${esc(t)}</tspan>`
        : `<tspan class="${wrapped ? name : 'lbl-sub'}" x="${at[0]}" dy="${LINE_GAP}">${esc(t)}</tspan>`,
    )
    .join('')
  return `<text class="lbl" x="${at[0]}" y="${at[1]}" text-anchor="${anchor}">${spans}</text>`
}

const color = (id: string) => `var(--l-${id})`

function marker(station: Station) {
  const [x, y] = station.at
  const c = color(station.lines[0])
  switch (station.kind) {
    case 'tick': {
      const [dx, dy] = station.dir ?? [0, -1]
      return `<line class="tick" x1="${x}" y1="${y}" x2="${r(x + dx * 15)}" y2="${r(y + dy * 15)}" stroke="${c}"/>`
    }
    case 'end':
      return `<line class="end" x1="${x}" y1="${y - 14}" x2="${x}" y2="${y + 14}" stroke="${c}"/>`
    case 'ring': {
      const [x2, y2] = station.to ?? station.at
      return `<line class="ring-out" x1="${x}" y1="${y}" x2="${x2}" y2="${y2}"/><line class="ring-in" x1="${x}" y1="${y}" x2="${x2}" y2="${y2}"/>`
    }
  }
}

function stationSvg(station: Station) {
  const box = labelBox(station)
  const [x, y] = station.at
  const [x2, y2] = station.to ?? station.at
  const cx = (x + x2) / 2
  const cy = (y + y2) / 2
  const name = station.label.text.join(' ')
  return `<a class="stn stn--${station.kind}" href="#s-${station.id}" data-id="${station.id}" data-lines="${station.lines.join(' ')}" style="--c:${color(station.lines[0])};--t:${arrival(station).toFixed(2)}s" aria-label="${esc(name)}">
<rect class="hit" x="${r(box.x)}" y="${r(box.y)}" width="${r(box.w)}" height="${r(box.h)}" rx="4"/>
<circle class="hit" cx="${r(cx)}" cy="${r(cy)}" r="24"/>
<circle class="halo" cx="${r(cx)}" cy="${r(cy)}" r="19"/>
${marker(station)}
${labelSvg(station)}
</a>`
}

export function renderNetwork() {
  const paths = lines
    .map(
      (line) =>
        `<path class="line" data-line="${line.id}" d="${roundedPath(line.path)}" pathLength="1" stroke="${color(line.id)}" style="--d:${line.delay}s;--dur:${duration(line).toFixed(2)}s"/>`,
    )
    .join('\n')

  const names = lineLabels
    .map(({ line, at, text }) => {
      const spans = text
        .map((t, i) =>
          i === 0 ? `<tspan class="ll-name">${esc(t)}</tspan>` : `<tspan class="ll-sub" x="${at[0] + 12}" dy="${LINE_GAP}">${esc(t)}</tspan>`,
        )
        .join('')
      const height = LINE_GAP * (text.length - 1) + 15
      return `<g class="ll" data-line="${line}" style="--t:${(lineById(line).delay + 0.4).toFixed(2)}s"><rect x="${at[0]}" y="${at[1] - 12}" width="4" height="${height}" fill="${color(line)}"/><text x="${at[0] + 12}" y="${at[1]}">${spans}</text></g>`
    })
    .join('\n')

  return `<svg class="net" viewBox="${VIEW_X} 0 ${VIEW_WIDTH} ${HEIGHT}" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="Career diagram">
<g class="viewport">
<g class="present" aria-hidden="true"><line x1="${PRESENT_X}" y1="38" x2="${PRESENT_X}" y2="286"/><text x="${PRESENT_X}" y="22" text-anchor="middle">Present</text></g>
<g class="lines" fill="none" aria-hidden="true">
${paths}
</g>
<g class="line-labels" aria-hidden="true">
${names}
</g>
<g class="stations">
${stations.map(stationSvg).join('\n')}
</g>
</g>
</svg>`
}
