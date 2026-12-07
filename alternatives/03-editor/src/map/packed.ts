/**
 * One area of OpenStreetMap data as `scripts/build-geo.ts` saves it: projected to metres,
 * thinned, and written as whole numbers so it compresses well.
 *
 * A line is `[x, y, dx, dy, dx, dy, …]` in steps of `1 / q` metres.
 */
export type Line = number[]

export type Label = [name: string, x: number, y: number, angle: number, roadClass: number, metres: number]

export type Packed = {
  id: 'career' | 'demo'
  q: number
  /** West, north, east, south in metres. */
  bbox: [number, number, number, number]
  /** Indexed by class: 0 primary, 1 secondary, 2 tertiary, 3 residential, 4 pedestrian. */
  roads: Line[][]
  rail: Line[]
  tram: Line[]
  water: Line[]
  parks: Line[]
  buildings: Line[]
  labels: Label[]
  /** The driven route between the career stops, one leg per stop after the first, in metres. */
  route: number[][]
}
