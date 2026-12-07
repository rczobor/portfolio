import { stops } from '../content/home.ts'
import { KX, KY, type XY } from './project.ts'

/**
 * The made-up edits that stand in for the editor in the case study. They are drawn on real
 * streets beside the Tesco office, but none of them is a real rule: the caption says so
 * wherever they are shown.
 */
const tesco = stops.find((stop) => stop.id === 'tesco')!.coordinates

/** A point so many metres east and north of the office, as `[longitude, latitude]`. */
const at = (east: number, north: number): XY => [tesco.longitude + east / KX, tesco.latitude + north / KY]

export const illustration = {
  speedZone: [at(96, 118), at(372, 58), at(548, 152), at(436, 338), at(206, 352), at(92, 262)],
  speedSign: at(300, 210),
  avoidArea: [at(34, -232), at(172, -196), at(392, -318), at(378, -486), at(66, -492), at(18, -372)],
  avoidLabel: at(214, -372),
  /** A stretch of a real street east of the office, from OpenStreetMap. */
  road: [
    [19.07769, 47.5549],
    [19.07781, 47.55488],
    [19.0785, 47.55476],
    [19.07865, 47.55474],
    [19.0809, 47.55431],
  ] satisfies XY[],
  panel: [19.0809, 47.55431] satisfies XY,
}

export const illustrationPoints: XY[] = [...illustration.speedZone, ...illustration.avoidArea, ...illustration.road]
