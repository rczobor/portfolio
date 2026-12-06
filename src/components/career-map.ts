// The live map that opens the home page: the stops and the route between them. It opens on one
// still view across the avenue with every stop in it. Choosing a stop glides the camera
// down to it while the route draws as far as that stop. See map-base.ts for what it shares
// with the other map and why it loads the way it does.

import { Marker } from 'mapbox-gl/esm'
import { bearing, distance } from '../content/geo.ts'
import { home, type Stop, stops } from '../content/home.ts'
import { legs, stopProgress } from '../content/route.ts'
import { addRoute, ease, element, reducedMotion, type Route, startMap } from './map-base.ts'
import { mapInsets } from './map-insets.ts'

const lngLat = ({ coordinates }: Stop): [number, number] => [coordinates.longitude, coordinates.latitude]

const POINTS = stops.map(lngLat)
/** How much of the route is drawn when each stop is selected. */
const PROGRESS = stopProgress(legs)

/** How far the camera leans over the whole route. Low enough to keep the horizon out of sight. */
const PITCH = 55
/** How much of the room the page's boxes leave, across and down, the stops span. */
const SPAN = 0.78
/** The map's credit is a line along the foot of that room, which a stop's label keeps above. */
const CREDIT = 22
/**
 * The route keeps this many pixels to the right of its way, as traffic does. It goes down the
 * avenue and comes back up it, and would otherwise cover itself.
 */
const SIDE = 4
/** How far Mapbox's camera stands from the middle of its picture, in heights of the map. */
const CAMERA_DISTANCE = 1.5
/** What one pixel covers at zoom 0 on the equator, in metres. */
const EQUATOR_METRES_PER_PIXEL = 78271.5

/** How close the camera comes to a chosen stop. The style's 3D buildings stand from here. */
const CLOSE_ZOOM = 15.4
/** How far it leans there. */
const CLOSE_PITCH = 62
/**
 * At every stop the camera faces up the avenue, turned this many degrees from it. Being the
 * same at each stop, a move between them never swings the camera round.
 */
const CLOSE_TURN = 24
/** At most how far a move between stops rises, in zoom levels, and tips the camera, in degrees. */
const RISE = 0.9
const TIP = 14

/** The two stops farthest apart, the southern one first, so that north stays near the top. */
const ENDS = POINTS.flatMap((from, index) => POINTS.slice(index + 1).map((to) => [from, to]))
  .reduce((widest, pair) => (distance(pair[0], pair[1]) > distance(widest[0], widest[1]) ? pair : widest))
  .toSorted((a, b) => a[1] - b[1])
/** Which way the avenue runs, from its southern end. */
const AVENUE = bearing(ENDS[0], ENDS[1])

/** The room kept clear on each side of the map, in pixels, which moves what the camera looks at. */
type Padding = { top: number; right: number; bottom: number; left: number }
type Camera = { center: [number, number]; zoom: number; pitch: number; bearing: number; padding: Padding }

/**
 * The one view: every stop in the picture, with the route running from corner to corner of
 * the room the page's boxes leave (see `mapInsets`), up from the left. It is worked out from
 * the stops and the size of that room, so a new stop or another screen needs nothing here.
 */
function overview(container: HTMLElement): Camera {
  const [south, north] = ENDS
  const insets = mapInsets(container)
  const padding = { ...insets, bottom: insets.bottom + CREDIT }
  const lean = (PITCH * Math.PI) / 180
  const across = Math.max(container.clientWidth - padding.left - padding.right, 1) * SPAN
  const up = Math.max(container.clientHeight - padding.top - padding.bottom, 1) * SPAN
  // The avenue's angle from straight ahead on the ground. The camera leans, so what runs up
  // the picture is drawn shorter than what runs across it.
  const slant = Math.atan2(across * Math.cos(lean), up)
  // Half the avenue's length in pixels, were both its ends as far from the camera as the
  // middle of the picture is.
  const half = across / (2 * Math.sin(slant))
  // But the southern end is nearer and so drawn larger, and the northern one smaller: by
  // this much for each pixel of ground between an end and the middle.
  const nearer = (Math.cos(slant) * Math.sin(lean)) / (CAMERA_DISTANCE * container.clientHeight)
  const toSouth = half / (1 + half * nearer)
  const toNorth = half / (1 - half * nearer)
  const along = toSouth / (toSouth + toNorth)
  const center: [number, number] = [south[0] + (north[0] - south[0]) * along, south[1] + (north[1] - south[1]) * along]
  const metresPerPixel = distance(south, north) / (toSouth + toNorth)
  const latitude = (center[1] * Math.PI) / 180
  return {
    center,
    zoom: Math.log2((EQUATOR_METRES_PER_PIXEL * Math.cos(latitude)) / metresPerPixel),
    pitch: PITCH,
    bearing: AVENUE - (slant * 180) / Math.PI,
    padding,
  }
}

