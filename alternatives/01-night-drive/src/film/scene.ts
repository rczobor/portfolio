// The avenue in three.js. This file is loaded after first paint, with the city data.
//
// Nothing here runs on a clock: a frame is drawn when the page scrolls, the window
// changes or the theme changes, and for the moment afterwards while the camera settles.
// Left alone, or off screen, or in a hidden tab, it draws nothing.
import {
  AdditiveBlending,
  Color,
  CustomBlending,
  DoubleSide,
  Mesh,
  MinEquation,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  type IUniform,
} from 'three'
import { readCity } from '../city/format.ts'
import type { Theme } from '../theme.ts'
import * as build from './geometry.ts'
import { DAY, KINDS, NIGHT } from './palette.ts'
import * as shaders from './shaders.ts'
import { OPENING, UPRIGHT_OPENING, driven, mix, openingLeft, shotAt, type Shot } from './camera.ts'

export type SceneOptions = {
  canvas: HTMLCanvasElement
  /** The canvas's WebGL 2 context, made by the caller so a browser without one never loads this file. */
  context: WebGL2RenderingContext
  /** A phone draws only the buildings near the route. */
  phone: boolean
  /** The element the canvas fills; its size is the size of the picture. */
  stage: HTMLElement
  /** One label per stop, moved to sit at the top of that stop's marker. */
  markers: HTMLElement[]
  /** The title cards and the ticks: the words the picture keeps clear of. */
  cards: HTMLElement[]
  ticks: HTMLElement
  cityUrl: string
  theme: Theme
  /** Where the film is, kept up to date by the caller: screens scrolled, the card showing (-1 for none), and whether to cut instead of move. */
  state: { readonly progress: number; readonly card: number; readonly cuts: boolean }
  onFirstFrame: () => void
}

/** A rectangle on the stage: left, top, right, bottom. */
type Box = [number, number, number, number]

const radians = (degrees: number) => (degrees * Math.PI) / 180
const approach = (from: number, to: number, share: number) => (Math.abs(to - from) < 1e-4 ? to : from + (to - from) * share)
/** Every stop is picked out in the opening (card 0); after that, the one whose card is showing. */
const picked = (card: number, stop: number) => (card === 0 || card === stop ? 1 : 0)

