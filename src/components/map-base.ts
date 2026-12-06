// What the site's live maps share: Mapbox's Standard style in grey, in the site's theme, and
// a route line that can draw itself. The map library is large, so this module and the maps
// built on it (career-map.ts, demo-map.ts) are fetched only when a map is near the screen.
//
// What makes this style slow is not drawing it but its shaders. The first time the map
// needs one, the page freezes while the graphics driver compiles it, for 20 to 90 ms each
// on Windows, and the style has dozens. So the rules here are:
//   - Everything the first view needs is compiled before the map is shown. A map starts on
//     that view, hidden, and `onReady` comes after it has drawn it. A map that will move
//     somewhere needing more, as the hero map does, looks there too before it is shown.
//   - Nothing new is needed afterwards. Fog, terrain and landmark models, which each bring
//     shaders of their own, are off, and a map's own layers go in as soon as the style does.
// Measure before changing any of it: `map.painter.context._compileStats` lists every stall.

import { AttributionControl, Map as MapboxMap, type MapOptions } from 'mapbox-gl/esm'
import 'mapbox-gl/dist/mapbox-gl.css'
import type { Point } from '../content/geo.ts'

// The map is grey, so that the route is the one colour on it. The site's own places are the
// only points of interest, so the base map keeps its shops, stations and trees out of the
// way. So do the names of districts, which the style sets larger than the page's own text:
// the names of streets stay, small and pale. Landmark models go because the first one to
// come into view would freeze the page (see the top).
const BASEMAP = {
  theme: 'monochrome',
  showPlaceLabels: false,
  colorRoadLabels: 'hsla(0, 0%, 25%, 0.75)',
  showPointOfInterestLabels: false,
  showTransitLabels: false,
  show3dTrees: false,
  show3dLandmarks: false,
}

/**
 * Far enough around the city to explore, not so far as to get lost. Mapbox shows nothing
 * beyond it, so it also has to hold all of a tall map's opening view: the demo's trip is in
 * the south of the city, and a nearer limit there pushed a phone's view of it northwards.
 */
const BUDAPEST: [[number, number], [number, number]] = [
  [18.82, 47.32],
  [19.32, 47.68],
]

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const darkScheme = matchMedia('(prefers-color-scheme: dark)')
/** The theme is the visitor's choice, set as an attribute on <html>, or else the system's. */
const isDark = () => (document.documentElement.dataset.theme ?? (darkScheme.matches ? 'dark' : 'light')) === 'dark'

/** Slow at both ends. */
export const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

export function element(tag: string, className: string, text = '') {
  const made = document.createElement(tag)
  made.className = className
  made.textContent = text
  return made
}

/** `casing` is the colour of the page's boxes, which a route line is edged with. */
type Theme = { accent: string; casing: string }

type Options = {
  token: string
  /** What the map shows, for screen readers. */
  title: string
  /** The opening camera, and any of Mapbox's options particular to this map. */
  view: Partial<MapOptions>
  /** Settings of the base map that differ from the site's usual ones. */
  basemap?: Record<string, boolean | string>
  /** The style has arrived: the moment to add this map's own layers (see the top). */
  onStyle: (map: MapboxMap) => void
  /** The map is ready or the theme has changed: colour this map's own layers. */
  onTheme: (theme: Theme) => void
  /** The map has drawn itself and can take over from the poster. */
  onReady: () => void
  /** The map could not load and has removed itself. */
  onFail?: () => void
}

export type LiveMap = {
  map: MapboxMap
  /** `stopped` also when the map could not load and removed itself. */
  phase: () => 'loading' | 'ready' | 'stopped'
  stop: () => void
}

/**
 * Starts a map in `container`, or returns null if the browser cannot draw it. The accent
 * colour is read from the container's `outline-color` and the colour of the page's boxes
 * from its `background-color`, so the theme stays in the CSS.
 */
