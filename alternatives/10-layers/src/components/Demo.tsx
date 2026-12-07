import { caseStudy } from '../content/case-study.ts'
import { plans } from '../content/demo-routes.ts'

const { demo } = caseStudy

/**
 * The vehicle switch and the selected vehicle's read-outs.
 *
 * The switch is a pair of radio buttons, and CSS draws the checked vehicle's route and
 * read-outs (`:has(:checked)`, see demo.css), so the demo works with JavaScript off. The
 * page has two of these, one beside each drawing; a few lines of script keep them in step.
 */
export function VehicleSwitch({ group }: { group: string }) {
  return (
    <fieldset className="vehicle">
      <legend>{demo.vehicleLabel}</legend>
      <div className="vehicle__options">
        {plans.map((plan, index) => (
          <label key={plan.id}>
            <input type="radio" name={`vehicle-${group}`} value={plan.id} defaultChecked={index === 0} data-vehicle-input />
            <span>{plan.button}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Readouts() {
  return (
    <div className="readouts">
      {plans.map((plan) => (
        <dl key={plan.id} data-only={plan.id}>
          {[
            [demo.readouts.distance, plan.distance],
            [demo.readouts.time, plan.time],
            [demo.bridge.name, plan.bridge],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ))}
    </div>
  )
}