export async function createScene({ canvas, context, phone, stage, markers, cards, ticks, cityUrl, theme, state, onFirstFrame }: SceneOptions) {
  const response = await fetch(cityUrl)
  if (!response.ok) throw new Error(`City data: ${response.status}`)
  const { header, data } = readCity(await response.arrayBuffer())

  const renderer = new WebGLRenderer({ canvas, context })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const camera = new PerspectiveCamera(30, 1, 20, 40_000)
  const scene = new Scene()

  // The route as one line, with the metres driven by the time each of its points is reached.
  const routePoints = header.route.flat()
  const lengths = [0]
  for (let p = 2; p < routePoints.length; p += 2) {
    lengths.push(lengths[lengths.length - 1] + Math.hypot(routePoints[p] - routePoints[p - 2], routePoints[p + 1] - routePoints[p - 1]))
  }
  const pointAt = (metres: number, into: Vector3) => {
    let p = 1
    while (p < lengths.length - 1 && lengths[p] < metres) p++
    const t = Math.max(0, Math.min(1, (metres - lengths[p - 1]) / (lengths[p] - lengths[p - 1] || 1)))
    return into.set(
      routePoints[(p - 1) * 2] + (routePoints[p * 2] - routePoints[(p - 1) * 2]) * t,
      0,
      routePoints[(p - 1) * 2 + 1] + (routePoints[p * 2 + 1] - routePoints[(p - 1) * 2 + 1]) * t,
    )
  }
  const [ax, az, bx, bz] = header.axis
  const middle = new Vector3((ax + bx) / 2, 0, (az + bz) / 2)

  // Uniforms every material shares. `uNight` and `uFog` move together when the theme changes.
  const night = { value: theme === 'dark' ? 1 : 0 }
  const shared = {
    uNight: night,
    uFog: { value: new Vector3() },
    uAxis: { value: new Vector4(ax, az, bx, bz) },
    uFogRange: { value: 5200 },
    uActive: { value: new Vector3(1, 1, 1) },
  }
  // Late morning sun from the south-east: `uSun` points at it, `uSlant` is where shadows fall.
  const sun = new Vector3(0.52, 0.72, 0.46).normalize()
  const material = (shader: { vertexShader: string; fragmentShader: string }, uniforms: Record<string, IUniform>, options: ConstructorParameters<typeof ShaderMaterial>[0] = {}) =>
    new ShaderMaterial({ ...shader, uniforms: { ...shared, ...uniforms }, side: DoubleSide, ...options })
  const flatMaterial = material(shaders.flat, { uDay: { value: DAY.flat }, uDusk: { value: NIGHT.flat } }, { depthTest: false, depthWrite: false })
  if (DAY.flat.length !== KINDS) throw new Error('The flat shader expects one colour per kind')
  const routeUniforms = { uHead: { value: 0 }, uPreview: { value: 1 }, uHalfWidth: { value: 10 }, uRouteDay: { value: DAY.accent }, uRouteNight: { value: NIGHT.accent }, uHot: { value: NIGHT.hot } }
  const lampUniforms = { uLamp: { value: NIGHT.lamp }, uPixelsPerMetre: { value: 1 } }
  const beamUniforms = { uCameraRight: { value: new Vector3() }, uBeamHeight: { value: 150 }, uAccentDay: { value: DAY.accent }, uAccentNight: { value: NIGHT.accent }, uHot: { value: NIGHT.hot } }
  const overlay = { transparent: true, depthWrite: false } as const

  const lampLayer = new Points(build.lamps(data, header.lamps), material(shaders.lamp, lampUniforms, { ...overlay, blending: AdditiveBlending }))
  const cityBuildings = build.buildings(data, phone ? header.nearBuildings : header.buildings)
  const shadowLayer = new Mesh(
    cityBuildings,
    material(
      shaders.shadow,
      { uSlant: { value: new Vector2(-sun.x / sun.y, -sun.z / sun.y) }, uShadow: { value: DAY.shadow } },
      { depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: MinEquation, blendSrc: OneFactor, blendDst: OneFactor },
    ),
  )
  const layers = [
    new Mesh(build.areas(data, header.areas), flatMaterial),
    shadowLayer,
    new Mesh(build.lines(data, header.lines), flatMaterial),
    new Mesh(
      cityBuildings,
      material(shaders.building, {
        uSun: { value: sun },
        uWallLit: { value: DAY.wallLit },
        uWallShade: { value: DAY.wallShade },
        uRoofDay: { value: DAY.roof },
        uAccentDay: { value: DAY.accent },
        uWallNight: { value: NIGHT.wall },
        uRoofNight: { value: NIGHT.roof },
        uLamp: { value: NIGHT.lamp },
        uWindowWarm: { value: NIGHT.windowWarm },
        uWindowPale: { value: NIGHT.windowPale },
        uAccentNight: { value: NIGHT.accent },
      }),
    ),
    new Mesh(build.route(header.route), material(shaders.route, routeUniforms, { ...overlay, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })),
    lampLayer,
    new Mesh(build.beams(header.stops), material(shaders.beam, beamUniforms, { ...overlay, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })),
  ]
  // Drawn strictly in this order: flat things first with no depth, then buildings, then light.
  layers.forEach((object, order) => {
    object.renderOrder = order
    object.frustumCulled = false
    scene.add(object)
  })

  // ------------------------------------------------------------ framing

  let width = 0
  let height = 0
  let tallestBeam = 150
  let beamHeight = tallestBeam
  const corner = new Vector3()

  /** Puts the camera on its orbit around `at`. */
  function aim(shot: Shot, at: Vector3) {
    const azimuth = radians(shot.azimuth)
    const pitch = radians(shot.pitch)
    const flat = shot.distance * Math.cos(pitch)
    camera.position.set(at.x - Math.sin(azimuth) * flat, shot.distance * Math.sin(pitch), at.z + Math.cos(azimuth) * flat)
    camera.lookAt(at)
    camera.updateMatrixWorld()
  }
  /** Where a point of the model is on the stage, in pixels, before the picture is slid sideways or down. */
  const onStage = (point: Vector3) => {
    point.project(camera)
    point.x = ((point.x + 1) / 2) * width
    point.y = ((1 - point.y) / 2) * height
    return point
  }

  // What the picture keeps clear of: each card's words, the ticks, the bar across the top
  // and the strip along the bottom that holds the credit. Measured when the window changes.
  const MARGIN = 14
  let words: Box[][] = []
  let rail: Box = [0, 0, 0, 0]
  let labels: [number, number][] = []
  let bar = 64
  function measure() {
    const origin = stage.getBoundingClientRect()
    const range = document.createRange()
    const box = (rect: DOMRect, low = 0): Box => [rect.left - origin.left - MARGIN, rect.top - origin.top - low - MARGIN, rect.right - origin.left + MARGIN, rect.bottom - origin.top - low + MARGIN]
    words = cards.map((card) =>
      [...card.querySelectorAll('.chapter-title, .chapter-caption')].flatMap((part) => {
        // A card that is not showing waits a little low, ready to rise into place.
        const low = new DOMMatrixReadOnly(getComputedStyle(part).transform).m42
        // The caption is as wide as its text; a title's lines are measured as text, since their boxes span the stage.
        if (part.matches('.chapter-caption')) return [box(part.getBoundingClientRect(), low)]
        return [...part.children].map((line) => (range.selectNodeContents(line), box(range.getBoundingClientRect(), low)))
      }),
    )
    rail = box(ticks.getBoundingClientRect())
    labels = markers.map((marker) => [marker.offsetWidth, marker.offsetHeight])
    bar = document.querySelector<HTMLElement>('.top')?.offsetHeight ?? bar
  }
  /** Whether a rectangle on the stage lies under the words of a card. */
  const underWords = (card: number, left: number, top: number, right: number, bottom: number) => {
    for (const box of words[card] ?? []) if (left < box[2] && right > box[0] && top < box[3] && bottom > box[1]) return true
    return false
  }
  /** Whether stop `s`'s label, with its corner at `x`, `y`, is on the stage and clear of the words and the ticks. */
  const labelFits = (s: number, x: number, y: number, card: number) => {
    const right = x + labels[s][0]
    const bottom = y + labels[s][1]
    if (x < 8 || right > width - 8 || y < bar || bottom > height - 48) return false
    return !underWords(card, x, y, right, bottom) && !(x < rail[2] && right > rail[0] && y < rail[3] && bottom > rail[1])
  }

  // The route as points 80 m apart, for checking where it falls on the stage.
  const samples: number[] = []
  for (let metres = 0; metres <= lengths[lengths.length - 1]; metres += 80) samples.push(pointAt(metres, corner).x, corner.z)
  const trail = new Float32Array(samples.length)
  const pins = new Float32Array(header.stops.length * 2)

  // Where the picture sits on the stage: slid right of centre beside the titles, or down
  // between title and caption on an upright screen. The opening has its own place, found below.
  const rest = { x: 0, y: 0 }
  const opening = { shot: OPENING, x: 0, y: 0 }

  /**
   * Frames the opening: the whole route, as large as it goes, where neither the route nor
   * a stop's label lies under the opening's words. The camera backs away in steps, and at
   * each step the picture is slid about its usual place until it fits. Where nothing fits
   * (a phone, whose caption the avenue runs under) the shot stays as composed.
   */
  function frameOpening() {
    const composed = width < height ? UPRIGHT_OPENING : OPENING
    opening.shot = composed
    opening.x = rest.x
    opening.y = rest.y
    const STEP = 12
    camera.clearViewOffset()
    for (let scale = 1; scale > 0.74; scale -= 0.05) {
      const shot = { ...composed, distance: composed.distance / scale }
      aim(shot, middle)
      for (let p = 0; p < samples.length; p += 2) {
        onStage(corner.set(samples[p], 0, samples[p + 1]))
        trail[p] = corner.x
        trail[p + 1] = corner.y
      }
      header.stops.forEach((stop, s) => {
        onStage(corner.set(stop.x, stop.height + tallestBeam, stop.z))
        pins[s * 2] = corner.x + 8
        pins[s * 2 + 1] = corner.y - 4
      })
      const fits = (x: number, y: number) => {
        for (let p = 0; p < trail.length; p += 2) {
          const px = trail[p] + x
          const py = trail[p + 1] + y
          if (px < 0 || px > width || py < bar || py > height || underWords(0, px, py, px, py)) return false
        }
        return header.stops.every((_, s) => labelFits(s, pins[s * 2] + x, pins[s * 2 + 1] + y, 0))
      }
      // Nearest its usual place first: 0, one step either way, two steps either way…
      const near = (i: number) => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * STEP
      for (let j = 0; j < (height * 0.5) / STEP; j++) {
        for (let i = 0; i < (width * 0.8) / STEP; i++) {
          if (!fits(rest.x + near(i), rest.y + near(j))) continue
          opening.shot = shot
          opening.x = rest.x + near(i)
          opening.y = rest.y + near(j)
          return
        }
      }
    }
  }

  function resize() {
    width = stage.clientWidth
    height = stage.clientHeight
    renderer.setSize(width, height, false)
    const portrait = width < height
    // A long lens on a wide screen; wider on a phone so the avenue still has room either side.
    camera.fov = portrait ? 44 : 30
    camera.aspect = width / height
    rest.x = portrait ? 0 : 0.14 * width
    rest.y = portrait ? 0.04 * height : -0.02 * height
    // A shorter marker on a phone, so it stays clear of the title above it.
    tallestBeam = portrait ? 95 : 150
    lampUniforms.uPixelsPerMetre.value = (height * renderer.getPixelRatio()) / (2 * Math.tan(radians(camera.fov) / 2))
    measure()
    frameOpening()
    invalidate()
  }

  // ------------------------------------------------------------ drawing

  let shown = -1 // The progress the camera has reached, easing after the page's scroll.
  let last = 0
  let frame = 0
  let onScreen = true
  let first = true
  const target = new Vector3()
  const head = new Vector3()
  const clear = new Color()
  const shot: Shot = { ...OPENING }
  const total = lengths[lengths.length - 1]

  function draw(now: number) {
    frame = 0
    const { progress, card, cuts } = state
    const elapsed = Math.min((now - last) / 1000, 0.1)
    last = now
    const share = cuts || shown < 0 ? 1 : 1 - Math.exp(-elapsed / 0.16)
    shown = approach(shown < 0 ? progress : shown, progress, share)
    night.value = approach(night.value, wantNight, cuts ? 1 : 1 - Math.exp(-elapsed / 0.22))
    const active = shared.uActive.value
    active.set(approach(active.x, picked(card, 1), share), approach(active.y, picked(card, 2), share), approach(active.z, picked(card, 3), share))

    // The car: all of the first leg, then all of the second.
    const metres = header.stopsAt[1] * driven(0, shown) + (total - header.stopsAt[1]) * driven(1, shown)
    routeUniforms.uHead.value = metres
    pointAt(metres, head)

    shotAt(shown, opening.shot, shot)
    routeUniforms.uPreview.value = shot.wide
    // The picture slides from where the opening put it to its usual place as the camera comes down.
    const lead = openingLeft(shown)
    camera.setViewOffset(width, height, -mix(rest.x, opening.x, lead), -mix(rest.y, opening.y, lead), width, height)
    aim(shot, target.lerpVectors(head, middle, shot.wide))
    beamUniforms.uCameraRight.value.setFromMatrixColumn(camera.matrixWorld, 0)
    // Markers stand tall in the wide shots and shrink as the camera closes in, so they stay out of the titles.
    beamUniforms.uBeamHeight.value = beamHeight = Math.min(tallestBeam, Math.max(55, shot.distance * 0.11))
    // Close shots keep some depth of haze; the opening wide shot needs to see the whole avenue.
    shared.uFogRange.value = 2600 + shot.distance * 1.5

    shared.uFog.value.lerpVectors(DAY.fog, NIGHT.fog, night.value)
    renderer.setClearColor(clear.setRGB(shared.uFog.value.x, shared.uFog.value.y, shared.uFog.value.z, 'srgb'))
    // Lamps are only lit at night, and shadows only fall by day.
    lampLayer.visible = night.value > 0.01
    shadowLayer.visible = night.value < 0.99
    renderer.render(scene, camera)

    // A label shows only where it is clear of the words on screen and the ticks.
    for (let s = 0; s < markers.length; s++) {
      const stop = header.stops[s]
      corner.set(stop.x, stop.height + beamHeight * (0.55 + 0.45 * active.getComponent(s)), stop.z).project(camera)
      const x = ((corner.x + 1) / 2) * width + 8
      const y = ((1 - corner.y) / 2) * height - 4
      const visible = corner.z < 1 && labelFits(s, x, y, card)
      markers[s].style.opacity = visible ? '1' : '0'
      if (visible) markers[s].style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    }

    if (first) {
      first = false
      onFirstFrame()
    }
    const settled = shown === progress && night.value === wantNight && active.x === picked(card, 1) && active.y === picked(card, 2) && active.z === picked(card, 3)
    if (!settled) invalidate()
  }

  /** Asks for a frame, if one is not already on its way and anyone could see it. */
  function invalidate() {
    if (frame || !onScreen || document.hidden) return
    frame = requestAnimationFrame(draw)
  }

  let wantNight = night.value
  new ResizeObserver(resize).observe(stage)
  // The words are measured in the page's own typefaces; if those arrive late, measure again.
  document.fonts.ready.then(resize)
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    invalidate()
  }).observe(stage)
  document.addEventListener('visibilitychange', invalidate)
  canvas.addEventListener('webglcontextrestored', invalidate)
  resize()

  return {
    invalidate,
    setTheme(next: Theme) {
      wantNight = next === 'dark' ? 1 : 0
      invalidate()
    },
  }
}
