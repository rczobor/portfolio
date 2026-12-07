import { cameraFor, project, rayThrough, type Camera, type Pose } from './camera.ts'
import { END, keysFor, lens, mapPose, measureFilm, poseAt, stillTime, SUMMITS, type Film, type Room } from './film.ts'
import { createRenderer } from './renderer.ts'
import { height, LEVELS } from './terrain.ts'

/** The parts of the page the film moves, where there is a film. Each list is in chapter order. */
export type FilmParts = {
  /**
   * The sections whose scroll position sets film time: the opening, then one for each
   * summit. Each has one child, the text that pins, whose first two children are the
   * heading at the top and the caption at the bottom; the summits stand between those.
   */
  chapters: HTMLElement[]
  /** The label at each summit, and the element that holds them. */
  spots: HTMLElement[]
  spotLayer: HTMLElement
  /** The progress tick for each summit. */
  ticks: HTMLElement[]
}

/** Seconds for the camera to cover most of the way to where the scroll says it should be. */
const CATCH_UP = 0.14
/** Where the background map lies on a page without the film: open country, clear of the summits. */
const ELSEWHERE = { x: 46, z: 31 }

const words = document.createRange()

/**
 * The boxes of the chapters' text that is on screen now: each line of heading and caption
 * as it is set, which a wrapped heading's own box is much wider than.
 */
function textBoxes(chapters: HTMLElement[]) {
  const boxes: DOMRect[] = []
  for (const chapter of chapters) {
    const box = chapter.getBoundingClientRect()
    if (box.bottom < 0 || box.top > window.innerHeight) continue
    const [heading, caption] = chapter.firstElementChild?.children ?? []
    for (const block of [heading, caption]) {
      for (const line of block?.children ?? []) {
        words.selectNodeContents(line)
        boxes.push(...words.getClientRects())
      }
    }
  }
  return boxes
}

/** Where a ray from the camera meets the ground, or null if it leaves for the sky. */
function groundUnder(camera: Camera, x: number, y: number, relief: number) {
  const [ex, ey, ez] = camera.eye
  const [dx, dy, dz] = rayThrough(camera, x, y)
  const above = (t: number) => ey + dy * t - relief * height(ex + dx * t, ez + dz * t)
  if (relief < 0.001) {
    if (dy >= 0) return null
    const t = -ey / dy
    return { x: ex + dx * t, z: ez + dz * t }
  }
  // March along the ray in growing steps until it dips under the land, then halve in.
  let before = 0
  for (let t = 0.5; t < 90; t *= 1.06) {
    if (above(t) < 0) {
      let after = t
      for (let i = 0; i < 6; i++) {
        const middle = (before + after) / 2
        if (above(middle) < 0) after = middle
        else before = middle
      }
      return { x: ex + dx * after, z: ez + dz * after }
    }
    before = t
  }
  return null
}

/**
 * Starts the contour landscape on a canvas and returns whether it could. With `parts` it
 * plays the film as the page scrolls and then stays as the page's background; without, it
 * is the background alone.
 *
 * It draws only while the tab is showing. A visitor who prefers reduced motion gets one
 * still frame for each chapter and no pointer effect.
 */
