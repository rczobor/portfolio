/**
 * The layout of `city.bin`, shared by the script that writes it (`scripts/build-geo.ts`)
 * and the scene that reads it.
 *
 * The file is a little-endian `Uint32` holding the byte length of a JSON header, the
 * header itself (padded with spaces to an even length), then one `Int16Array`. Every
 * coordinate in that array is in units of `SCALE` metres, east (`x`) and south (`z`) of
 * the origin, which is the middle of the avenue. Within a record, each point after the
 * first is stored as its step from the point before.
 */
export const SCALE = 0.25

/** `[first value, number of values]` in the `Int16Array`. */
export type Span = [offset: number, length: number]

export type CityHeader = {
  /**
   * Records of `[points, height, stop, x, z, x, z, …]`, nearest to the route first.
   * `height` is in `SCALE` units; `stop` is 1, 2 or 3 for the three offices and 0 otherwise.
   */
  buildings: Span
  /** The part of `buildings` close enough to the route for a phone to draw. */
  nearBuildings: Span
  /** Records of `[points, kind, x, z, …]`, least important first. See `LINE`. */
  lines: Span
  /** Records of `[points, kind, x, z, …]`: closed rings. See `AREA`. */
  areas: Span
  /** Records of `[x, z, kind]`: 0 on the avenue, 1 on another main road. */
  lamps: Span
  /** The driven route in metres, one `[x, z, x, z, …]` per leg, each kept to its own side of the road. */
  route: number[][]
  /** Metres along `route` at which each stop lies. */
  stopsAt: number[]
  /** The marked building at each stop: where it stands and how tall it is, in metres. */
  stops: { id: string; x: number; z: number; height: number }[]
  /** The two ends of the avenue, `[x, z, x, z]`: the model fades out away from this line. */
  axis: [number, number, number, number]
}

/** Kinds of line. Roads are 0 (primary) to 4 (pedestrian), as in the source data. */
export const LINE = { tram: 5, rail: 6, avenue: 8 } as const
export const AREA = { water: 0, park: 1 } as const

export function readCity(buffer: ArrayBuffer) {
  const headerLength = new DataView(buffer).getUint32(0, true)
  const header: CityHeader = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headerLength)))
  return { header, data: new Int16Array(buffer, 4 + headerLength) }
}

/** Walks the records of a section: `head` is the values between the point count and the points. */
export function* records(data: Int16Array, [offset, length]: Span, headSize: number) {
  for (let i = offset; i < offset + length; ) {
    const count = data[i]
    const head = data.subarray(i + 1, i + 1 + headSize)
    const start = i + 1 + headSize
    const points = new Float32Array(count * 2)
    for (let j = 0; j < count * 2; j++) points[j] = j < 2 ? data[start + j] * SCALE : points[j - 2] + data[start + j] * SCALE
    yield { head, points }
    i = start + count * 2
  }
}
