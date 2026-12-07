// The camera's arithmetic, with no DOM in it: what a view is, how it is written into the
// address, how a rectangle is framed, and how the camera flies from one view to another.
import type { Rect } from './layout.ts'

/** The board point at the middle of the window, and how many CSS pixels one board pixel takes. */
export type View = { x: number; y: number; z: number }
export type Size = { w: number; h: number }
/** Window edges covered by controls, which a framed stop should stay clear of. */
export type Insets = { top: number; right: number; bottom: number; left: number }

/** How much detail is drawn, as on a vector map: it changes at set zooms, not continuously. */
export type Detail = 'far' | 'mid' | 'near'
export const detailAt = (zoom: number): Detail => (zoom < 0.48 ? 'far' : zoom < 0.62 ? 'mid' : 'near')

/**
 * A view as an address fragment: `#v1/3000/1450/0.92`. The leading version is what lets
 * the format change later without breaking links people have already shared.
 */
export function formatView({ x, y, z }: View) {
  return `#v1/${Math.round(x)}/${Math.round(y)}/${Number(z.toFixed(3))}`
}

/**
 * Reads a view back from an address fragment, or null if it is not one. Self-contained
 * on purpose: it is also pasted into the page's inline script.
 */
export function parseView(hash: string): View | null {
  const [version, ...numbers] = hash.replace(/^#/, '').split('/')
  // The only format so far. A later one would turn an older link into its own shape here.
  if (version !== 'v1' || numbers.length !== 3) return null
  const [x, y, z] = numbers.map(Number)
  return [x, y, z].every(Number.isFinite) && z > 0 ? { x, y, z } : null
}

/**
 * Room taken by the controls at this window width: up to 900 the zoom buttons are a row
 * above the route's controls (see the stylesheet). Self-contained, as above.
 */
export function insetsFor(width: number): Insets {
  return width < 700 ? { top: 60, right: 8, bottom: 134, left: 8 } : { top: 68, right: 24, bottom: width <= 900 ? 134 : 92, left: 24 }
}

/**
 * The view that shows the whole of `rect` in the part of the window the controls leave
 * free, as large as `maxZoom` allows. Self-contained, as above.
 */
export function frame(rect: Rect, size: Size, insets: Insets, maxZoom: number): View {
  const w = Math.max(1, size.w - insets.left - insets.right)
  const h = Math.max(1, size.h - insets.top - insets.bottom)
  const z = Math.min(w / rect.w, h / rect.h, maxZoom)
  return {
    // The free area's middle is off the window's middle by half the difference of the insets.
    x: rect.x + rect.w / 2 - (insets.left - insets.right) / 2 / z,
    y: rect.y + rect.h / 2 - (insets.top - insets.bottom) / 2 / z,
    z,
  }
}

export const pad = (rect: Rect, by: number): Rect => ({ x: rect.x - by, y: rect.y - by, w: rect.w + 2 * by, h: rect.h + 2 * by })

export function union(rects: Rect[]): Rect {
  const x = Math.min(...rects.map((r) => r.x))
  const y = Math.min(...rects.map((r) => r.y))
  return { x, y, w: Math.max(...rects.map((r) => r.x + r.w)) - x, h: Math.max(...rects.map((r) => r.y + r.h)) - y }
}

export const contains = (rect: Rect, x: number, y: number) => x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))

/** Keeps the zoom within its limits and the middle of the window on the board. */
export function limit(view: View, bounds: Rect, zoom: { min: number; max: number }): View {
  return {
    x: clamp(view.x, bounds.x, bounds.x + bounds.w),
    y: clamp(view.y, bounds.y, bounds.y + bounds.h),
    z: clamp(view.z, zoom.min, zoom.max),
  }
}

/** Zooms to `zoom` while the board point under `anchor` (pixels from the window's middle) stays put. */
export function zoomAbout(view: View, zoom: number, anchor: { x: number; y: number }): View {
  const k = 1 / view.z - 1 / zoom
  return { x: view.x + anchor.x * k, y: view.y + anchor.y * k, z: zoom }
}

/**
 * The flight from one view to another that looks smoothest: it pulls back, travels and
 * closes in along one curve, as map libraries do. From van Wijk and Nuij, "Smooth and
 * efficient zooming and panning" (2003). `at(t)` takes t from 0 to 1; `length` says how
 * far the flight is in the paper's own measure, for choosing a duration.
 */
export function flight(from: View, to: View, size: Size): { length: number; at: (t: number) => View } {
  const RHO = 1.42
  const w0 = size.w / from.z
  const w1 = size.w / to.z
  const dx = to.x - from.x
  const dy = to.y - from.y
  const distance = Math.hypot(dx, dy)

  // Hardly any travel: only the zoom changes.
  if (distance < 1) {
    const length = Math.abs(Math.log(w1 / w0)) / RHO
    return { length, at: (t) => ({ x: from.x + dx * t, y: from.y + dy * t, z: size.w / (w0 * Math.exp(Math.log(w1 / w0) * t)) }) }
  }

  const b = (w: number, sign: 1 | -1) => (w1 * w1 - w0 * w0 + sign * RHO ** 4 * distance * distance) / (2 * w * RHO * RHO * distance)
  const r = (b: number) => Math.log(Math.sqrt(b * b + 1) - b)
  const r0 = r(b(w0, 1))
  const r1 = r(b(w1, -1))
  const length = (r1 - r0) / RHO
  return {
    length,
    at(t) {
      if (t >= 1) return to
      const s = t * length
      const travelled = (w0 / (RHO * RHO * distance)) * (Math.cosh(r0) * Math.tanh(RHO * s + r0) - Math.sinh(r0))
      return {
        x: from.x + dx * travelled,
        y: from.y + dy * travelled,
        z: size.w / ((w0 * Math.cosh(r0)) / Math.cosh(RHO * s + r0)),
      }
    },
  }
}

/** Slow at both ends: right for something that moves across the screen. */
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
