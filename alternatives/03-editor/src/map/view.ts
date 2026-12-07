import { illustration } from './illustration.ts'
import type { Label, Line, Packed } from './packed.ts'
import { mapColors, type MapColors } from './palette.ts'
import { scaleToZoom, screenMatrix, toLonLat, toWorld, zoomToScale, type XY } from './project.ts'

/**
 * What the map can be asked to show: an area to fit, as `[longitude, latitude]` corners or
 * points. In the strip, where room is scarce, an area that says how many pixels `above` it
 * its tallest label needs is fitted that close.
 */
export type Target = { points: XY[]; maxZoom?: number; above?: number }

export type Scene = {
  /** The office whose marker is selected; the route is drawn solid as far as it. */
  stop: string | null
  /** Whether the editor's made-up edits are shown. */
  illustration: boolean
  vehicle: 'van' | 'hgv'
}

type Options = {
  root: HTMLElement
  canvas: HTMLCanvasElement
  /** Holds the HTML that rides on the map: any child with `data-lon` and `data-lat` is kept in place. */
  overlay: HTMLElement
  /** The scale bar: its width and text are set to a round distance. */
  scale: HTMLElement
  /** `[longitude, latitude]` of the offices, in the order they were worked at. */
  stops: { id: string; at: XY }[]
  demo: { routes: Record<Scene['vehicle'], XY[]>; bridge: XY[] }
  /** The reader moved the map and let go. */
  onMove(camera: { lat: number; lon: number; zoom: number }): void
  /** What is at the middle of the map, or under the pointer while there is one over it. */
  onReadout(lonLat: XY, zoom: number): void
}

type Region = {
  bbox: Packed['bbox']
  roads: Path2D[]
  rail: Path2D
  tram: Path2D
  water: Path2D
  parks: Path2D
  buildings: Path2D
  labels: Label[]
}

type Camera = { x: number; y: number; scale: number }

const ROAD_METRES = [16, 12, 9, 7, 4]
const ROAD_MIN_PX = [2.4, 1.8, 1.3, 0.8, 0.6]
const MAX_SCALE = zoomToScale(18)
const FONT = '"Geist Variable", system-ui, sans-serif'

const clamp = (n: number, low = 0, high = 1) => Math.min(high, Math.max(low, n))
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/** How far an anchor's content reaches from its place: left, up, right, down. */
function extent(el: HTMLElement) {
  const at = el.getBoundingClientRect()
  const box = [0, 0, 0, 0]
  for (const child of el.querySelectorAll('*')) {
    const { left, top, right, bottom, width } = child.getBoundingClientRect()
    if (width) [at.left - left, at.top - top, right - at.left, bottom - at.top].forEach((reach, i) => (box[i] = Math.max(box[i], reach)))
  }
  return box
}

function path(lines: Line[], q: number, close: boolean) {
  const out = new Path2D()
  for (const line of lines) {
    let x = 0
    let y = 0
    for (let i = 0; i < line.length; i += 2) {
      x += line[i]
      y += line[i + 1]
      if (i) out.lineTo(x / q, y / q)
      else out.moveTo(x / q, y / q)
    }
    if (close) out.closePath()
  }
  return out
}

