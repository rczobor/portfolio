import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { caseStudy } from './content/case-study.ts'
import { plans } from './content/demo-routes.ts'
import { home, stops } from './content/home.ts'
import { RoadPanel } from './Document.tsx'
import { WIDE } from './focus.ts'
import careerUrl from './generated/career.json?url'
import demoUrl from './generated/demo.json?url'
import { FitIcon, MinusIcon, NorthIcon, PlusIcon } from './icons.tsx'
import { ITEM, STOPS, type Item } from './items.ts'
import { illustration, illustrationPoints } from './map/illustration.ts'
import type { Packed } from './map/packed.ts'
import type { XY } from './map/project.ts'
import type { MapView, Target } from './map/view.ts'
import { getState, resetCamera, setCamera, useStore } from './store.ts'
import { isDark, onTheme } from './theme.ts'

const place = (stop: (typeof stops)[number]): XY => [stop.coordinates.longitude, stop.coordinates.latitude]
const office = (id: string) => place(stops.find((stop) => stop.id === id)!)
const route = (vehicle: string) => plans.find((plan) => plan.id === vehicle)!.route.map(([lon, lat]): XY => [lon, lat])
const { bridge, trip, credit } = caseStudy.demo
const bridgeLine = bridge.line.map(([lon, lat]): XY => [lon, lat])
const { figure } = caseStudy.built

const ALL_STOPS: Target = { points: stops.map(place) }

/** The area the map shows for an item. `above` is the room for the office's label, or for the end of the trip. */
function targetFor({ kind, stop }: Item): Target {
  if (kind === 'area') return { points: [...illustrationPoints, office('tesco')], maxZoom: 16.2, above: 56 }
  if (kind === 'route') return { points: [...route('van'), ...route('hgv')], above: 22 }
  if (!stop) return ALL_STOPS
  const [lon, lat] = office(stop)
  return { points: [[lon - 0.0046, lat - 0.0031], [lon + 0.0046, lat + 0.0031]], maxZoom: 15.7 }
}

/**
 * The map panel. The canvas, its code and the OpenStreetMap data all arrive after the
 * first paint; until then this is an empty sheet beside text that can already be read.
 */
