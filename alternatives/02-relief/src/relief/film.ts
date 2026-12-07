import { cameraFor, mixPose, project, type Pose } from './camera.ts'
import { PEAKS, summit } from './terrain.ts'

// The film: where the camera is for each moment of the scroll.
//
// "Film time" is one number. Its whole part is the chapter: 0 the opening view, 1 to 3 the
// summits, 4 the map seen from straight above. The first half of each unit is the hold,
// while that chapter's text is pinned and the camera drifts a little around its subject.
// The second half is the flight to the next chapter, while the texts change over.

/** The summits' tops, in order of time. */
export const SUMMITS = PEAKS.map(summit)

/** Film time at the end: the flat map, which is also the background of the rest of the page. */
export const END = SUMMITS.length + 1

const CENTRE = {
  x: SUMMITS.reduce((sum, top) => sum + top.x, 0) / SUMMITS.length,
  z: SUMMITS.reduce((sum, top) => sum + top.z, 0) / SUMMITS.length,
}

/** The lens: half the view's height at one unit's distance. A tall screen gets a wider one. */
export const lens = (aspect: number) => 0.36 * Math.max(1, 0.8 / aspect) ** 0.7

/** How upright the screen is: 0 for a landscape screen, 1 for a phone held upright. */
const upright = (aspect: number) => Math.min(1, Math.max(0, (1.15 - aspect) / 0.4))

/**
 * The flat map that the film ends on. A landscape screen has north at the top. An upright
 * one turns the map so that the summits climb the screen, which is the only way all
 * three fit.
 */
export function mapPose(aspect: number): Pose {
  const tall = upright(aspect)
  // How many world units the screen shows from top to bottom.
  const span = Math.max(16 + 8 * tall, ((1 - tall) * 23) / aspect)
  return {
    x: CENTRE.x,
    y: 0,
    z: CENTRE.z,
    azimuth: -0.95 * tall,
    pitch: Math.PI / 2,
    distance: span / (2 * lens(aspect)),
    screenX: 0,
    screenY: 0,
    relief: 0,
    fog: 0,
    bold: 1,
  }
}

/** A chapter's camera as its hold begins and as it ends. */
type Key = { arrive: Pose; leave: Pose }

/** A pose and the same pose a little further round its subject. */
function key(pose: Pose, drift: number): Key {
  return { arrive: { ...pose, azimuth: pose.azimuth - drift / 2 }, leave: { ...pose, azimuth: pose.azimuth + drift / 2 } }
}

/**
 * The clear band of a chapter's screen, between its heading and its caption, as shares of
 * the screen's height measured from the top.
 */
export type Room = { top: number; bottom: number }

/**
 * The camera for each chapter, composed for the shape of the screen and for the room each
 * chapter's text leaves.
 */
