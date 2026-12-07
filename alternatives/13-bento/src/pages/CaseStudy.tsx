import { Bar } from '../components/Bar.tsx'
import { Contact } from '../components/Contact.tsx'
import { Demo } from '../components/Demo.tsx'
import { EditorFigure } from '../components/EditorFigure.tsx'
import { Figures } from '../components/Figures.tsx'
import { Link } from '../components/Text.tsx'
import { caseStudy } from '../content/case-study.ts'
import { home } from '../content/home.ts'

/** The Tesco case study, in the home page's tiles. */
export function CaseStudy() {
  const { facts, problem, built, decisions, bug, footer } = caseStudy
  const [back, next] = footer
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <main id="main" className="sheet study">
        <section className="tile hero">
          <Bar>
            <Link link={back} from="case-study" className="bar-back" />
          </Bar>
          <div className="lead-words">
            <p className="label">{home.work.items[0].title}</p>
            <h1>{caseStudy.headline}</h1>
          </div>
          <p className="lede">{caseStudy.introduction}</p>
        </section>

        <section className="tile figs">
          <Figures />
        </section>

        <section className="tile facts">
          <dl>
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="tile problem">
          <h2>{problem.heading}</h2>
          <p>{problem.text}</p>
        </section>

        <section className="tile built">
          <h2>{built.heading}</h2>
          <p>{built.text}</p>
        </section>

        <EditorFigure />

        <section className="tile demo demo-full" data-seen>
          <Demo from="case-study" />
        </section>

        <section className="group">
          <h2 className="vh">{decisions.heading}</h2>
          {decisions.items.map((item, index) => (
            <article key={item.title} className={`tile decision decision-${index + 1}`}>
              <p className="label" aria-hidden="true">
                {decisions.heading}
              </p>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </section>

        <section className="tile bug">
          <h2>{bug.heading}</h2>
          <p>
            {bug.before}
            <Link link={bug.link} from="case-study" className="text-link" />
            {bug.after}
          </p>
        </section>

        <nav className="tile next" aria-label="More work">
          <Link link={back} from="case-study" className="button" />
          <Link link={next} from="case-study" className="button button-main" />
        </nav>

        <Contact from="case-study" />
      </main>
    </>
  )
}
