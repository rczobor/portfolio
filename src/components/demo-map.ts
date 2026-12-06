// The live map of the case study's routing demo: one trip, both ways there with the selected
// vehicle's as the route, and the bridge the two differ over. See map-base.ts for what it shares
// with the hero's map and why it loads the way it does.

import { Marker } from 'mapbox-gl/esm'
import { caseStudy } from '../content/case-study.ts'
import { bounds, plans } from '../content/demo-routes.ts'
import type { Point } from '../content/geo.ts'
import { addRoute, element, type Route, startMap } from './map-base.ts'

const { demo } = caseStudy

/** How long a route takes to draw itself, in milliseconds, as on the drawing. */
const DRAW = 1100

const DOT = 'grid place-items-center rounded-full font-sans font-bold'

/** Marks a place with something for the pointer to see. The read-outs say it in words. */
function mark(point: Point, ...children: HTMLElement[]) {
  const marker = element('div', 'flex flex-col items-center gap-1 font-sans')
  marker.setAttribute('aria-hidden', 'true')
  marker.append(...children)
  return new Marker({ element: marker }).setLngLat([point[0], point[1]])
}

type Options = {
  token: string
  /** The `id` of the vehicle whose route the map opens on. */
  selected: string
  /** The room to keep clear around the routes on each side, in pixels. */
  padding: { top: number; right: number; bottom: number; left: number }
  /** The map has drawn itself and can take over from the poster. */
  onReady: () => void
}

export type DemoMap = {
  /** Draws the route of the vehicle with this `id` in place of the other. */
  select: (id: string) => void
  stop: () => void
}

/** Starts the map in `container`, or returns null if the browser cannot draw it. */
export function startDemoMap(container: HTMLElement, options: Options): DemoMap | null {
  let selected = options.selected
  const routes = new Map<string, Route>()
  /** Both ways there, always shown, as roads picked out in the colour of the page's boxes. */
  const roads: Route[] = []

  /** `duration` is how long the selected route takes to appear. The other goes at once. */
  function show(duration: number) {
    for (const [id, route] of routes) route.drawTo(id === selected ? 1 : 0, id === selected ? duration : 0)
  }

  const live = startMap(container, {
    token: options.token,
    title: demo.description,
    view: {
      bounds,
      fitBoundsOptions: { padding: options.padding },
      // Seen from straight above, north up, like the drawing it replaces.
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    },
    // A flat view has no use for buildings, and they would bring their shaders.
    basemap: { show3dObjects: false },
    onStyle: (map) => {
      for (const plan of plans) roads.push(addRoute(map, `${plan.id}-road`, plan.route))
      for (const plan of plans) routes.set(plan.id, addRoute(map, plan.id, plan.route))
    },
    onTheme: (theme) => {
      for (const road of roads) road.paint({ ...theme, accent: theme.casing })
      for (const route of routes.values()) route.paint(theme)
    },
    onReady: () => {
      for (const road of roads) road.drawTo(1, 0)
      // The drawing underneath already shows this route, so it is simply there.
      show(0)
      options.onReady()
    },
  })
  if (!live) return null

  const [start, end] = demo.bridge.line
  mark(
    [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2],
    element('span', 'bg-ground px-1.5 py-0.5 font-stretch-condensed text-[13px] leading-tight font-semibold text-ink', demo.bridge.name),
    // A limit sign: the one red thing on the map.
    element('span', `${DOT} size-[34px] border-[3px] border-limit bg-ground text-[11px] text-ink`, demo.bridge.limit),
    // An empty box of the label's height below keeps the badge itself on the bridge.
    element('span', 'h-[22px]'),
  ).addTo(live.map)
  for (const [index, { label }] of demo.trip.entries()) {
    // On the road, where the routes start and end, not at the address beside it.
    mark(plans[0].route.at(-index)!, element('span', `${DOT} size-[26px] bg-ink text-sm text-ground`, label)).addTo(
      live.map,
    )
  }

  return {
    select(id) {
      if (id === selected) return
      selected = id
      if (live.phase() === 'ready') show(DRAW)
    },
    stop: live.stop,
  }
}
