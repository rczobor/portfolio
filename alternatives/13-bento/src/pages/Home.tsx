import { Bar } from '../components/Bar.tsx'
import { CareerTile } from '../components/CareerTile.tsx'
import { Contact } from '../components/Contact.tsx'
import { Demo } from '../components/Demo.tsx'
import { Figures } from '../components/Figures.tsx'
import { Link } from '../components/Text.tsx'
import { caseStudy } from '../content/case-study.ts'
import { cv } from '../content/cv.ts'
import { home } from '../content/home.ts'
import { site } from '../content/site.ts'
import maps from '../generated/maps.json'

const sentences = (text: string) => text.split(/(?<=\.) /)

/**
 * The home page: one grid of tiles. They are written in the order a desktop reads them;
 * the stylesheet places each by name at every width (`grid-template-areas`).
 */
export function Home() {
  const { hero, work, projects } = home
  const [tesco] = work.items
  const [statement, , specialism] = sentences(cv.profile)
  // The CV's line about open source is its one project without an address of its own.
  const openSource = cv.projects.find((project) => project.href === null)
  // The last sentence of the CV's last Tesco bullet: the fix behind the link.
  const leak = sentences(cv.experience[0].bullets.at(-1)?.[1] ?? '').at(-1)
  // The skills tile takes its heading from the case study's fact of the same name.
  const stack = caseStudy.facts.find((fact) => fact.label === 'Stack')

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <main id="main" className="sheet home">
        <section className="tile lead">
          <Bar>
            <p className="bar-name">{site.name}</p>
            <nav aria-label="Sections">
              {[...site.nav, site.cv].map((link) => (
                <Link key={link.label} link={link} from="home" />
              ))}
            </nav>
          </Bar>
          <div className="lead-words">
            <p className="label">{hero.label}</p>
            <h1>{hero.headline}</h1>
          </div>
          <div className="lead-more">
            <p className="lede">{hero.paragraph}</p>
            <p className="actions">
              <Link link={hero.primary} from="home" className="button button-main" />
              <Link link={hero.secondary} from="home" className="button" />
            </p>
          </div>
        </section>

        <CareerTile />

        <section className="tile figs">
          <h2 className="label">{tesco.title}</h2>
          <Figures />
          <Link link={tesco.link} from="home" className="stretch" />
        </section>

        <section className="group">
          <h2 className="vh">{work.label}</h2>
          {work.items.map((item, index) => (
            <article key={item.title} className={`tile work work-${index + 1}`} id={index === 0 ? 'work' : undefined}>
              <p className="label" aria-hidden="true">
                {work.label}
              </p>
              <h3>{item.title}</h3>
              <p className="soft">{item.role}</p>
              <p>{item.text}</p>
              <Link link={item.link} from="home" className="stretch" />
            </article>
          ))}
        </section>

        <section className="tile demo" data-seen>
          <Demo from="home" />
        </section>

        <section className="tile contour">
          <canvas data-topo aria-hidden="true" />
          <svg
            className="contour-still"
            viewBox={`0 0 ${maps.contours.size.join(' ')}`}
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <use href="./maps/contours.svg#lines" />
          </svg>
          <p className="statement">{statement}</p>
          <p>{specialism}</p>
        </section>

        <section className="group">
          <h2 className="vh">{projects.label}</h2>
          {projects.items.map((item, index) => (
            <article key={item.title} className={`tile project project-${index + 1}`} id={index === 0 ? 'projects' : undefined}>
              <p className="label" aria-hidden="true">
                {projects.label}
              </p>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
              <p className="soft">{item.stack}</p>
              <Link link={item.link} from="home" className="stretch" />
            </article>
          ))}
        </section>

        {openSource && (
          <section className="tile oss">
            <h2 className="label">{openSource.name}</h2>
            <p className="statement">{openSource.text}</p>
            <p>
              {leak} <Link link={caseStudy.bug.link} from="home" className="text-link" />
            </p>
          </section>
        )}

        <section className="tile stack">
          <h2 className="label">{stack?.label}</h2>
          <div className="skills">
            {cv.skills.map((group) => (
              <div key={group.label}>
                <h3>{group.label}</h3>
                <ul>
                  {group.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <Contact from="home" />
      </main>
    </>
  )
}
