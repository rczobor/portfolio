import { caseStudy } from '../content/case-study.ts'
import { cv } from '../content/cv.ts'
import { A } from './A.tsx'
import { Contact, Header } from './Chrome.tsx'
import { Readouts, VehicleSwitch } from './Demo.tsx'
import { LAYERS, Stack, StackDefs } from './Stack.tsx'

const PAGE = 'case-study'
const { built, problem, demo, decisions, bug } = caseStudy

// The sentence the drawing is built on, and the rest of the paragraph it opens.
const [SPINE, APPLICATION, USERS, EDITS] = built.text.match(/[^.]+\.\s*/g)!.map((sentence) => sentence.trim())
// "Tesco plans its deliveries from travel times between depots, stores and customers."
const [DELIVERIES] = problem.text.match(/[^.]+\./)!
// The CV's line on base map updates: its bold opening and the rest of the sentence.
const BASE_MAP = cv.experience[0].bullets[3].join('')

const Credit = () => (
  <A target={demo.credit.target} page={PAGE} className="credit">
    {demo.credit.label}
  </A>
)

export function CaseStudyPage() {
  const [base, rules, routes, app] = LAYERS
  return (
    <>
      <Header page={PAGE} />
      <main id="content">
        <StackDefs />

        <header className="page intro">
          <A target={caseStudy.back.target} page={PAGE} className="back">
            {caseStudy.back.label}
          </A>
          <h1>{caseStudy.headline}</h1>
          <p className="lead">{caseStudy.introduction}</p>
          <dl className="facts">
            {caseStudy.facts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
          <ul className="figures">
            {caseStudy.figures.map(({ figure, label }) => (
              <li key={figure}>
                <strong>{figure}</strong>
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </header>

        <section className="page block" aria-labelledby="problem">
          <h2 id="problem" className="ticked">
            {problem.heading}
          </h2>
          <p className="prose">{problem.text}</p>
        </section>

        {/* The drawing. As the reader scrolls, stack.ts lifts the sheets apart and lights
            the one being read about; without it the sheets are drawn apart, all labelled. */}
        <section className="page built demo-scope" aria-labelledby="built" data-stack data-focus="all">
          <h2 id="built" className="ticked">
            {built.heading}
          </h2>
          <p className="spine">{SPINE}</p>

          <figure className="built__figure">
            <div className="plate">
              <Stack view="exploded" />
            </div>
            <figcaption>
              {built.figure.caption} <Credit />
            </figcaption>
          </figure>

          <ol className="built__steps">
            <li className="step" data-step="1">
              <h3>
                <span className="step__number">{base.number}</span> {base.name}
              </h3>
              <p>{BASE_MAP}</p>
            </li>
            <li className="step" data-step="2">
              <h3>
                <span className="step__number">{rules.number}</span> {rules.name}
              </h3>
              <p>{USERS}</p>
            </li>
            <li className="step" data-step="3">
              <h3>
                <span className="step__number">{routes.number}</span> {routes.name}
              </h3>
              <p>{DELIVERIES}</p>
              <VehicleSwitch group="stack" />
              <Readouts />
            </li>
            <li className="step" data-step="4">
              <h3>
                <span className="step__number">{app.number}</span> {app.name}
              </h3>
              <p>
                {APPLICATION} {EDITS}
              </p>
            </li>
          </ol>
        </section>

        <section className="page block try demo-scope" aria-labelledby="try">
          <h2 id="try" className="ticked">
            {demo.heading}
          </h2>
          <div className="try__body">
            <div className="try__text">
              <p className="prose">{demo.text}</p>
              <VehicleSwitch group="flat" />
              <Readouts />
            </div>
            <figure className="try__figure" aria-label={demo.description}>
              <div className="plate">
                <Stack view="flat" />
              </div>
              <figcaption>
                <Credit />
              </figcaption>
            </figure>
          </div>
          <p className="sr-only" role="status" data-vehicle-status />
        </section>

        <section className="page block" aria-labelledby="decisions">
          <h2 id="decisions" className="ticked">
            {decisions.heading}
          </h2>
          <ul className="decisions">
            {decisions.items.map((item) => (
              <li key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="page block" aria-labelledby="bug">
          <h2 id="bug" className="ticked">
            {bug.heading}
          </h2>
          <p className="prose">
            {bug.before}
            <A target={bug.link.target} page={PAGE}>
              {bug.link.label}
            </A>
            {bug.after}
          </p>
        </section>

        <nav className="page onward" aria-label="More work">
          {caseStudy.footer.map((link) => (
            <A key={link.label} target={link.target} page={PAGE}>
              {link.label}
            </A>
          ))}
        </nav>
      </main>
      <Contact page={PAGE} />
    </>
  )
}