/**
 * Close to a stop, with the avenue running on beyond it. The stop sits in the middle of the
 * room the boxes leave, and of what more is to be kept clear this close (`--close-*`).
 */
function closeUp(index: number, container: HTMLElement): Camera {
  const insets = mapInsets(container)
  const close = mapInsets(container, 'close')
  return {
    center: POINTS[index],
    zoom: CLOSE_ZOOM,
    pitch: CLOSE_PITCH,
    bearing: AVENUE - CLOSE_TURN,
    padding: { ...insets, bottom: insets.bottom + close.bottom, left: insets.left + close.left },
  }
}

/** A move takes longer the farther it goes, in milliseconds. */
const moveTime = (metres: number) => Math.min(Math.max(1400 + metres * 0.45, 1600), 2800)

/**
 * A numbered dot, as in the map's key (see CareerMap.tsx), which names the stop. Where the
 * key is not on the map, the stop's name and years stand beside the dot.
 */
function createMarker(stop: Stop, index: number, onSelect: (index: number) => void) {
  // For the pointer only: the buttons of the key are the control everyone can use.
  // Mapbox moves the marker itself about, so what is styled and animated is the dot in it.
  const marker = element('div', 'group relative cursor-pointer data-selected:z-10')
  marker.setAttribute('aria-hidden', 'true')
  const [name, years] = stop.marker
  // Out of the marker's own box, so that the dot alone sits on the place.
  const label = element(
    'span',
    'absolute top-1/2 left-full ml-1.5 -translate-y-1/2 bg-ground px-1.5 py-1 font-sans text-[15px] leading-[1.15] font-semibold whitespace-nowrap text-ink font-stretch-condensed wide:hidden',
    name,
  )
  label.append(element('span', 'block text-[13px] font-medium text-muted', years))
  const dot = element(
    'span',
    'relative grid size-[26px] place-items-center rounded-full border-2 border-ink bg-ground font-sans text-sm font-bold text-ink group-data-selected:border-ground group-data-selected:bg-accent group-data-selected:text-on-accent',
    String(index + 1),
  )
  dot.append(element('span', 'pointer-events-none absolute -inset-0.5 rounded-full border-2 border-accent opacity-0'))
  marker.append(dot, label)
  marker.addEventListener('click', () => onSelect(index))
  return new Marker({ element: marker }).setLngLat(POINTS[index])
}

type Options = {
  token: string
  /** The stop the map opens on. */
  selected: number
  /** A marker was clicked. The map has already moved to its stop. */
  onSelect: (index: number) => void
  /** The map has drawn itself and can be shown. */
  onReady: () => void
  /** The map could not load and has removed itself. */
  onFail: () => void
}

export type CareerMap = {
  /** Moves the camera to a stop and draws the route as far as it, the selected one included. */
  select: (index: number) => void
  stop: () => void
}

/**
 * Starts the map in `container`, or returns null if the browser cannot draw it.
 *
 * It opens over the whole route, already drawn to the selected stop, and a stop chosen before
 * it is shown is moved to once it is. A visitor who prefers reduced motion gets cuts instead of
 * moves and the route redrawn at once.
 */
