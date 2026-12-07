// Where the car and the camera are at each point of the film's timeline. Loaded with the
// 3D scene, so none of it is in the page's first script.
import { END } from './timeline.ts'

/** When the car leaves a stop and when it reaches the next: one entry for each leg. */
const LEGS = [
  { leaves: 2.05, arrives: 3.35 },
  { leaves: 4.05, arrives: 5.45 },
]

/** The camera as an orbit around the point it looks at: compass direction, metres away, degrees down. */
export type Shot = {
  azimuth: number
  distance: number
  pitch: number
  /** 0 looks at the car, 1 looks at the middle of the whole route. */
  wide: number
}

/** The whole avenue from over the river. On an upright screen: straight up it, from further back. */
export const OPENING: Shot = { azimuth: -3, distance: 4800, pitch: 36, wide: 1 }
export const UPRIGHT_OPENING: Shot = { azimuth: 9, distance: 5600, pitch: 40, wide: 1 }

// The camera always turns clockwise: over the river for the opening, round to face south
// for the first leg, on round the southern stop to face north, and round once more at
// the end to look back down the avenue.
const SHOTS: (Shot & { at: number })[] = [
  { at: 0, ...OPENING },
  { at: 1.4, azimuth: 96, distance: 560, pitch: 24, wide: 0 },
  { at: 2.1, azimuth: 196, distance: 620, pitch: 21, wide: 0 },
  { at: 3.3, azimuth: 201, distance: 560, pitch: 22, wide: 0 },
  { at: 4.1, azimuth: 372, distance: 620, pitch: 21, wide: 0 },
  { at: 5.4, azimuth: 367, distance: 560, pitch: 22, wide: 0 },
  { at: END, azimuth: 552, distance: 1950, pitch: 33, wide: 0.3 },
]

const clamp01 = (value: number) => Math.max(0, Math.min(1, value))
/** Slow out of one place and slow into the next. */
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
const between = (from: number, to: number, at: number) => ease(clamp01((at - from) / (to - from)))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** How much of a leg (0 or 1) has been driven, from 0 to 1. */
export const driven = (leg: number, progress: number) => between(LEGS[leg].leaves, LEGS[leg].arrives, progress)

/** How much of the opening shot is left: 1 at the top of the film, 0 once the camera reaches the first stop. */
export const openingLeft = (progress: number) => 1 - between(0, SHOTS[1].at, progress)

/** The camera at `progress`, written into `shot`. The scene supplies the opening shot, framed to fit the window. */
export function shotAt(progress: number, opening: Shot, shot: Shot) {
  const at = Math.max(0, Math.min(END, progress))
  let next = 1
  while (SHOTS[next].at < at) next++
  const a = next === 1 ? opening : SHOTS[next - 1]
  const b = SHOTS[next]
  const t = between(SHOTS[next - 1].at, b.at, at)
  shot.azimuth = mix(a.azimuth, b.azimuth, t)
  // Distance changes by ratio, so pulling back from close up does not lurch.
  shot.distance = Math.exp(mix(Math.log(a.distance), Math.log(b.distance), t))
  shot.pitch = mix(a.pitch, b.pitch, t)
  // The look moves last: on a phone, leaving the building while the camera is still
  // side-on to the avenue pushes it out of the narrow picture.
  shot.wide = mix(a.wide, b.wide, t * t * t)
}