/** Running distance along a line, for drawing it part of the way. */
function measure(points: XY[]) {
  const along = [0]
  for (let i = 1; i < points.length; i++) {
    along.push(along[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
  }
  return along
}

/** A line as far as `upTo` along it. */
function partial({ points, along }: { points: XY[]; along: number[] }, upTo: number) {
  const shown: XY[] = []
  for (let i = 0; i < points.length; i++) {
    if (along[i] <= upTo) shown.push(points[i])
    else {
      const t = (upTo - along[i - 1]) / (along[i] - along[i - 1] || 1)
      const [ax, ay] = points[i - 1]
      shown.push([ax + (points[i][0] - ax) * t, ay + (points[i][1] - ay) * t])
      break
    }
  }
  return shown
}

/**
 * The map: a canvas drawn from saved OpenStreetMap data. It paints only when something
 * changed, so a still map costs nothing.
 */
export class MapView {
  private readonly ctx: CanvasRenderingContext2D
  private readonly regions: Region[] = []
  private readonly stops: { id: string; at: XY }[]
  private readonly demoRoutes: Record<Scene['vehicle'], { points: XY[]; along: number[] }>
  private readonly bridge: XY[]
  private readonly shapes = {
    zone: illustration.speedZone.map((p) => toWorld(...p)),
    avoid: illustration.avoidArea.map((p) => toWorld(...p)),
    road: illustration.road.map((p) => toWorld(...p)),
  }
  private route: XY[][] = []
  /** The whole route as one line, for drawing it in when the map first appears. */
  private journey: { points: XY[]; along: number[] } | null = null
  private camera: Camera = { x: 0, y: 0, scale: 0.1 }
  private size = { w: 0, h: 0, dpr: 1 }
  private bearing = 0
  private interactive = true
  private colors: MapColors = mapColors.light
  private scene: Scene = { stop: null, illustration: false, vehicle: 'van' }
  /** What the camera was last asked to show. Kept until the reader moves the map, so a resize can show it again. */
  private target: Target | null = null
  private flight: { from: Camera; to: Camera; start: number; ms: number } | null = null
  private fade = { illustration: 0, route: 1, journey: 1, last: 0 }
  private frame = 0
  private pointer: XY | null = null
  private drag: { id: number; x: number; y: number; moved: boolean } | null = null
  private settle = 0
  private cut = 0
  private hatch: CanvasPattern | null = null
  private anchors: { el: HTMLElement; x: number; y: number; box?: number[] }[] = []
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)')
  private readonly observer: ResizeObserver
  private readonly stop = new AbortController()
  private readonly options: Options

  constructor(options: Options) {
    this.options = options
    const ctx = options.canvas.getContext('2d')
    if (!ctx) throw new Error('This browser cannot draw on a canvas')
    this.ctx = ctx
    this.stops = options.stops.map(({ id, at }) => ({ id, at: toWorld(...at) }))
    const line = (points: XY[]) => {
      const world = points.map((p) => toWorld(...p))
      return { points: world, along: measure(world) }
    }
    this.demoRoutes = { van: line(options.demo.routes.van), hgv: line(options.demo.routes.hgv) }
    this.bridge = options.demo.bridge.map((p) => toWorld(...p))
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(options.root)
    this.listen()
    this.resize()
    this.refreshAnchors()
    void document.fonts.ready.then(() => this.invalidate())
  }

  destroy() {
    this.observer.disconnect()
    this.stop.abort()
    cancelAnimationFrame(this.frame)
    clearTimeout(this.settle)
    clearTimeout(this.cut)
  }

  addRegion(packed: Packed) {
    this.regions.push({
      bbox: packed.bbox,
      roads: packed.roads.map((lines) => path(lines, packed.q, false)),
      rail: path(packed.rail, packed.q, false),
      tram: path(packed.tram, packed.q, false),
      water: path(packed.water, packed.q, true),
      parks: path(packed.parks, packed.q, true),
      buildings: path(packed.buildings, packed.q, true),
      labels: packed.labels,
    })
    if (packed.route.length) {
      this.route = packed.route.map((leg) => {
        const points: XY[] = []
        for (let i = 0; i < leg.length; i += 2) points.push([leg[i], leg[i + 1]])
        return points
      })
      const points = this.route.flat()
      this.journey = { points, along: measure(points) }
      // The one moment the map moves unasked: the route is drawn once, in the order the offices were worked at.
      this.fade.journey = this.still.matches ? 1 : 0
    }
    this.invalidate()
  }

  setTheme(dark: boolean) {
    this.colors = dark ? mapColors.dark : mapColors.light
    this.hatch = null
    this.invalidate()
  }

  setScene(scene: Scene) {
    if (scene.vehicle !== this.scene.vehicle) this.fade.route = this.still.matches ? 1 : 0
    this.scene = scene
    this.invalidate()
  }

  /** `bearing` is the compass direction at the top; a map that is not `interactive` leaves touch and the wheel to the page. */
  setLayout(bearing: number, interactive: boolean) {
    if (bearing === this.bearing && interactive === this.interactive) return
    this.bearing = bearing
    this.interactive = interactive
    this.camera = this.target ? this.fit(this.target) : this.bounded(this.camera)
    // The labels sit differently in each layout.
    this.refreshAnchors()
  }

  /** Call after the overlay's children change. */
  refreshAnchors() {
    this.anchors = [...this.options.overlay.querySelectorAll<HTMLElement>('[data-lon]')].map((el) => {
      const [x, y] = toWorld(Number(el.dataset.lon), Number(el.dataset.lat))
      return { el, x, y }
    })
    this.invalidate()
  }

  /** Goes to an area: flying when it is near, cutting when it is far, and at once for readers who asked for less motion. */
  show(target: Target, animate: boolean) {
    this.target = target
    const to = this.fit(target)
    clearTimeout(this.cut)
    if (!animate || this.still.matches || !this.size.w) {
      this.flight = null
      this.camera = to
    } else if (this.regionAt([to.x, to.y]) < 0 || this.regionAt([to.x, to.y]) !== this.regionAt([this.camera.x, this.camera.y])) {
      // Flying there would cross ground that was never saved: dip to nothing and come back in place.
      this.flight = null
      this.options.root.dataset.cut = ''
      this.cut = window.setTimeout(() => {
        this.camera = to
        delete this.options.root.dataset.cut
        this.invalidate()
      }, 140)
    } else {
      this.flight = { from: { ...this.camera }, to, start: performance.now(), ms: 520 }
    }
    this.invalidate()
  }

  /** Goes exactly where a link says. */
  jump(camera: { lat: number; lon: number; zoom: number }) {
    const [x, y] = toWorld(camera.lon, camera.lat)
    this.target = null
    this.flight = null
    this.camera = this.bounded({ x, y, scale: zoomToScale(camera.zoom) })
    this.invalidate()
  }

  zoomBy(factor: number) {
    this.zoomAt(this.size.w / 2, this.size.h / 2, factor)
  }

  // --- camera ---------------------------------------------------------------------------

  private matrix(camera = this.camera) {
    return screenMatrix(camera.x, camera.y, camera.scale, this.bearing, this.size.w, this.size.h)
  }

  private toScreen = (point: XY): XY => {
    const [a, b, c, d, e, f] = this.matrix()
    return [a * point[0] + c * point[1] + e, b * point[0] + d * point[1] + f]
  }

  private toMap(sx: number, sy: number): XY {
    const [a, b, , , e, f] = this.matrix()
    const s2 = a * a + b * b
    const [dx, dy] = [sx - e, sy - f]
    return [(a * dx + b * dy) / s2, (-b * dx + a * dy) / s2]
  }

  private fit(target: Target): Camera {
    const { w, h } = this.size
    const turn = (-this.bearing * Math.PI) / 180
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    // The area as the screen will see it, turned but not yet scaled.
    const turned = target.points.map((p) => {
      const [x, y] = toWorld(...p)
      return [x * cos - y * sin, x * sin + y * cos]
    })
    const xs = turned.map((p) => p[0])
    const ys = turned.map((p) => p[1])
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    // Room for what rides on the map, as [left, right, top, bottom]: first what is comfortable, then the least
    // the labels can do with. North-up they hang to the right of their markers; in the turned strip they sit
    // above and below, with the topmost office's above it.
    const tall = Math.min(72, h * (this.bearing === 0 ? 0.22 : 0.3))
    const wide = Math.min(this.bearing === 0 ? 168 : 84, w * (this.bearing === 0 ? 0.36 : 0.22))
    const [pad, least] =
      this.bearing === 0
        ? [[44, wide, tall, tall], [26, wide * 0.6, tall * 0.6, tall * 0.6]]
        : target.above
          ? [[28, 28, target.above, 20]]
          : [[wide, wide, tall, tall], [wide * 0.6, wide * 0.6, 58, 28]]
    /** The scale at which the area fits with that room around it. */
    const room = (p: number[]) => Math.min((w - p[0] - p[1]) / (x1 - x0 || 1), (h - p[2] - p[3]) / (y1 - y0 || 1))
    const unturn = (x: number, y: number): XY => [x * cos + y * sin, -x * sin + y * cos]
    let [scale, around] = [room(pad), pad]
    // Rather than show the edge of the sheet, come a little closer, as far as the labels allow.
    const sheet = this.regions[this.regionAt(unturn((x0 + x1) / 2, (y0 + y1) / 2))]
    if (sheet && least) {
      const [rx, ry] = this.reach(1)
      const cover = Math.min(room(least), Math.max((2 * rx) / (sheet.bbox[2] - sheet.bbox[0]), (2 * ry) / (sheet.bbox[3] - sheet.bbox[1])))
      if (cover > scale) [scale, around] = [cover, least]
    }
    scale = Math.min(scale, zoomToScale(target.maxZoom ?? 16.4))
    // The area sits in the middle of the room that is left, which is not the middle of the screen.
    const [x, y] = unturn((x0 + x1) / 2 + (around[1] - around[0]) / 2 / scale, (y0 + y1) / 2 + (around[3] - around[2]) / 2 / scale)
    return this.bounded({ x, y, scale })
  }

  private regionAt([x, y]: XY) {
    return this.regions.findIndex(({ bbox }) => x >= bbox[0] && x <= bbox[2] && y >= bbox[1] && y <= bbox[3])
  }

  /** How far the screen reaches from its middle at `scale`, along the map's own two axes. */
  private reach(scale: number): XY {
    const { w, h } = this.size
    const sideways = Math.abs(Math.sin((this.bearing * Math.PI) / 180)) > 0.5
    return sideways ? [h / 2 / scale, w / 2 / scale] : [w / 2 / scale, h / 2 / scale]
  }

  /**
   * Keeps the screen on saved ground: no further out than the whole of the nearest sheet,
   * and not past its edge. Where the sheet is the narrower of the two, it sits in the middle.
   */
  private bounded(camera: Camera): Camera {
    if (!this.regions.length || !this.size.w) return camera
    let sheet = this.regions[0].bbox
    let nearest = Infinity
    for (const { bbox } of this.regions) {
      const away = Math.hypot(clamp(camera.x, bbox[0], bbox[2]) - camera.x, clamp(camera.y, bbox[1], bbox[3]) - camera.y)
      if (away < nearest) [sheet, nearest] = [bbox, away]
    }
    const [x0, y0, x1, y1] = sheet
    const [rx, ry] = this.reach(1)
    const scale = clamp(camera.scale, Math.min((2 * rx) / (x1 - x0), (2 * ry) / (y1 - y0)), MAX_SCALE)
    const within = (at: number, low: number, high: number, half: number) => (high - low < 2 * half ? (low + high) / 2 : clamp(at, low + half, high - half))
    return { x: within(camera.x, x0, x1, rx / scale), y: within(camera.y, y0, y1, ry / scale), scale }
  }

  private zoomAt(sx: number, sy: number, factor: number) {
    const before = this.toMap(sx, sy)
    this.flight = null
    this.camera = this.bounded({ ...this.camera, scale: this.camera.scale * factor })
    const after = this.toMap(sx, sy)
    this.camera = this.bounded({ ...this.camera, x: this.camera.x + before[0] - after[0], y: this.camera.y + before[1] - after[1] })
    this.moved()
  }

  private panBy(dx: number, dy: number) {
    const [x0, y0] = this.toMap(0, 0)
    const [x1, y1] = this.toMap(dx, dy)
    this.flight = null
    this.camera = this.bounded({ ...this.camera, x: this.camera.x - (x1 - x0), y: this.camera.y - (y1 - y0) })
    this.moved()
  }

  /** The reader moved the map: stop following the selection, and report where they stopped. */
  private moved() {
    this.target = null
    this.invalidate()
    clearTimeout(this.settle)
    this.settle = window.setTimeout(() => {
      const [lon, lat] = toLonLat(this.camera.x, this.camera.y)
      this.options.onMove({ lat, lon, zoom: scaleToZoom(this.camera.scale) })
    }, 280)
  }

  // --- input ----------------------------------------------------------------------------

  private listen() {
    const { canvas, root } = this.options
    const { signal } = this.stop
    canvas.addEventListener(
      'pointerdown',
      (event) => {
        if (event.button !== 0 || (event.pointerType === 'touch' && !this.interactive)) return
        canvas.setPointerCapture(event.pointerId)
        this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
      },
      { signal },
    )
    canvas.addEventListener(
      'pointermove',
      (event) => {
        this.pointer = event.pointerType === 'mouse' ? [event.offsetX, event.offsetY] : null
        if (this.drag?.id === event.pointerId) {
          const [dx, dy] = [event.clientX - this.drag.x, event.clientY - this.drag.y]
          if (this.drag.moved || Math.hypot(dx, dy) > 3) {
            this.drag = { ...this.drag, x: event.clientX, y: event.clientY, moved: true }
            root.dataset.dragging = ''
            this.panBy(dx, dy)
          }
        } else this.readout()
      },
      { signal },
    )
    const release = (event: PointerEvent) => {
      if (this.drag?.id !== event.pointerId) return
      this.drag = null
      delete root.dataset.dragging
    }
    canvas.addEventListener('pointerup', release, { signal })
    canvas.addEventListener('pointercancel', release, { signal })
    canvas.addEventListener(
      'pointerleave',
      () => {
        this.pointer = null
        this.readout()
      },
      { signal },
    )
    canvas.addEventListener(
      'wheel',
      (event) => {
        // In a page that scrolls, the wheel belongs to the page unless the reader pinches.
        if (!this.interactive && !event.ctrlKey) return
        event.preventDefault()
        const step = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
        this.zoomAt(event.offsetX, event.offsetY, Math.exp(-clamp(step, -120, 120) * (event.ctrlKey ? 0.012 : 0.0028)))
      },
      { passive: false, signal },
    )
    canvas.addEventListener(
      'dblclick',
      (event) => this.zoomAt(event.offsetX, event.offsetY, 2),
      { signal },
    )
    canvas.addEventListener(
      'keydown',
      (event) => {
        const step = event.shiftKey ? 240 : 80
        const pans: Record<string, XY> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
        if (event.key in pans) this.panBy(...pans[event.key])
        else if (event.key === '+' || event.key === '=') this.zoomBy(1.5)
        else if (event.key === '-' || event.key === '_') this.zoomBy(1 / 1.5)
        else return
        event.preventDefault()
      },
      { signal },
    )
  }

  private readout() {
    const { w, h } = this.size
    const [x, y] = this.pointer ? this.toMap(...this.pointer) : this.toMap(w / 2, h / 2)
    this.options.onReadout(toLonLat(x, y), scaleToZoom(this.camera.scale))
  }

  // --- drawing --------------------------------------------------------------------------

  private resize() {
    const { root, canvas } = this.options
    const [w, h] = [root.clientWidth, root.clientHeight]
    if (!w || !h) return
    const dpr = Math.min(devicePixelRatio || 1, 2)
    this.size = { w, h, dpr }
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    this.flight = null
    this.camera = this.target ? this.fit(this.target) : this.bounded(this.camera)
    this.paint(performance.now())
  }

  private invalidate() {
    this.frame ||= requestAnimationFrame((now) => {
      this.frame = 0
      this.paint(now)
    })
  }

  private paint(now: number) {
    const { w, h, dpr } = this.size
    if (!w) return
    let moving = false
    if (this.flight) {
      const { from, to, start, ms } = this.flight
      const t = clamp((now - start) / ms)
      const e = easeInOut(t)
      this.camera = {
        x: from.x + (to.x - from.x) * e,
        y: from.y + (to.y - from.y) * e,
        scale: from.scale * (to.scale / from.scale) ** e,
      }
      if (t < 1) moving = true
      else this.flight = null
    }
    // Real time, however slow the frames are: a route never hangs half drawn on a slow machine.
    const elapsed = this.fade.last ? now - this.fade.last : 16
    const wanted = this.scene.illustration ? 1 : 0
    if (this.fade.illustration !== wanted) {
      const step = this.still.matches ? 1 : elapsed / 180
      this.fade.illustration = clamp(this.fade.illustration + (wanted ? step : -step))
      moving ||= this.fade.illustration !== wanted
    }
    if (this.fade.journey < 1) {
      this.fade.journey = clamp(this.fade.journey + elapsed / 1300)
      moving ||= this.fade.journey < 1
    }
    if (this.fade.route < 1) {
      this.fade.route = clamp(this.fade.route + elapsed / 520)
      moving ||= this.fade.route < 1
    }
    this.fade.last = moving ? now : 0

    const { ctx } = this
    const c = this.colors
    const s = this.camera.scale
    const [ma, mb, mc, md, me, mf] = this.matrix()
    const world = () => ctx.setTransform(dpr * ma, dpr * mb, dpr * mc, dpr * md, dpr * me, dpr * mf)
    const screen = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    screen()
    ctx.clearRect(0, 0, w, h)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'

    for (const region of this.regions) {
      const [x0, y0, x1, y1] = region.bbox
      const corners = [this.toScreen([x0, y0]), this.toScreen([x1, y0]), this.toScreen([x1, y1]), this.toScreen([x0, y1])]
      if (corners.every(([x]) => x < 0) || corners.every(([x]) => x > w) || corners.every(([, y]) => y < 0) || corners.every(([, y]) => y > h)) continue
      ctx.save()
      world()
      ctx.beginPath()
      ctx.rect(x0, y0, x1 - x0, y1 - y0)
      ctx.clip()
      ctx.fillStyle = c.ground
      ctx.fill()
      ctx.fillStyle = c.water
      ctx.fill(region.water)
      ctx.fillStyle = c.park
      ctx.fill(region.parks)
      // Footprints arrive as the map gets close enough to tell them apart.
      const near = clamp((s - 0.1) / 0.3)
      if (near > 0) {
        ctx.globalAlpha = near
        ctx.fillStyle = c.building
        ctx.fill(region.buildings)
        if (s > 0.7) {
          ctx.strokeStyle = c.buildingLine
          ctx.lineWidth = 1 / s
          ctx.stroke(region.buildings)
        }
        ctx.globalAlpha = 1
      }
      ctx.strokeStyle = c.rail
      ctx.globalAlpha = 0.7
      ctx.lineWidth = 1 / s
      ctx.stroke(region.tram)
      ctx.globalAlpha = 1
      ctx.lineWidth = 2.2 / s
      ctx.stroke(region.rail)
      ctx.strokeStyle = c.ground
      ctx.lineWidth = 1 / s
      ctx.setLineDash([6 / s, 6 / s])
      ctx.lineCap = 'butt'
      ctx.stroke(region.rail)
      ctx.setLineDash([])
      ctx.lineCap = 'round'
      const widths = ROAD_METRES.map((metres, i) => Math.max(ROAD_MIN_PX[i], metres * s))
      const minor = clamp((s - 0.07) / 0.1)
      ctx.strokeStyle = c.casing
      for (let i = 4; i >= 0; i--) {
        if (widths[i] < 2.2) continue
        ctx.globalAlpha = i > 2 ? minor : 1
        ctx.lineWidth = (widths[i] + 2) / s
        ctx.stroke(region.roads[i])
      }
      for (let i = 4; i >= 0; i--) {
        ctx.globalAlpha = i > 2 ? minor : 1
        ctx.strokeStyle = i < 2 ? c.roadMajor : c.road
        ctx.lineWidth = widths[i] / s
        ctx.stroke(region.roads[i])
      }
      ctx.globalAlpha = 1
      ctx.restore()
      screen()
      this.names(region.labels, widths)
      // The edge of the saved ground, drawn as the edge of a sheet.
      ctx.beginPath()
      corners.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.closePath()
      ctx.strokeStyle = c.frame
      ctx.lineWidth = 1
      ctx.stroke()
    }

    this.careerRoute()
    if (this.fade.illustration > 0) this.edits(this.fade.illustration)
    this.demoTrip()
    this.place()
    this.bar()
    if (!this.pointer) this.readout()
    if (moving) this.invalidate()
  }

  private trace(points: XY[], close = false) {
    const { ctx } = this
    ctx.beginPath()
    points.forEach((point, i) => {
      const [x, y] = this.toScreen(point)
      if (i) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    })
    if (close) ctx.closePath()
  }

  private names(labels: Label[], widths: number[]) {
    const s = this.camera.scale
    if (s < 0.2) return
    const { ctx } = this
    const { w, h } = this.size
    const turn = (-this.bearing * Math.PI) / 180
    const placed: { x: number; y: number; r: number; name: string }[] = []
    ctx.font = `500 11px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 3
    ctx.fillStyle = this.colors.label
    for (const [name, wx, wy, angle, roadClass] of labels) {
      if (roadClass === 2 && s < 0.45) continue
      if (roadClass === 1 && s < 0.26) continue
      const [x, y] = this.toScreen([wx, wy])
      if (x < 30 || y < 16 || x > w - 30 || y > h - 16) continue
      const r = ctx.measureText(name).width / 2 + 8
      // A street has many stretches: one name per screenful is enough.
      if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < (p.name === name ? 380 : p.r + r))) continue
      placed.push({ x, y, r, name })
      let a = angle + turn
      // Never upside down.
      while (a > Math.PI / 2) a -= Math.PI
      while (a < -Math.PI / 2) a += Math.PI
      // A name sits on its street: once the street is wider than the letters, the halo is the street's colour.
      ctx.strokeStyle = widths[roadClass] < 13 ? this.colors.halo : roadClass < 2 ? this.colors.roadMajor : this.colors.road
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(a)
      ctx.strokeText(name, 0, 0)
      ctx.fillText(name, 0, 0)
      ctx.restore()
    }
  }

  private careerRoute() {
    if (!this.journey) return
    const { ctx } = this
    const c = this.colors
    if (this.fade.journey < 1) {
      const { along } = this.journey
      this.trace(partial(this.journey, along[along.length - 1] * easeInOut(this.fade.journey)))
      ctx.strokeStyle = c.halo
      ctx.lineWidth = 6.5
      ctx.stroke()
      ctx.strokeStyle = c.route
      ctx.lineWidth = 3.5
      ctx.stroke()
      return
    }
    // Leg n leads to stop n + 1. Up to the selected office the route is solid; beyond it, still to come.
    const reached = this.scene.stop ? this.stops.findIndex((stop) => stop.id === this.scene.stop) : this.stops.length - 1
    const order = this.route.map((leg, i) => ({ leg, ahead: i >= reached })).sort((a, b) => Number(b.ahead) - Number(a.ahead))
    for (const { leg, ahead } of order) {
      this.trace(leg)
      ctx.strokeStyle = c.halo
      ctx.lineWidth = 6.5
      ctx.stroke()
      ctx.strokeStyle = c.route
      ctx.lineWidth = ahead ? 2 : 3.5
      ctx.globalAlpha = ahead ? 0.55 : 1
      ctx.setLineDash(ahead ? [1, 6] : [])
      ctx.stroke()
      ctx.setLineDash([])
      ctx.globalAlpha = 1
    }
  }

  private handles(points: XY[], colour: string) {
    const { ctx } = this
    ctx.fillStyle = this.colors.handle
    ctx.strokeStyle = colour
    ctx.lineWidth = 1.5
    for (const point of points) {
      const [x, y] = this.toScreen(point)
      ctx.beginPath()
      ctx.rect(Math.round(x) - 3.5, Math.round(y) - 3.5, 7, 7)
      ctx.fill()
      ctx.stroke()
    }
  }

  /** The made-up edits: a speed zone, an area to avoid and a selected road, drawn as an editor would show them. */
  private edits(alpha: number) {
    const { ctx } = this
    const c = this.colors
    ctx.globalAlpha = alpha
    this.trace(this.shapes.zone, true)
    ctx.fillStyle = c.zone
    ctx.globalAlpha = alpha * 0.09
    ctx.fill()
    ctx.globalAlpha = alpha
    ctx.strokeStyle = c.zone
    ctx.lineWidth = 1.5
    ctx.setLineDash([6, 5])
    ctx.stroke()
    ctx.setLineDash([])

    this.hatch ??= this.hatching(c.avoid)
    this.trace(this.shapes.avoid, true)
    if (this.hatch) {
      ctx.fillStyle = this.hatch
      ctx.fill()
    }
    ctx.strokeStyle = c.avoid
    ctx.lineWidth = 1.5
    ctx.stroke()
    this.handles(this.shapes.avoid, c.avoid)

    this.trace(this.shapes.road)
    ctx.strokeStyle = c.select
    ctx.globalAlpha = alpha * 0.25
    ctx.lineWidth = Math.max(12, ROAD_METRES[3] * this.camera.scale + 8)
    ctx.stroke()
    ctx.globalAlpha = alpha
    ctx.lineWidth = 3
    ctx.stroke()
    this.handles(this.shapes.road, c.select)
    ctx.globalAlpha = 1
  }

  private hatching(colour: string) {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 16
    const pen = tile.getContext('2d')
    if (!pen) return null
    pen.strokeStyle = colour
    pen.globalAlpha = 0.5
    pen.lineWidth = 2
    pen.lineCap = 'square'
    for (const offset of [-16, 0, 16]) {
      pen.beginPath()
      pen.moveTo(offset, 16)
      pen.lineTo(offset + 16, 0)
      pen.stroke()
    }
    const pattern = this.ctx.createPattern(tile, 'repeat')
    // The tile is drawn at twice the size so the lines stay sharp on dense screens.
    pattern?.setTransform(new DOMMatrix().scale(0.5))
    return pattern
  }

  private demoTrip() {
    const { ctx } = this
    const c = this.colors
    const active = this.demoRoutes[this.scene.vehicle]
    const other = this.demoRoutes[this.scene.vehicle === 'van' ? 'hgv' : 'van']
    // The other vehicle's way stays as a faint dotted line, so the difference can be seen.
    this.trace(other.points)
    ctx.strokeStyle = c.muted
    ctx.lineWidth = 2
    ctx.setLineDash([1, 6])
    ctx.stroke()
    ctx.setLineDash([])

    this.trace(this.bridge)
    ctx.strokeStyle = c.limit
    ctx.lineCap = 'butt'
    // Wider than a route, so the limit still shows when a route crosses it.
    ctx.lineWidth = Math.max(14, ROAD_METRES[1] * this.camera.scale + 9)
    ctx.stroke()
    ctx.lineCap = 'round'

    // The chosen vehicle's route is drawn from its start, as far as the animation has got.
    this.trace(partial(active, active.along[active.along.length - 1] * easeInOut(this.fade.route)))
    ctx.strokeStyle = c.halo
    ctx.lineWidth = 7
    ctx.stroke()
    ctx.strokeStyle = c.route
    ctx.lineWidth = 3.5
    ctx.stroke()
  }

  /** Moves the HTML that rides on the map. */
  private place() {
    const { w, h } = this.size
    for (const anchor of this.anchors) {
      const [sx, sy] = this.toScreen([anchor.x, anchor.y])
      // A panel's edge may cut a label. The strip is too small for that: there a label shows whole or not at all.
      const [l, t, r, b] = this.interactive ? [-20, -20, -20, -20] : (anchor.box ??= extent(anchor.el))
      const inside = sx > l && sy > t && sx < w - r && sy < h - b
      anchor.el.style.visibility = inside ? '' : 'hidden'
      if (inside) anchor.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`
    }
  }

  private bar() {
    const s = this.camera.scale
    const metres = [20, 50, 100, 200, 500, 1000, 2000, 5000].find((m) => m * s >= 56) ?? 5000
    const { scale } = this.options
    scale.style.width = `${Math.round(metres * s)}px`
    scale.textContent = metres >= 1000 ? `${metres / 1000} km` : `${metres} m`
  }
}