export function startMap(container: HTMLElement, options: Options): LiveMap | null {
  const { onStyle, onTheme, onReady } = options
  let map: MapboxMap
  try {
    map = new MapboxMap({
      container,
      accessToken: options.token,
      style: 'mapbox://styles/mapbox/standard',
      config: { basemap: { ...BASEMAP, ...options.basemap, lightPreset: isDark() ? 'night' : 'day' } },
      maxBounds: BUDAPEST,
      // The wheel scrolls the page, and so does one finger. The mouse drags the map; on a
      // touch screen two fingers do, and Mapbox says so if one is tried.
      scrollZoom: false,
      cooperativeGestures: true,
      // The site has no analytics, the map's own included.
      performanceMetricsCollection: false,
      locale: { 'Map.Title': options.title },
      // Mapbox's credit, added below.
      attributionControl: false,
      ...options.view,
    })
  } catch {
    // No WebGL 2.
    return null
  }
  // The credit is always in words, which Mapbox asks of a picture of its map. On a small map
  // it would otherwise fold behind a button, and change as the map took over from its picture.
  map.addControl(new AttributionControl({ compact: false }))

  let phase: ReturnType<LiveMap['phase']> = 'loading'

  function applyTheme() {
    if (phase !== 'ready') return
    map.setConfigProperty('basemap', 'lightPreset', isDark() ? 'night' : 'day')
    const { outlineColor, backgroundColor } = getComputedStyle(container)
    onTheme({ accent: outlineColor, casing: backgroundColor })
  }

  function stop() {
    if (phase === 'stopped') return
    phase = 'stopped'
    theme.disconnect()
    darkScheme.removeEventListener('change', applyTheme)
    map.remove()
  }

  const theme = new MutationObserver(applyTheme)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  darkScheme.addEventListener('change', applyTheme)

  map.on('style.load', () => {
    // The ground here is flat, and no map tilts far enough to see fog.
    map.setTerrain(null)
    map.setFog(null)
    onStyle(map)
  })

  map.on('load', () => {
    phase = 'ready'
    applyTheme()
    onReady()
  })

  // With no listener Mapbox logs every error to the console. If the map cannot even load,
  // for example because the token is refused, it goes away.
  map.on('error', () => {
    if (phase !== 'loading') return
    stop()
    options.onFail?.()
  })

  return { map, phase: () => phase, stop }
}

/**
 * Adds a route to the map as a line that can be drawn part of the way along, with nothing
 * drawn to begin with. Under it goes a wider line in the colour of the page's boxes, which
 * lifts it off the grey roads. Call it from `onStyle`.
 *
 * `side` moves the line that many pixels to the right of its direction of travel, so that
 * a route which goes down a road and comes back up it shows as two lines, not one.
 */
export function addRoute(map: MapboxMap, id: string, coordinates: Point[], side = 0) {
  const casing = `${id}-casing`
  map.addSource(id, {
    type: 'geojson',
    // Lets the line be trimmed by how far along it a point is.
    lineMetrics: true,
    data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } },
  })
  for (const [layer, width] of [
    [casing, 11],
    [id, 6],
  ] as const) {
    map.addLayer({
      id: layer,
      type: 'line',
      source: id,
      // Above the roads, behind the buildings.
      slot: 'middle',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-width': width,
        'line-offset': side,
        // Keeps its colour at night instead of dimming with the rest of the map.
        'line-emissive-strength': 1,
        // Seen through the 3D buildings in front of it, more faintly.
        'line-occlusion-opacity': 0.6,
        'line-trim-offset': [0, 1],
      },
    })
  }

  /** How much of the route is drawn, from 0 to 1. */
  let drawn = 0
  let frame = 0
  map.once('remove', () => cancelAnimationFrame(frame))

  return {
    /**
     * Moves the end of the line to `target`, from 0 for nothing to 1 for the whole route,
     * over `duration` milliseconds, or at once for a visitor who prefers reduced motion.
     */
    drawTo(target: number, duration: number) {
      cancelAnimationFrame(frame)
      const from = drawn
      const start = performance.now()
      function step(now: number) {
        const t = duration && !reducedMotion.matches ? Math.min((now - start) / duration, 1) : 1
        drawn = from + (target - from) * ease(t)
        // The trim hides the line from `drawn` to its end.
        for (const layer of [casing, id]) map.setPaintProperty(layer, 'line-trim-offset', [drawn, 1])
        if (t < 1) frame = requestAnimationFrame(step)
      }
      step(start)
    },
    paint(theme: Theme) {
      map.setPaintProperty(id, 'line-color', theme.accent)
      map.setPaintProperty(casing, 'line-color', theme.casing)
    },
  }
}

export type Route = ReturnType<typeof addRoute>
