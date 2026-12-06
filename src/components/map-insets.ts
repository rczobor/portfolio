const SIDES = ['top', 'right', 'bottom', 'left'] as const

/**
 * The room the page's boxes take over the map on each side, in pixels: `--map-top` and the
 * rest (see styles.css), or with a `prefix` of `close`, `--close-bottom` and `--close-left`.
 * A side that is not set, or a browser that cannot register the properties, gives 0.
 */
export function mapInsets(container: HTMLElement, prefix = 'map') {
  const style = getComputedStyle(container)
  const inset = (side: string) => Number.parseFloat(style.getPropertyValue(`--${prefix}-${side}`)) || 0
  return Object.fromEntries(SIDES.map((side) => [side, inset(side)])) as Record<(typeof SIDES)[number], number>
}