export function startRelief(canvas: HTMLCanvasElement, parts?: FilmParts) {
  const created = createRenderer(canvas)
  if (!created) return false
  const renderer = created

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const darkScheme = matchMedia('(prefers-color-scheme: dark)')

  let aspect = 1
  let keys: ReturnType<typeof keysFor> = []
  let map = mapPose(aspect)
  let film: Film | null = null
  let spotWidths: number[] = []
  /** Film time as drawn, which trails the scroll so that a wheel's steps become a glide. */
  let time = END
  let seconds = 0
  /** The height of the part of the canvas that shows, in CSS pixels. */
  let visible = 1
  let frame = 0
  let lastFrame = 0
  let lastDrawn = 0
  let drawnStill = -1
  let drawn: { camera: Camera; pose: Pose } | null = null
  let activeChapter = -1

  // The pointer in the canvas, x and y from -1 to 1. As drawn it trails the real one, so
  // the lift glides instead of jumping, and it fades out when the pointer leaves.
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, present: false, strength: 0 }

  function measure() {
    const width = canvas.clientWidth
    // On a phone the canvas is as tall as the screen with its toolbars away, so that it
    // need not resize as they come and go, while a chapter's pinned text is as tall as
    // the screen with them showing. The film is composed for that part, at the top.
    const pin = parts?.chapters[0].firstElementChild
    visible = pin instanceof HTMLElement ? pin.offsetHeight : canvas.clientHeight
    if (!width || !visible) return
    aspect = width / visible
    map = mapPose(aspect)
    if (parts) {
      const rooms = parts.chapters.map((chapter): Room => {
        const [heading, caption] = chapter.firstElementChild?.children ?? []
        const box = chapter.firstElementChild?.getBoundingClientRect()
        if (!box || !heading || !caption) return { top: 0.35, bottom: 0.75 }
        return {
          top: (heading.getBoundingClientRect().bottom - box.top) / box.height,
          bottom: (caption.getBoundingClientRect().top - box.top) / box.height,
        }
      })
      keys = keysFor(aspect, rooms)
      film = measureFilm(parts.chapters, visible)
      spotWidths = parts.spots.map((spot) => spot.offsetWidth)
    }
  }

  /** The camera's pose now. */
  function poseNow(): Pose {
    const pose = film ? poseAt(keys, time) : { ...map, ...ELSEWHERE }
    // How far past the film the page has scrolled, in screens.
    const past = Math.max(0, window.scrollY - (film?.ends ?? 0)) / visible
    if (reducedMotion.matches) return pose
    // The landscape is never quite still: the camera sways a degree or so about its subject.
    pose.azimuth += 0.022 * Math.sin(seconds * 0.3) * pose.relief
    // Past the film the map is a background: it wanders slowly round a loop, and slides
    // by at a fraction of the scroll, the way a far layer does. After the film both start
    // from nothing, so its last frame and the background's first are the same picture.
    const settle = film ? Math.min(1, past) : 1
    const span = 2 * pose.distance * lens(aspect)
    const slide = past * span * 0.35
    const east = 5 * Math.sin(seconds * 0.021) * settle
    const south = 4 * Math.sin(seconds * 0.013) * settle + slide
    pose.x += east * Math.cos(pose.azimuth) + south * Math.sin(pose.azimuth)
    pose.z += south * Math.cos(pose.azimuth) - east * Math.sin(pose.azimuth)
    return pose
  }

  function draw() {
    const pose = poseNow()
    const tanY = lens(aspect)
    // The lens and the composition are those of the part that shows (see `measure`),
    // which the canvas may be taller than.
    const taller = canvas.clientHeight / visible
    pose.screenY = 1 - (1 - pose.screenY) / taller
    const camera = cameraFor(
      pose,
      canvas.clientWidth / canvas.clientHeight,
      tanY * taller,
      (x, z) => pose.relief * height(x, z),
    )

    const still = reducedMotion.matches
    const under = !still && pointer.strength > 0.001 ? groundUnder(camera, pointer.x, pointer.y, pose.relief) : null
    renderer.draw({
      camera,
      range: pose.distance,
      relief: pose.relief,
      fog: pose.fog,
      bold: pose.bold,
      pointer: {
        x: under?.x ?? 0,
        z: under?.z ?? 0,
        // On the map the bump is as wide as the current site's; in the landscape it is a hillock.
        radius: pose.relief > 0.5 ? 2.4 : 0.29 * 2 * pose.distance * tanY,
        lift: (1.1 + pose.relief) / LEVELS,
        strength: under ? pointer.strength : 0,
      },
    })
    drawn = { camera, pose }
    placeLabels()
  }

  /** Puts the labels at their summits as last drawn, and marks the chapter in view. */
  function placeLabels() {
    if (!parts || !drawn) return
    const { spots, spotLayer, ticks } = parts
    const { camera, pose } = drawn
    // The chapter in view, for the ticks and the labels: 0 is the opening.
    const chapter = Math.round(time - 0.2)
    // A summit's chapter shows that summit's label alone: the others would drift through
    // its text on the way. The opening and the map show all three.
    const alone = chapter >= 1 && chapter <= spots.length
    // The labels leave as the document arrives over the map.
    const past = film ? (window.scrollY - film.ends) / visible : 1
    const fade = Math.min(1, Math.max(0, 1.15 - past * 3))
    spotLayer.style.visibility = fade > 0 ? 'visible' : 'hidden'
    if (fade > 0) {
      const width = canvas.clientWidth
      const tall = canvas.clientHeight
      // Read every box before moving anything, so the browser lays the page out once.
      const text = textBoxes(parts.chapters)
      for (const [index, spot] of spots.entries()) {
        const top = SUMMITS[index]
        const at = project(camera, top.x, top.y * pose.relief, top.z)
        const x = at ? ((at.x + 1) / 2) * width : 0
        const y = at ? ((1 - at.y) / 2) * tall : 0
        const right = x + spotWidths[index]
        // A label fades out before the edge of the screen would cut it, and gives way to
        // any of the chapters' text it would lie over. Its mark is at `x` and its words run
        // to the right, so the left edge cuts it only at the last few pixels.
        const room = Math.min((x - 4) / 8, (width - right) / 24)
        const covers = (box: DOMRect) =>
          x - 14 < box.right && right + 14 > box.left && y - 14 < box.bottom && y + 14 > box.top
        const shows = at && (!alone || index + 1 === chapter) && !text.some(covers)
        const opacity = shows ? fade * Math.min(1, Math.max(0, room)) : 0
        spot.style.opacity = opacity.toFixed(2)
        spot.style.pointerEvents = opacity > 0.5 ? '' : 'none'
        if (at) spot.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
      }
    }
    if (chapter === activeChapter) return
    activeChapter = chapter
    for (const [index, tick] of ticks.entries()) {
      if (index + 1 === chapter) tick.setAttribute('aria-current', 'step')
      else tick.removeAttribute('aria-current')
      spots[index].toggleAttribute('data-current', index + 1 === chapter)
    }
  }

  function animate(now: number) {
    frame = requestAnimationFrame(animate)
    // Time counts only while animating, and a long gap between frames never makes anything jump.
    const elapsed = Math.min(now - lastFrame, 100)
    lastFrame = now
    seconds += elapsed / 1000
    renderer.pace(elapsed)

    const target = film ? film.time(window.scrollY) : END
    // A jump of more than a chapter, as from a link, is a cut and not a flight.
    const ease = 1 - Math.exp(-elapsed / 1000 / CATCH_UP)
    time = Math.abs(target - time) > 1.25 ? target : time + (target - time) * ease
    if (Math.abs(target - time) < 0.0005) time = target

    pointer.x += (pointer.targetX - pointer.x) * 0.1
    pointer.y += (pointer.targetY - pointer.y) * 0.1
    pointer.strength += ((pointer.present ? 1 : 0) - pointer.strength) * 0.08
    // The background moves too slowly to need every frame: it takes about thirty a second,
    // whatever the screen's rate.
    if (time === END && now - lastDrawn < 30) return
    lastDrawn = now
    draw()
  }

  /** Draws the still frame for where the page is, if it is not the one already showing. */
  function drawStill(force = false) {
    const still = film ? stillTime(film.time(window.scrollY)) : END
    // The labels still have to leave when the document arrives, which no new frame marks.
    if (!force && still === drawnStill) return placeLabels()
    drawnStill = time = still
    draw()
  }

  /** Starts or stops the animation to match the conditions, and redraws when it is stopped. */
  function update() {
    const shouldAnimate = !document.hidden && !reducedMotion.matches
    if (shouldAnimate && !frame) {
      lastFrame = performance.now()
      if (film) time = film.time(window.scrollY)
      frame = requestAnimationFrame(animate)
    } else if (!shouldAnimate && frame) {
      cancelAnimationFrame(frame)
      frame = 0
    }
    if (!frame && !document.hidden) drawStill(true)
  }

  function refresh() {
    renderer.readColours()
    measure()
    if (!frame) drawStill(true)
  }

  function onPointerMove(event: PointerEvent) {
    // A finger scrolls the page; only a mouse or a pen points at the land.
    if (event.pointerType === 'touch') return
    const box = canvas.getBoundingClientRect()
    if (!box.width) return
    pointer.targetX = ((event.clientX - box.left) / box.width) * 2 - 1
    pointer.targetY = 1 - ((event.clientY - box.top) / box.height) * 2
    if (!pointer.present) {
      pointer.x = pointer.targetX
      pointer.y = pointer.targetY
      pointer.present = true
    }
  }

  new ResizeObserver(refresh).observe(canvas)
  window.addEventListener('resize', refresh)
  // The theme is the system's, or the visitor's choice set as an attribute on <html>.
  new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  darkScheme.addEventListener('change', refresh)
  reducedMotion.addEventListener('change', update)
  document.addEventListener('visibilitychange', update)
  window.addEventListener('scroll', () => frame || drawStill(), { passive: true })
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  document.documentElement.addEventListener('pointerleave', () => (pointer.present = false))
  canvas.addEventListener('webglcontextrestored', () => frame || drawStill(true))

  // The text takes its final size once its fonts arrive, and the film is composed around it.
  document.fonts.ready.then(refresh)
  renderer.readColours()
  measure()
  update()
  return true
}
