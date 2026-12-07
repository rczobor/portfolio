import { caseStudy } from '../content/case-study.ts'
import { home, stops } from '../content/home.ts'
import { A } from './A.tsx'
import { Contact, Header } from './Chrome.tsx'
import { Strata } from './Strata.tsx'

const PAGE = 'home'
const { hero, work, projects } = home
const { credit } = caseStudy.demo

export function HomePage() {
  return (
    <>
      <Header page={PAGE} />
      <main id="content">
        <div className="page cover">
          <section className="hero">
            <p className="hero__label">{hero.label}</p>
            <h1>{hero.headline}</h1>
            <p className="lead">{hero.paragraph}</p>
            <p className="actions">
              <A target={hero.primary.target} page={PAGE} className="button button--solid">
                {hero.primary.label}
              </A>
              <A target={hero.secondary.target} page={PAGE} className="button">
                {hero.secondary.label}
              </A>
            </p>
          </section>

          <figure className="cover__figure">
            <div className="plate">
              <Strata />
            </div>
            <figcaption>
              {home.map.description}.{' '}
              <A target={credit.target} page={PAGE} className="credit">
                {credit.label}
              </A>
            </figcaption>
          </figure>

          <section className="career" aria-labelledby="career">
            <h2 id="career" className="sr-only">
              Career
            </h2>
            {/* Newest first, in the order of the sheets from the top. */}
            <ol reversed>
              {stops.toReversed().map((stop) => (
                <li key={stop.id} data-stop={stop.id}>
                  <p className="career__years">{stop.years}</p>
                  <div>
                    <h3>{stop.title}</h3>
                    <p>{stop.text}</p>
                    <A target={stop.link.target} page={PAGE}>
                      {stop.link.label}
                    </A>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section id="work" className="page block" aria-labelledby="work-heading">
          <h2 id="work-heading" className="ticked">
            {work.label}
          </h2>
          <ol className="work">
            {work.items.map((item) => (
              <li key={item.number}>
                <span className="work__number">{item.number}</span>
                <div className="work__title">
                  <h3>{item.title}</h3>
                  <p>{item.role}</p>
                </div>
                <p className="work__text">{item.text}</p>
                <A target={item.link.target} page={PAGE}>
                  {item.link.label}
                </A>
              </li>
            ))}
          </ol>
        </section>

        <section id="projects" className="page block" aria-labelledby="projects-heading">
          <h2 id="projects-heading" className="ticked">
            {projects.label}
          </h2>
          <ul className="projects">
            {projects.items.map((item) => (
              <li key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
                <p className="projects__stack">{item.stack}</p>
                <A target={item.link.target} page={PAGE}>
                  {item.link.label}
                </A>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Contact page={PAGE} />
    </>
  )
}
