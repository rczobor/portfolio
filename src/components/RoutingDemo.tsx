import { type ReactNode, useEffect, useState } from 'react'
import { caseStudy } from '../content/case-study.ts'
import { plans } from '../content/demo-routes.ts'
import { DemoPoster, drawingPadding } from './DemoPoster.tsx'
import { BOX, CHOICE, DATA, MAP_ROOM, TEXT, TITLE } from './layout.ts'
import { MapFrame, useLiveMap } from './LiveMap.tsx'
import { MapCredit, Sheet } from './Sheet.tsx'

/**
 * The top of the case study: the routing demo's map, the page's title box on it
 * (`children`), and the demo's box after that, so that a visitor learns what the page is
 * before being asked to try anything. The demo is one trip on the map, a button for each vehicle,
 * and the read-outs of the selected vehicle's route. Both routes were planned ahead and are
 * saved with the site, so nothing is worked out here. Without JavaScript the buttons hide
 * and both vehicles' read-outs are listed.
 *
 * The map starts as a drawing and the live map loads over it.
 */
export function RoutingSheet({ children }: { children: ReactNode }) {
  const { demo } = caseStudy
  const [selected, setSelected] = useState(plans[0].id)

  const { containerRef, map, live } = useLiveMap(
    () => import('./demo-map.ts'),
    ({ startDemoMap }, container, token, onReady) =>
      startDemoMap(container, { token, selected, padding: drawingPadding(container), onReady }),
  )
  useEffect(() => map?.select(selected), [map, selected])

  return (
    <Sheet
      band="h-[min(390px,85svh)]"
      // On a wide screen the boxes are a column on the left, and the map keeps to the rest.
      // The box at the map's foot on a phone is the title box. `--map-foot` is a little more
      // than its height, so that the vehicle buttons start inside the first screen too.
      className={`${MAP_ROOM} [--map-foot:200px] wide:[--map-left:calc(var(--box)_+_80px)]`}
      map={
        <MapFrame
          poster={
            <>
              <DemoPoster selected={selected} hidden={live} />
              {/* The live map carries its own credits. */}
              {!live && <MapCredit links={[demo.credit]} />}
            </>
          }
          containerRef={containerRef}
          live={live}
        />
      }
    >
      {children}
      <section
        // On a wide screen it joins the title box above it, as one column on the map.
        className={`${BOX} flex flex-col px-[26px] pt-6 wide:col-start-1 wide:row-start-2 wide:self-start wide:px-8 wide:pt-8 wide:pb-7 wide:before:absolute wide:before:inset-x-8 wide:before:top-0 wide:before:border-t wide:before:border-ink`}
      >
        <fieldset className="flex min-w-0 border-2 border-ink noscript:hidden">
          <legend className="sr-only">{demo.vehicleLabel}</legend>
          {plans.map((plan) => (
            <button
              key={plan.id}
              type="button"
              aria-pressed={plan.id === selected}
              onClick={() => setSelected(plan.id)}
              className={`${CHOICE} min-h-[50px] flex-1 text-[17px] font-bold`}
            >
              {plan.button}
            </button>
          ))}
        </fieldset>
        <ul aria-live="polite" className="flex flex-col pt-4 noscript:gap-5 noscript:pt-0">
          {plans.map((plan) => (
            <li
              key={plan.id}
              data-selected={plan.id === selected}
              className="data-[selected=false]:hidden noscript:data-[selected=false]:block"
            >
              <p className="mb-2 hidden text-[17px] font-bold noscript:block">{plan.button}</p>
              <dl className="flex flex-wrap gap-x-[22px] gap-y-3">
                {[
                  [demo.readouts.distance, plan.distance],
                  [demo.readouts.time, plan.time],
                  [demo.bridge.name, plan.bridge],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className={`${DATA} text-base`}>{label}</dt>
                    <dd className={`${TITLE} mt-0.5 text-lg`}>{value}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
        <h2 className={`${TITLE} pt-6 text-[19px] leading-[1.2]`}>{demo.heading}</h2>
        <p className={`${TEXT} pt-1.5 text-muted`}>{demo.text}</p>
      </section>
    </Sheet>
  )
}
