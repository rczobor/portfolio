// The live map in the hero card: the stops and the route between them, seen along the
// avenue. See map-base.ts for what it shares with the other map and why it loads the way
// it does. Here that means the opening move keeps its zoom and tilt, so that the first view
// has already compiled every shader the move needs.

import { Marker } from 'mapbox-gl/esm'
import { bearing } from '../content/geo.ts'
import { home, type Stop, stops } from '../content/home.ts'
import { legs, stopProgress } from '../content/route.ts'
import { addRoute, element, reducedMotion, type Route, startMap } from './map-base.ts'

const lngLat = ({ coordinates }: Stop): [number, number] => [coordinates.longitude, coordinates.latitude]

const POINTS = stops.map(lngLat)
/** How much of the route is drawn when each stop is selected. */
const PROGRESS = stopProgress(legs)

/** How long the camera takes to reach a stop, and the route with it, in milliseconds. */
const MOVE = 2600
/** How long the map takes to fade in over the drawing (`duration-700` in LiveMap.tsx). */
const FADE = 700
/** The opening move swings round to its view from this many degrees off. */
const OPENING_TURN = -30
/**
 * The steepest the camera looks. It reaches the farthest stop from either end of the
 * avenue and stops short of the horizon, which has nothing to soften it with the fog off.
 */
const PITCH = 62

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

/** A numbered dot with the stop's name and years beside it, as on the drawn map. */
function createMarker(stop: Stop, index: number, onSelect: (index: number) => void) {
  // For the pointer only: the buttons under the map are the control everyone can use.
  const marker = element('div', 'group flex cursor-pointer items-center gap-1.5 opacity-100! data-selected:z-10')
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
 * Starts the map in `container`, or returns null if the browser cannot draw it.
 *
 * The map opens a turn away from the selected stop's view and swings round to it once it
 * is shown. A visitor who prefers reduced motion gets no swing, cuts between stops and the
 * route drawn at once.
 */
export function startCareerMap(container: HTMLElement, options: Options): CareerMap | null {
  let selected = options.selected
  let route: Route | undefined
  let firstMove: ReturnType<typeof setTimeout> | undefined

  const live = startMap(container, {
    token: options.token,
    title: home.map.description,
    view: { maxPitch: PITCH },
    onStyle: (map) => {
      route = addRoute(map, 'route', legs.flat())
    },
    onTheme: (theme) => route?.paint(theme),
    onReady: () => {
      options.onReady()
      // The opening move waits for the fade, so that it is seen from its start.
      firstMove = setTimeout(show, reducedMotion.matches ? 0 : FADE)
    },
  })
  if (!live) return null
  const { map, phase } = live

  const markers = stops.map((stop, index) => createMarker(stop, index, options.onSelect).addTo(map))

  function markSelected() {
    for (const [index, marker] of markers.entries()) {
      marker.getElement().toggleAttribute('data-selected', index === selected)
    }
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
    if (phase() === 'stopped') return
    if (phase() === 'loading') {
      // Still hidden, so it can simply wait at the new stop.
      map.jumpTo(openingCamera())
      return
    }
    // Under reduced motion Mapbox turns the flight into a cut by itself.
    map.flyTo({ ...cameraAt(selected, container), duration: MOVE })
    route?.drawTo(PROGRESS[selected], MOVE)
  }

  markSelected()
  // Here and not in the map's options, because those take no padding.
  map.jumpTo(openingCamera())

  return {
    select(index) {
      if (index === selected) return
      selected = index
      markSelected()
      show()
    },
    stop() {
      clearTimeout(firstMove)
      live.stop()
    },
  }
}
