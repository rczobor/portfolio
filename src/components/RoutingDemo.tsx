import { useEffect, useState } from 'react'
import { caseStudy } from '../content/case-study.ts'
import { plans } from '../content/demo-routes.ts'
import { A } from './A.tsx'
import { DemoPoster, MARGIN_SHARE } from './DemoPoster.tsx'
import { SEGMENT } from './layout.ts'
import { MapFrame, useLiveMap } from './LiveMap.tsx'

/**
 * The routing demo: one trip on a map, a button for each vehicle, and the read-outs of the
 * selected vehicle's route. Both routes were planned ahead and are saved with the site, so
 * nothing is worked out here. Without JavaScript the buttons hide and both vehicles'
 * read-outs are listed.
 *
 * The map starts as a drawing and the live map loads over it, as in the hero.
 */
export function RoutingDemo() {
  const { demo } = caseStudy
  const [selected, setSelected] = useState(plans[0].id)

  const { containerRef, map, live } = useLiveMap(async () => {
    const { startDemoMap } = await import('./demo-map.ts')
    return (container, token, onReady) =>
      startDemoMap(container, { token, selected, padding: container.clientWidth * MARGIN_SHARE, onReady })
  })
  // Also catches a vehicle chosen while the map was on its way.
  useEffect(() => map?.select(selected), [map, selected])

  return (
    <div className="max-w-[680px] border border-ink bg-card">
      <div className="relative">
        <MapFrame poster={<DemoPoster selected={selected} hidden={live} />} containerRef={containerRef} live={live} />
        {/* The live map carries its own credits. */}
        {!live && (
          <A
            target={demo.credit.target}
            className="absolute right-0 bottom-0 inline-flex min-h-6 items-center bg-card/80 px-1.5 text-[11px] text-ink"
          >
            {demo.credit.label}
          </A>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-ink px-5 py-[18px]">
        <fieldset className="flex min-w-0 pt-px pl-px noscript:hidden">
          <legend className="sr-only">{demo.vehicleLabel}</legend>
          {plans.map((plan) => (
            <button
              key={plan.id}
              type="button"
              aria-pressed={plan.id === selected}
              onClick={() => setSelected(plan.id)}
              className={SEGMENT}
            >
              {plan.button}
            </button>
          ))}
        </fieldset>
        <ul aria-live="polite" className="flex flex-col noscript:gap-5">
          {plans.map((plan) => (
            <li
              key={plan.id}
              data-selected={plan.id === selected}
              className="data-[selected=false]:hidden noscript:data-[selected=false]:block"
            >
              <p className="mb-2 hidden text-sm font-medium noscript:block">{plan.button}</p>
              <dl className="flex flex-wrap gap-x-7 gap-y-3 font-mono text-[13px] font-medium">
                {[
                  [demo.readouts.distance, plan.distance],
                  [demo.readouts.time, plan.time],
                  [demo.bridge.name, plan.bridge],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="mb-1 text-muted uppercase">{label}</dt>
                    <dd className="text-[17px]">{value}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
