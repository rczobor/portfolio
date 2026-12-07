import type { CSSProperties } from 'react'

export type Geo = { box: number[]; width: number; height: number }
export type XY = readonly [x: number, y: number]

/** Where a place (`[longitude, latitude]`) falls on a sheet, in the sheet's own units. */
export function placer({ box: [west, south, east, north], width, height }: Geo) {
  return ([longitude, latitude]: number[]): XY => [
    ((longitude - west) / (east - west)) * width,
    ((north - latitude) / (north - south)) * height,
  ]
}

/** Custom properties for a `style` attribute, which React's types do not know. */
export const vars = (values: Record<`--${string}`, string | number>) => values as CSSProperties

const SIN_45 = Math.SQRT1_2

/**
 * How far right of the stack's middle a point on a sheet is drawn, as a share of the
 * sheet's width. Sheets are turned 45° about the vertical, whatever their pitch.
 */
export function screenX([x, y]: XY, { width, height }: Geo) {
  return ((x - width / 2 - (y - height / 2)) * SIN_45) / width
}
