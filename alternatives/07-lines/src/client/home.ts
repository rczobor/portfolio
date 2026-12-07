import '../styles/base.css'
import '../styles/home.css'
import data from 'virtual:diagram'
import type { ClientStation } from '../diagram/client-data.ts'
import type { LineId } from '../diagram/network.ts'
import { initTheme } from './theme.ts'

const { order, stations, view } = data

initTheme()

const frame = document.getElementById('frame')
const panel = document.getElementById('panel')
const svg = frame?.querySelector<SVGSVGElement>('svg.net')
const viewport = svg?.querySelector<SVGGElement>('.viewport')

if (frame && panel && svg && viewport) initDiagram(frame, panel, svg, viewport)

function initDiagram(frame: HTMLElement, panel: HTMLElement, svg: SVGSVGElement, viewport: SVGGElement) {
  const byId = new Map(stations.map((s) => [s.id, s]))
  const elements = new Map<string, SVGAElement>()
  for (const el of svg.querySelectorAll<SVGAElement>('a.stn')) {
    const id = el.dataset.id
    if (!id) continue
    elements.set(id, el)
    el.setAttribute('tabindex', '-1')
    // The panel's text is the station's description for screen readers.
    el.setAttribute('aria-describedby', 'panel-title panel-body')
  }

  let active = data.start
  let line: LineId = byId.get(active)?.lines[0] ?? 'tesco'

  function select(id: string, options: { focus?: boolean } = {}) {
    const station = byId.get(id)
    const el = elements.get(id)
    if (!station || !el) return
    if (!station.lines.includes(line)) line = station.lines[0]
    elements.get(active)?.classList.remove('is-active')
    elements.get(active)?.setAttribute('tabindex', '-1')
    active = id
    el.classList.add('is-active')
    el.setAttribute('tabindex', '0')
    panel.style.setProperty('--c', `var(--l-${station.lines.includes(line) ? line : station.lines[0]})`)
    panel.innerHTML = station.panel
    svg.dataset.line = line
    if (options.focus) {
      el.focus({ preventScroll: true })
      keepInView(station)
      reveal()
    }
  }

  /** After a click or a key, bring the panel on screen if the window is too short to show it. */
  const reveal = () => panel.scrollIntoView({ block: 'nearest' })

  select(active)

  // The "Present" rule is the last thing to appear: after it the drawing stays drawn.
  svg.addEventListener('animationend', (event) => {
    if ((event.target as Element).classList.contains('present')) svg.classList.add('is-drawn')
  })

  for (const [id, el] of elements) {
    el.addEventListener('focus', () => select(id))
    el.addEventListener('click', (event) => {
      // With scripts the station opens in the panel; without them its link leads to the
      // same text in the document below.
      event.preventDefault()
      if (dragged) return
      select(id)
      reveal()
    })
  }

  /** The next station along the current line, crossing to a continuing line at its end. */
  function step(direction: 1 | -1) {
    const station = byId.get(active)
    if (!station) return
    const along = order[line]
    const index = along.indexOf(active)
    const next = along[index + direction]
    if (next) return select(next, { focus: true })
    // At the end of a line, carry on along a line that continues from this station.
    const onward = station.lines.find((id) => {
      if (id === line) return false
      const i = order[id].indexOf(active)
      return direction === 1 ? i < order[id].length - 1 : i > 0
    })
    if (!onward) return
    line = onward
    const i = order[onward].indexOf(active)
    select(order[onward][i + direction], { focus: true })
  }

  const KEY_VECTORS: Record<string, readonly [number, number]> = {
    ArrowRight: [1, 0],
    ArrowLeft: [-1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  }

  /**
   * Follows the drawing: of the neighbouring stations on every line through this one, go to
   * the one lying most nearly in the arrow's direction. So at 2019, → takes the clinics line
   * and ↓ takes BlackRock. Where no line runs that way, → goes on in time and ← back.
   */
  function move(key: string) {
    const station = byId.get(active)
    const [kx, ky] = KEY_VECTORS[key]
    if (!station) return
    let best: { id: string; line: LineId; score: number } | null = null
    for (const id of station.lines) {
      const along = order[id]
      const index = along.indexOf(active)
      for (const neighbour of [along[index - 1], along[index + 1]]) {
        const other = neighbour ? byId.get(neighbour) : undefined
        if (!other) continue
        const dx = other.at[0] - station.at[0]
        const dy = other.at[1] - station.at[1]
        const score = (dx * kx + dy * ky) / Math.hypot(dx, dy)
        if (score < 0.3) continue
        if (!best || score > best.score + 1e-6 || (Math.abs(score - best.score) < 1e-6 && id === line)) {
          best = { id: other.id, line: id, score }
        }
      }
    }
    if (best) {
      line = best.line
      select(best.id, { focus: true })
    } else if (key === 'ArrowRight') step(1)
    else if (key === 'ArrowLeft') step(-1)
  }

  svg.addEventListener('keydown', (event) => {
    if (event.key in KEY_VECTORS) move(event.key)
    else if (event.key === 'Home') select(order[line][0], { focus: true })
    else if (event.key === 'End') select(order[line][order[line].length - 1], { focus: true })
    else return
    event.preventDefault()
    svg.classList.add('is-walking')
  })
  svg.addEventListener('pointermove', (event) => {
    svg.classList.remove('is-walking')
    // Hovering picks a station only when the pointer itself moves, not when the page
    // scrolls a station under a pointer at rest.
    if (event.pointerType !== 'mouse' || panning) return
    const id = (event.target as Element).closest<SVGAElement>('a.stn')?.dataset.id
    if (id && id !== active) select(id)
  })

  // Pan and zoom. The drawing is scaled inside its frame; the page itself never scrolls
  // sideways, and the wheel zooms only with Ctrl or ⌘ held (as a trackpad pinch sends).
  let k = 1
  let x = 0
  let y = 0
  let panning = false
  let dragged = false
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  // The drawing fills its grid from LEFT to RIGHT and down to HEIGHT; zoomed, it may be
  // moved only so far that no edge of it comes away from the frame's.
  const LEFT = view.x
  const RIGHT = view.x + view.width
  const CENTRE = (LEFT + RIGHT) / 2
  const HEIGHT = view.height
  const unitsPerPixel = () => view.width / frame.clientWidth

  function apply(animate = false) {
    k = Math.min(3, Math.max(1, k))
    x = Math.min(LEFT * (1 - k), Math.max(RIGHT * (1 - k), x))
    y = Math.min(0, Math.max(HEIGHT - HEIGHT * k, y))
    viewport.style.transition = animate && !reduced.matches ? 'transform 260ms cubic-bezier(0.77, 0, 0.175, 1)' : 'none'
    viewport.style.transform = `translate(${x}px, ${y}px) scale(${k})`
    frame.classList.toggle('is-zoomed', k > 1.001)
  }

  /** Zooms by `factor` about a point given in the drawing's own units. */
  function zoomAt(factor: number, cx: number, cy: number, animate: boolean) {
    const next = Math.min(3, Math.max(1, k * factor))
    x = cx - ((cx - x) * next) / k
    y = cy - ((cy - y) * next) / k
    k = next
    apply(animate)
  }

  function keepInView(station: ClientStation) {
    if (k === 1) return
    const [sx, sy] = station.at
    const px = sx * k + x
    const py = sy * k + y
    const margin = 80
    if (px < LEFT + margin || px > RIGHT - margin || py < margin || py > HEIGHT - margin) {
      x = CENTRE - sx * k
      y = HEIGHT / 2 - sy * k
      apply(true)
    }
  }

  for (const button of frame.querySelectorAll<HTMLButtonElement>('[data-zoom]')) {
    button.addEventListener('click', () => {
      const kind = button.dataset.zoom
      if (kind === 'reset') {
        k = 1
        x = 0
        y = 0
        apply(true)
      } else zoomAt(kind === 'in' ? 1.5 : 1 / 1.5, CENTRE, HEIGHT / 2, true)
    })
  }

  frame.addEventListener(
    'wheel',
    (event) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      const box = frame.getBoundingClientRect()
      const scale = unitsPerPixel()
      zoomAt(Math.exp(-event.deltaY * 0.01), LEFT + (event.clientX - box.left) * scale, (event.clientY - box.top) * scale, false)
    },
    { passive: false },
  )

  let start: { px: number; py: number; x: number; y: number; id: number } | null = null
  frame.addEventListener('pointerdown', (event) => {
    if (k <= 1.001 || event.button !== 0 || (event.target as Element).closest('.panel, .zoom')) return
    start = { px: event.clientX, py: event.clientY, x, y, id: event.pointerId }
    dragged = false
  })
  frame.addEventListener('pointermove', (event) => {
    if (!start || event.pointerId !== start.id) return
    const dx = event.clientX - start.px
    const dy = event.clientY - start.py
    if (!dragged && Math.hypot(dx, dy) < 5) return
    if (!dragged) {
      dragged = true
      panning = true
      frame.setPointerCapture(event.pointerId)
      frame.classList.add('is-panning')
    }
    const scale = unitsPerPixel()
    x = start.x + dx * scale
    y = start.y + dy * scale
    apply()
  })
  const end = () => {
    start = null
    panning = false
    frame.classList.remove('is-panning')
    // Let the click that ends a drag pass without picking a station.
    setTimeout(() => (dragged = false), 0)
  }
  frame.addEventListener('pointerup', end)
  frame.addEventListener('pointercancel', end)
}