export function Viewport() {
  const view = useStore((state) => state.view)
  const sel = useStore((state) => state.sel)
  const vehicle = useStore((state) => state.vehicle)
  const flight = useStore((state) => state.flight)
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const overlay = useRef<HTMLDivElement>(null)
  const scale = useRef<HTMLSpanElement>(null)
  const readout = useRef<HTMLSpanElement>(null)
  const started = useRef(false)
  const live = useRef<MapView | null>(null)
  const shown = useRef(false)
  const [map, setMap] = useState<MapView | null>(null)

  useEffect(() => {
    if (view !== 'editor' || started.current) return
    started.current = true
    const start = async () => {
      // Both sheets before the first frame: the map keeps to its sheets, so it has to know where they end.
      const [{ MapView }, career, south] = await Promise.all([
        import('./map/view.ts'),
        fetch(careerUrl).then((response) => response.json() as Promise<Packed>),
        fetch(demoUrl).then((response) => response.json() as Promise<Packed>),
      ])
      if (!root.current || !canvas.current || !overlay.current || !scale.current) return
      const created = new MapView({
        root: root.current,
        canvas: canvas.current,
        overlay: overlay.current,
        scale: scale.current,
        stops: stops.map((stop) => ({ id: stop.id, at: place(stop) })),
        demo: { routes: { van: route('van'), hgv: route('hgv') }, bridge: bridgeLine },
        onMove: setCamera,
        onReadout: ([lon, lat], zoom) => {
          if (readout.current) readout.current.textContent = `${lat.toFixed(5)}, ${lon.toFixed(5)}  z${zoom.toFixed(1)}`
        },
      })
      created.addRegion(career)
      created.addRegion(south)
      live.current = created
      setMap(created)
    }
    // After the frame that follows this one, so the text is painted before any of the map is fetched.
    requestAnimationFrame(() => setTimeout(() => void start(), 0))
  }, [view])

  useEffect(() => () => live.current?.destroy(), [])

  useEffect(() => {
    if (!map) return
    const apply = () => map.setTheme(isDark())
    apply()
    return onTheme(apply)
  }, [map])

  useEffect(() => {
    if (!map) return
    const wide = matchMedia(WIDE)
    // In the narrow layout the map is a strip, so it is turned to put north on the right: the
    // corridor then runs along the strip. The strip also leaves touch and the wheel to the page.
    const apply = () => map.setLayout(wide.matches ? 0 : 270, wide.matches)
    apply()
    wide.addEventListener('change', apply)
    return () => wide.removeEventListener('change', apply)
  }, [map])

  useEffect(() => {
    map?.setScene({ stop: ITEM[sel].stop ?? null, illustration: sel === 'built', vehicle })
  }, [map, sel, vehicle])

  // The edits' labels come and go with the selection: tell the map which HTML to keep in place.
  useLayoutEffect(() => {
    map?.refreshAnchors()
  }, [map, sel])

  useEffect(() => {
    if (!map) return
    const { cam, sel } = getState()
    const first = !shown.current
    shown.current = true
    if (cam) map.jump(cam)
    else map.show(targetFor(ITEM[sel]), !first)
  }, [map, flight])

  const activeStop = ITEM[sel].stop

  return (
    <div className="viewport live" ref={root} data-ready={map ? '' : undefined}>
      <canvas ref={canvas} tabIndex={0} role="application" aria-label={home.map.description} />
      <div className="overlay" ref={overlay}>
        {STOPS.map((stop) => (
          <div className="anchor" key={stop.id} data-lon={stop.coordinates.longitude} data-lat={stop.coordinates.latitude}>
            <a className="marker" href={`#${stop.id}`} data-stop={stop.id} aria-current={activeStop === stop.id ? 'true' : undefined}>
              <span className="marker-dot" />
              <span className="marker-label">
                <b>{stop.marker[0]}</b>
                <span>{stop.marker[1]}</span>
              </span>
            </a>
          </div>
        ))}
        {sel === 'built' && (
          <>
            <div className="anchor" data-lon={illustration.avoidLabel[0]} data-lat={illustration.avoidLabel[1]}>
              <span className="map-label avoid">{figure.avoidArea}</span>
            </div>
            <div className="anchor" data-lon={illustration.speedSign[0]} data-lat={illustration.speedSign[1]}>
              <span className="sign">{figure.speedLimit}</span>
            </div>
            <div className="anchor" data-lon={illustration.panel[0]} data-lat={illustration.panel[1]}>
              <RoadPanel />
            </div>
          </>
        )}
        {trip.map(({ label, point }) => (
          <div className="anchor" key={label} data-lon={point[0]} data-lat={point[1]}>
            <span className="pin">{label}</span>
          </div>
        ))}
        <div className="anchor" data-lon={(bridgeLine[0][0] + bridgeLine[1][0]) / 2} data-lat={(bridgeLine[0][1] + bridgeLine[1][1]) / 2}>
          <span className="map-label limit">
            {bridge.name} · {bridge.limit}
          </span>
        </div>
      </div>
      <span className="north" aria-hidden="true">
        N<NorthIcon />
      </span>
      <div className="zoom" role="group" aria-label="Map">
        <button type="button" aria-label="Zoom in" onClick={() => map?.zoomBy(1.6)}>
          <PlusIcon />
        </button>
        <button type="button" aria-label="Zoom out" onClick={() => map?.zoomBy(1 / 1.6)}>
          <MinusIcon />
        </button>
        <button type="button" aria-label="Reset view" onClick={resetCamera}>
          <FitIcon />
        </button>
      </div>
      <div className="map-foot">
        {sel === 'built' && <p className="map-caption">{figure.caption}</p>}
        <p className="map-info">
          <span className="readout" ref={readout} />
          <span className="scale" ref={scale} />
          <a href={credit.target.href}>{credit.label}</a>
        </p>
      </div>
    </div>
  )
}
