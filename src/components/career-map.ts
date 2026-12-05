// The live map in the hero card: Mapbox's Standard style with the stops and the route
// between them. The map library is large, so this module is a chunk of its own that
// CareerMap.tsx fetches only when the card is near the screen and the browser is idle.
//
// What makes this style slow is not drawing it but its shaders. The first time the map
// needs one, the page freezes while the graphics driver compiles it, for 20 to 90 ms each
// on Windows, and the style has dozens. So the rules here are:
//   - Everything the first view needs is compiled before the map is shown. The map starts
//     on that view, hidden, and Mapbox's `load` event comes after it has drawn it.
//   - Nothing new is needed afterwards. The opening move keeps its zoom and tilt, and fog,
//     terrain and landmark models, which each bring shaders of their own, are off.
// Measure before changing any of it: `map.painter.context._compileStats` lists every stall.

import { Map as MapboxMap, Marker } from 'mapbox-gl/esm'
import 'mapbox-gl/dist/mapbox-gl.css'
import { home, type Stop, stops } from '../content/home.ts'
import { bearing, legs, stopProgress } from '../content/route.ts'

const lngLat = ({ coordinates }: Stop): [number, number] => [coordinates.longitude, coordinates.latitude]

const POINTS = stops.map(lngLat)
const ROUTE = legs.flat()
/** How much of the route is drawn when each stop is selected. */
const PROGRESS = stopProgress(legs)
const ROUTE_LAYERS = ['route-glow', 'route']

/** How long the camera takes to reach a stop, and the route with it, in milliseconds. */
const MOVE = 2600
/** How long the map takes to fade in over the drawing (`duration-700` in CareerMap.tsx). */
const FADE = 700
/** The opening move swings round to its view from this many degrees off. */
const OPENING_TURN = -30
/**
 * The steepest the camera looks. It reaches the farthest stop from either end of the
 * avenue and stops short of the horizon, which has nothing to soften it with the fog off.
 */
const PITCH = 62
/** Far enough around the route to explore, not so far as to get lost. */
const LIMITS: [[number, number], [number, number]] = [
  [18.9, 47.42],
  [19.25, 47.66],
]