export function keysFor(aspect: number, rooms: Room[]): Key[] {
  const tall = upright(aspect)
  const tanY = lens(aspect)
  /** The middle of a room on the screen, from -1 at the bottom to 1 at the top. */
  const middle = (room: Room) => 1 - room.top - room.bottom
  /**
   * The distance from which `rise` units above the subject still fit in the upper half of
   * a room. A room too small to hold a summit at any sensible distance is not allowed for:
   * the summit then stands behind the text.
   */
  const toFit = (room: Room, rise: number) => {
    const half = (room.bottom - room.top) / 2 - 0.04
    return half > 0.04 ? rise / (2 * tanY * half) : 0
  }

  // The opening looks across all three summits. Their tops, where the labels are, stand
  // in the room under the headline; the foothills can run behind the caption. From further
  // away if the room is low, but only so far: in a room too low for that, a label that
  // would lie over the text gives way (see `placeLabels`).
  const opening: Pose = {
    x: CENTRE.x + 1,
    y: 3.2,
    z: CENTRE.z,
    azimuth: -0.42,
    pitch: 0.2,
    distance: 19 + 13 * tall,
    screenX: 0.12 * (1 - tall),
    screenY: 0,
    relief: 1,
    fog: 1,
    bold: 2.3,
  }
  /** Where on the screen the summits' tops reach: -1 is its left and its bottom, 1 its right and its top. */
  const tops = () => {
    const camera = cameraFor(opening, aspect, tanY, () => 0)
    const places = SUMMITS.map((top) => project(camera, top.x, top.y, top.z) ?? { x: 0, y: 0 })
    const heights = places.map((place) => place.y)
    return { high: Math.max(...heights), low: Math.min(...heights), left: Math.min(...places.map((place) => place.x)) }
  }
  // The room as the screen measures it, less the height of a label at each end.
  const space = 2 * (rooms[0].bottom - rooms[0].top) - 0.16
  const { high, low } = tops()
  opening.distance *= Math.min(1.5, Math.max(1, (high - low) / Math.max(space, 0.01)))
  const fitted = tops()
  // A room too low for all three even from there keeps the highest clear of the headline,
  // and the lowest runs behind the caption.
  const over = Math.max(0, fitted.high - fitted.low - space)
  opening.screenY = middle(rooms[0]) - (fitted.high + fitted.low + over) / 2
  // On a screen near square the first summit would stand at the left edge: move the view
  // over until it is in from the edge by about the page's margin.
  opening.screenX += Math.min(0.12, Math.max(0, -0.92 - fitted.left))

  // On a landscape screen a chapter's text is on the left, so its summit sits right of the
  // middle. On an upright one the text is above and below, and the summit in the room between.
  const sides = [-0.75, 0.1, 0.7]
  const summits = SUMMITS.map((top, index): Pose => {
    const room = rooms[index + 1]
    return {
      ...opening,
      x: top.x,
      y: top.y * 0.62,
      z: top.z,
      azimuth: sides[index],
      pitch: 0.34,
      distance: Math.max(9.5 + index + 3 * tall, tall * toFit(room, top.y * 0.38 + 0.6)),
      screenX: 0.3 * (1 - tall),
      screenY: -0.06 + tall * middle(room),
    }
  })
  const map = mapPose(aspect)
  return [key(opening, 0.12), ...summits.map((pose) => key(pose, 0.3)), key(map, 0)]
}

const ease = (t: number) => t * t * (3 - 2 * t)

/** The camera at a film time. */
export function poseAt(keys: Key[], time: number): Pose {
  const chapter = Math.min(Math.floor(time), keys.length - 1)
  const part = time - chapter
  const { arrive, leave } = keys[chapter]
  const next = keys[chapter + 1]
  if (part < 0.5 || !next) return mixPose(arrive, leave, Math.min(part * 2, 1))
  const t = ease((part - 0.5) * 2)
  const pose = mixPose(leave, next.arrive, t)
  // A flight rises a little on the way, which shows more of the land between two summits.
  const arc = Math.sin(Math.PI * t)
  pose.distance *= 1 + 0.18 * arc * pose.relief
  // The land keeps its relief for the first half of the last climb and flattens in the second.
  pose.relief = ease(Math.min(1, pose.relief * 2))
  return pose
}

/** The still frame for a film time: the middle of the hold of the chapter it is nearest to. */
export function stillTime(time: number) {
  const chapter = Math.floor(time + 0.25)
  return chapter >= END ? END : chapter + 0.25
}

/**
 * Reads film time from the scroll position. Each chapter is a section taller than the
 * screen whose text, `screen` pixels tall, pins while it passes: the hold lasts while it
 * is pinned, and the flight while the next section's text scrolls in.
 */
export function measureFilm(chapters: HTMLElement[], screen: number) {
  const spans = chapters.map((chapter) => {
    const top = chapter.getBoundingClientRect().top + window.scrollY
    return { pinned: top, released: top + Math.max(chapter.offsetHeight - screen, 1) }
  })
  const last = spans[spans.length - 1]
  return {
    /** The scroll position at which the film has ended. */
    ends: last.released + screen,
    time(scroll: number) {
      for (const [index, { pinned, released }] of spans.entries()) {
        if (scroll < pinned) {
          if (index === 0) return 0
          const left = spans[index - 1].released
          return index - 0.5 + (0.5 * (scroll - left)) / (pinned - left)
        }
        if (scroll <= released) return index + (0.5 * (scroll - pinned)) / (released - pinned)
      }
      return Math.min(END, END - 0.5 + (0.5 * (scroll - last.released)) / screen)
    },
  }
}

export type Film = ReturnType<typeof measureFilm>
