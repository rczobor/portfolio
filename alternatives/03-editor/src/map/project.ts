/**
 * A flat projection around Budapest: metres east and south of the north-west corner of the
 * saved OpenStreetMap data. Over a few kilometres the error is far below a pixel.
 */
export type XY = [x: number, y: number]

export const LON0 = 19.04
export const LAT0 = 47.565

const DEGREE = (Math.PI / 180) * 6_371_000
export const KX = DEGREE * Math.cos((47.5 * Math.PI) / 180)
export const KY = DEGREE

export const toWorld = (lon: number, lat: number): XY => [(lon - LON0) * KX, (LAT0 - lat) * KY]
export const toLonLat = (x: number, y: number): XY => [LON0 + x / KX, LAT0 - y / KY]

/** Metres per pixel at zoom 0 here, counting zoom the way web maps with 512 px tiles do. */
const METRES_AT_ZOOM_0 = 78_271.517 * Math.cos((47.54 * Math.PI) / 180)
export const zoomToScale = (zoom: number) => 2 ** zoom / METRES_AT_ZOOM_0
export const scaleToZoom = (scale: number) => Math.log2(scale * METRES_AT_ZOOM_0)

/**
 * Where a world point lands on a screen `w` by `h` whose centre shows (`cx`, `cy`) at
 * `scale` pixels per metre, with compass direction `bearing` pointing up.
 */
export function screenMatrix(cx: number, cy: number, scale: number, bearing: number, w: number, h: number) {
  const turn = (-bearing * Math.PI) / 180
  const a = scale * Math.cos(turn)
  const b = scale * Math.sin(turn)
  // [a, b, c, d, e, f] as canvas and SVG write a matrix: x' = a·x + c·y + e, y' = b·x + d·y + f.
  return [a, b, -b, a, w / 2 - (a * cx - b * cy), h / 2 - (b * cx + a * cy)] as const
}