// The stops are the only points of interest here, so the base map keeps its own shops,
// stations and trees out of the way. Its 3D buildings stay, for the tilted view. Landmark
// models go because the first one to come into view would freeze the page (see the top).
const BASEMAP = {
  theme: 'faded',
  showPointOfInterestLabels: false,
  showTransitLabels: false,
  show3dTrees: false,
  show3dLandmarks: false,
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const darkScheme = matchMedia('(prefers-color-scheme: dark)')
/** The theme is the visitor's choice, set as an attribute on <html>, or else the system's. */
const isDark = () => (document.documentElement.dataset.theme ?? (darkScheme.matches ? 'dark' : 'light')) === 'dark'

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

/**
 * The camera at a stop looks back down the leg that led there, so the route so far runs
 * off into the distance. The first stop has no such leg and looks down the one leaving it.
 */
function cameraAt(index: number, container: HTMLElement) {
  const leg = legs[Math.max(index - 1, 0)]
  const far = index === 0 ? leg.at(-1)! : leg[0]
  return {
    center: POINTS[index],
    // The style's buildings start at zoom 15.
    zoom: 15.2,
    pitch: PITCH,
    bearing: bearing(POINTS[index], far),
    // Puts the stop low in the picture, which leaves the room above it for the distance.
    padding: { top: container.clientHeight * 0.4, bottom: 0, left: 0, right: 0 },
  }
}

function element(tag: string, className: string, text = '') {
  const made = document.createElement(tag)
  made.className = className
  made.textContent = text
  return made
}

/** A numbered dot with the stop's name and years beside it, as on the drawn map. */
function createMarker(stop: Stop, index: number, onSelect: (index: number) => void) {
  // For the pointer only: the buttons under the map are the control everyone can use.
  const marker = element('div', 'group flex cursor-pointer items-center gap-1.5 data-selected:z-10')
  marker.setAttribute('aria-hidden', 'true')
  const [name, years] = stop.marker
  const label = element(
    'span',
    // On a narrow map the labels in the distance would cover each other, so only the
    // selected stop keeps its label there.
    'hidden border border-ink bg-card px-1.5 py-0.5 font-mono text-[11px] leading-tight font-medium text-ink group-data-selected:block @md:block',
    name,
  )
  label.append(element('span', 'block text-muted', years))
  marker.append(
    element(
      'span',
      'grid size-6 place-items-center rounded-full bg-ink font-sans text-[11px] font-bold text-ground group-data-selected:bg-accent group-data-selected:text-on-accent',
      String(index + 1),
    ),
    label,
  )
  marker.addEventListener('click', () => onSelect(index))
  // Anchored so that the dot, not the label, sits on the place.
  return new Marker({ element: marker, anchor: 'left', offset: [-12, 0] }).setLngLat(POINTS[index])
}

type Options = {
  token: string
  /** The stop the map opens on. */
  selected: number
  /** A marker was clicked. */
  onSelect: (index: number) => void
  /** The map has drawn itself and can take over from the poster. */
  onReady: () => void
}

export type CareerMap = {
  /** Moves the camera to a stop and draws the route as far as it. */
  select: (index: number) => void
  stop: () => void
}

/**
 * Starts the map in `container`, or returns null if the browser cannot draw it. It reads
 * the route colour from the container's `outline-color`, so the theme stays in the CSS.
 *
 * The map opens a turn away from the selected stop's view and swings round to it once it
 * is shown. A visitor who prefers reduced motion gets no swing, cuts between stops and the
 * route drawn at once.
 */
export function startCareerMap(container: HTMLElement, options: Options): CareerMap | null {
  const { token, onSelect, onReady } = options
  let selected = options.selected

  let map: MapboxMap
  try {
    map = new MapboxMap({
      container,
      accessToken: token,
      style: 'mapbox://styles/mapbox/standard',
      config: { basemap: { ...BASEMAP, lightPreset: isDark() ? 'night' : 'day' } },
      maxPitch: PITCH,
      maxBounds: LIMITS,
      // The wheel scrolls the page, and so does one finger. The mouse drags the map; on a
      // touch screen two fingers do, and Mapbox says so if one is tried.
      scrollZoom: false,
      cooperativeGestures: true,
      // The site has no analytics, the map's own included.
      performanceMetricsCollection: false,
      locale: { 'Map.Title': home.map.description },
    })
  } catch {
    // No WebGL 2.
    return null
  }

  const markers = stops.map((stop, index) => createMarker(stop, index, onSelect).addTo(map))
  let loaded = false
  let stopped = false
  /** How much of the route is drawn, from 0 to 1. */
  let drawn = 0
  let frame = 0
  let firstMove: ReturnType<typeof setTimeout> | undefined

  function markSelected() {
    for (const [index, marker] of markers.entries()) {
      marker.getElement().toggleAttribute('data-selected', index === selected)
    }
  }

  function drawRouteTo(target: number, duration: number) {
    cancelAnimationFrame(frame)
    const from = drawn
    const start = performance.now()
    function step(now: number) {
      const t = duration ? Math.min((now - start) / duration, 1) : 1
      drawn = from + (target - from) * ease(t)
      // The trim hides the line from `drawn` to its end.
      for (const layer of ROUTE_LAYERS) map.setPaintProperty(layer, 'line-trim-offset', [drawn, 1])
      if (t < 1) frame = requestAnimationFrame(step)
    }
    step(start)
  }

  /** Where the hidden map waits: the selected stop's view, a turn away if it will swing. */
  function openingCamera() {
    const camera = cameraAt(selected, container)
    if (!reducedMotion.matches) camera.bearing += OPENING_TURN
    return camera
  }

  function show() {
    clearTimeout(firstMove)
    // The map went away because it could not load, and the poster carries on without it.
    if (stopped) return
    if (!loaded) {
      // Still hidden, so it can simply wait at the new stop.
      map.jumpTo(openingCamera())
      return
    }
    // Under reduced motion Mapbox turns the flight into a cut by itself.
    map.flyTo({ ...cameraAt(selected, container), duration: MOVE })
    drawRouteTo(PROGRESS[selected], reducedMotion.matches ? 0 : MOVE)
  }

  function applyTheme() {
    if (!loaded) return
    const dark = isDark()
    const accent = getComputedStyle(container).outlineColor
    map.setConfigProperty('basemap', 'lightPreset', dark ? 'night' : 'day')
    for (const layer of ROUTE_LAYERS) map.setPaintProperty(layer, 'line-color', accent)
    // The route glows in the dark theme only.
    map.setPaintProperty('route-glow', 'line-opacity', dark ? 0.55 : 0)
  }

  function stop() {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(frame)
    clearTimeout(firstMove)
    theme.disconnect()
    darkScheme.removeEventListener('change', applyTheme)
    map.remove()
  }

  const theme = new MutationObserver(applyTheme)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  darkScheme.addEventListener('change', applyTheme)
  markSelected()
  // Here and not in the options above, because those take no padding.
  map.jumpTo(openingCamera())

  // As soon as the style is in, so that all of this is part of the first view (see the top).
  map.on('style.load', () => {
    // The avenue is flat, and the camera never tilts far enough to see fog.
    map.setTerrain(null)
    map.setFog(null)
    map.addSource('route', {
      type: 'geojson',
      // Lets the line be trimmed by how far along it a point is.
      lineMetrics: true,
      data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: ROUTE } },
    })
    for (const [id, width, blur] of [
      ['route-glow', 18, 14],
      ['route', 5, 0],
    ] as const) {
      map.addLayer({
        id,
        type: 'line',
        source: 'route',
        // Above the roads, behind the buildings.
        slot: 'middle',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-width': width,
          'line-blur': blur,
          // Keeps its colour at night instead of dimming with the rest of the map.
          'line-emissive-strength': 1,
          'line-trim-offset': [0, 1],
        },
      })
    }
  })

  map.on('load', () => {
    loaded = true
    applyTheme()
    onReady()
    // The opening move waits for the fade, so that it is seen from its start.
    firstMove = setTimeout(show, reducedMotion.matches ? 0 : FADE)
  })

  // With no listener Mapbox logs every error to the console. If the map cannot even load,
  // for example because the token is refused, it goes away and the poster stays.
  map.on('error', () => {
    if (!loaded) stop()
  })

  return {
    select(index) {
      if (index === selected) return
      selected = index
      markSelected()
      show()
    },
    stop,
  }
}
