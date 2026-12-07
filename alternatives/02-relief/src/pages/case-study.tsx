import { caseStudy } from '../content/case-study.ts'
import { plans } from '../content/demo-routes.ts'
import { DemoMap } from './demo-map.tsx'
import { EditorFigure } from './editor-figure.tsx'
import { A, ReliefCanvas, SiteHeader, Text } from './parts.tsx'

const PAGE = 'case-study'

/**
 * The routing demo: one trip on a drawn map, a button for each vehicle, and the read-outs
 * of the chosen vehicle's route. Both routes were planned ahead and are saved with the
 * site. `client/case-study.ts` only moves `data-selected`; without JavaScript the buttons
 * hide and both vehicles' routes and read-outs show.
 */
function RoutingDemo() {
  const { demo } = caseStudy
  return (
    <div className="demo" data-demo data-selected={plans[0].id}>
      <div className="demo__map">
        <DemoMap />
        <A target={demo.credit.target} from={PAGE} className="demo__credit">
          {demo.credit.label}
        </A>
      </div>
      <div className="demo__panel">
        <fieldset className="segments needs-js">
          <legend className="sr-only">{demo.vehicleLabel}</legend>
          {plans.map((plan, index) => (
            <button key={plan.id} type="button" aria-pressed={index === 0} data-vehicle={plan.id}>
              {plan.button}
            </button>
          ))}
        </fieldset>
        <ul className="demo__readouts" aria-live="polite">
          {plans.map((plan) => (
            <li key={plan.id} data-vehicle={plan.id}>
              <p className="demo__vehicle">
                <span className="demo__swatch" aria-hidden="true" />
                {plan.button}
              </p>
              <dl>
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
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export function CaseStudy() {
  const { back, figures, facts, problem, built, demo, decisions, bug, footer } = caseStudy
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <ReliefCanvas />
      <SiteHeader page={PAGE} />

      <main id="main" className="doc study">
        <A target={back.target} from={PAGE} className="label study__back">
          {back.label}
        </A>
        <h1 className="display">{caseStudy.headline}</h1>

        {/* Written in reading order; where there is room the facts sit beside the rest. */}
        <div className="study__top">
          <p className="lede">{caseStudy.introduction}</p>
          <ul className="figures">
            {figures.map((item) => (
              <li key={item.label}>
                <p className="figures__figure">
                  <Text>{item.figure}</Text>
                </p>
                <p>{item.label}</p>
              </li>
            ))}
          </ul>
          <dl className="facts">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt className="label">{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <section className="row">
          <h2>{problem.heading}</h2>
          <div>
            <p>{problem.text}</p>
          </div>
        </section>

        <section className="row">
          <h2>{built.heading}</h2>
          <div>
            <p>{built.text}</p>
            <EditorFigure />
          </div>
        </section>

        <section className="row">
          <h2>{demo.heading}</h2>
          <div>
            <p>{demo.text}</p>
            <RoutingDemo />
          </div>
        </section>

        <section className="row">
          <h2>{decisions.heading}</h2>
          <ul className="decisions">
            {decisions.items.map((item) => (
              <li key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="row">
          <h2>{bug.heading}</h2>
          <div>
            <p>
              {bug.before}
              <A target={bug.link.target} from={PAGE}>
                {bug.link.label}
              </A>
              {bug.after}
            </p>
          </div>
        </section>
      </main>

      <footer className="doc study__footer">
        {footer.map((link) => (
          <A key={link.label} target={link.target} from={PAGE}>
            {link.label}
          </A>
        ))}
      </footer>
    </>
  )
}