export function startCareerMap(container: HTMLElement, options: Options): CareerMap | null {
  let selected = options.selected
  /** Whether the camera is at the selected stop rather than over the whole route. */
  let close = false
  /** Whether the visitor has moved the map since the camera last set off for a stop. */
  let strayed = false
  /** Whether the map has been handed over to be shown. */
  let shown = false
  /** A stop chosen while the map was hidden, which it moves to once it is shown. */
  let chosen: number | undefined
  let route: Route | undefined
  let flight = 0
  const { padding: _, ...opening } = overview(container)

  const live = startMap(container, {
    token: options.token,
    title: home.map.description,
    view: { ...opening, maxPitch: CLOSE_PITCH },
    onStyle: (map) => {
      route = addRoute(map, 'route', legs.flat(), SIDE)
    },
    onTheme: (theme) => route?.paint(theme),
    onReady: () => {
      // Up close the style draws 3D buildings and their shadows, whose shaders would each
      // freeze the first move to a stop (see map-base.ts). So the hidden map looks at a
      // stop up close first, which compiles them now, and then returns to its opening view.
      // Measured: the first stop's close-up needs every shader that the others and the
      // moves between them do.
      map.jumpTo(closeUp(0, container))
      map.once('idle', () => {
        map.jumpTo(overview(container))
        map.once('idle', show)
      })
    },
    onFail: options.onFail,
  })
  if (!live) return null
  const { map } = live

  const markers = stops.map((stop, index) =>
    createMarker(stop, index, (index) => {
      select(index)
      options.onSelect(index)
    }).addTo(map),
  )

  function markSelected() {
    for (const [index, marker] of markers.entries()) {
      marker.getElement().toggleAttribute('data-selected', index === selected)
    }
  }

  const target = () => (close ? closeUp(selected, container) : overview(container))

  function show() {
    shown = true
    route?.drawTo(PROGRESS[selected], 0)
    options.onReady()
    if (chosen !== undefined) select(chosen)
    // Fetches the ground around each stop and on the way there, ahead of a move. Not for
    // cuts: Mapbox makes every move a cut under reduced motion, and a preload one then fails.
    if (reducedMotion.matches) return
    for (const index of POINTS.keys()) map.easeTo({ ...closeUp(index, container), preloadOnly: true })
  }

  function current(): Camera {
    const { lng, lat } = map.getCenter()
    const { top = 0, right = 0, bottom = 0, left = 0 } = map.getPadding()
    return {
      center: [lng, lat],
      zoom: map.getZoom(),
      pitch: map.getPitch(),
      bearing: map.getBearing(),
      padding: { top, right, bottom, left },
    }
  }

  /** The chosen stop's dot sends out a ring once the camera is there. */
  function ring() {
    if (reducedMotion.matches) return
    const dot = markers[selected].getElement().firstElementChild
    dot?.animate([{ scale: 1 }, { scale: 1.3 }, { scale: 1 }], { duration: 450, easing: 'ease-out' })
    dot?.lastElementChild?.animate(
      [
        { scale: 1, opacity: 0.9 },
        { scale: 2.8, opacity: 0 },
      ],
      { duration: 900, easing: 'ease-out' },
    )
  }

  /**
   * Moves the camera to `to`. A long move between stops rises and tips the camera towards
   * the ground on the way, so the ground slides by at a calm speed, then comes back down.
   */
  function fly(to: Camera, duration: number) {
    cancelAnimationFrame(flight)
    const from = current()
    // The short way round.
    const turn = ((to.bearing - from.bearing + 540) % 360) - 180
    // A move that already zooms in a long way needs no rise.
    const height =
      Math.min(distance(from.center, to.center) / 2000, 1) * Math.max(1 - Math.abs(to.zoom - from.zoom) / 1.5, 0)
    // Timed from the first frame: a frame's time can be earlier than the click that asked for it.
    let start: number | undefined
    function step(now: number) {
      start ??= now
      const t = Math.min((now - start) / duration, 1)
      const along = ease(t)
      const arc = Math.sin(Math.PI * t) * height
      const between = (a: number, b: number) => a + (b - a) * along
      map.jumpTo({
        center: [between(from.center[0], to.center[0]), between(from.center[1], to.center[1])],
        zoom: between(from.zoom, to.zoom) - RISE * arc,
        pitch: between(from.pitch, to.pitch) - TIP * arc,
        bearing: from.bearing + turn * along,
        padding: {
          top: between(from.padding.top, to.padding.top),
          right: between(from.padding.right, to.padding.right),
          bottom: between(from.padding.bottom, to.padding.bottom),
          left: between(from.padding.left, to.padding.left),
        },
      })
      if (t < 1) flight = requestAnimationFrame(step)
      else ring()
    }
    flight = requestAnimationFrame(step)
  }

  function select(index: number) {
    // While the map is hidden, it keeps the view its picture shows, and moves once shown.
    if (!shown) {
      chosen = index
      return
    }
    if (index === selected && close && !strayed) return
    strayed = false
    selected = index
    close = true
    markSelected()
    const to = closeUp(selected, container)
    if (reducedMotion.matches) {
      map.jumpTo(to)
      route?.drawTo(PROGRESS[selected], 0)
      return
    }
    const duration = moveTime(distance(current().center, to.center))
    fly(to, duration)
    route?.drawTo(PROGRESS[selected], duration)
  }

  markSelected()
  // A drag or a pinch takes over from a move, and choosing the same stop again goes back.
  // Only one that moves the map: a click on a marker or a one-finger scroll does not.
  map.on('movestart', ({ originalEvent }) => {
    if (!originalEvent) return
    cancelAnimationFrame(flight)
    strayed = true
  })
  // The views depend on the map's size, so a resize sets the current one again.
  map.on('resize', () => {
    if (!shown) return
    cancelAnimationFrame(flight)
    map.jumpTo(target())
  })
  map.once('remove', () => cancelAnimationFrame(flight))

  return {
    select,
    stop: live.stop,
  }
}
