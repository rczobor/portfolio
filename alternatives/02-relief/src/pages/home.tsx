import { home, stops } from '../content/home.ts'
import { A, ReliefCanvas, SiteHeader } from './parts.tsx'

const PAGE = 'index'

/**
 * The opening film: the hero and one chapter for each employer, in order of time. Each
 * chapter is an ordinary section whose text pins while it passes, so scrolling, links and
 * the keyboard all work natively; `relief/film.ts` only reads the scroll position to move
 * the camera. Where the landscape cannot run, the chapters are a plain list.
 */
function Film() {
  const { hero } = home
  return (
    <div className="film" data-film>
      {/* The progress ticks on the right edge: one link for each chapter after the hero. */}
      <nav className="ticks" aria-label="Career">
        <div className="ticks__list">
          {stops.map((stop) => (
            <a key={stop.id} href={`#${stop.id}`} data-tick={stop.id}>
              <span>{stop.button}</span>
            </a>
          ))}
        </div>
      </nav>

      <section className="chapter chapter--hero" data-chapter>
        <div className="chapter__pin">
          <div className="chapter__head">
            <p className="label">{hero.label}</p>
            <h1>{hero.headline}</h1>
          </div>
          <div className="chapter__foot">
            <p>{hero.paragraph}</p>
            <div className="actions">
              <A target={hero.primary.target} from={PAGE} className="button button--primary">
                {hero.primary.label}
              </A>
              <A target={hero.secondary.target} from={PAGE} className="button">
                {hero.secondary.label}
              </A>
            </div>
          </div>
        </div>
      </section>

      {stops.map((stop) => {
        const [employer, role] = stop.title.split(' · ')
        return (
          <section key={stop.id} id={stop.id} className="chapter" data-chapter>
            <div className="chapter__pin">
              <div className="chapter__head">
                <p className="label">{stop.years}</p>
                <h2>{employer}</h2>
                <p className="chapter__role">{role}</p>
              </div>
              <div className="chapter__foot">
                <p>{stop.text}</p>
                <A target={stop.link.target} from={PAGE} className="more">
                  {stop.link.label}
                </A>
              </div>
            </div>
          </section>
        )
      })}

      {/* Room for the camera to rise to the top-down view before the document begins. */}
      <div className="film__outro" />

      {/*
        The spot heights: a name and its years at each summit, placed by the camera. They
        repeat the chapters, so they are hidden from assistive technology and the keyboard.
      */}
      <div className="spots" aria-hidden="true" data-spots>
        {stops.map((stop) => (
          <a key={stop.id} href={`#${stop.id}`} tabIndex={-1} data-spot={stop.id}>
            <span className="spot__text">
              <span className="spot__name">{stop.marker[0]}</span>
              <span className="spot__years">{stop.marker[1]}</span>
            </span>
          </a>
        ))}
      </div>
    </div>
  )
}

export function Home() {
  const { work, projects, contact } = home
  return (
    <>
      <a className="skip" href="#work">
        Skip to content
      </a>
      <ReliefCanvas />
      <SiteHeader page={PAGE} />

      <main>
        <Film />

        <div className="doc">
          <section id="work" className="section">
            <h2 className="display">{work.label}</h2>
            <ol className="work">
              {work.items.map((item) => (
                <li key={item.number}>
                  <p className="work__number">{item.number}</p>
                  <div>
                    <h3>{item.title}</h3>
                    <p className="work__role">{item.role}</p>
                  </div>
                  <div>
                    <p>{item.text}</p>
                    <A target={item.link.target} from={PAGE} className="more">
                      {item.link.label}
                    </A>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section id="projects" className="section">
            <h2 className="display">{projects.label}</h2>
            <ul className="projects">
              {projects.items.map((item) => (
                <li key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                  <p className="projects__stack">{item.stack}</p>
                  <A target={item.link.target} from={PAGE} className="more">
                    {item.link.label}
                  </A>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>

      <footer id="contact" className="doc contact">
        <h2 className="display">{contact.heading}</h2>
        <a href={`mailto:${contact.email}`} className="contact__email">
          {contact.email}
        </a>
        <ul className="contact__links">
          {contact.links.map((link) => (
            <li key={link.label}>
              <A target={link.target} from={PAGE}>
                {link.label}
              </A>
            </li>
          ))}
        </ul>
        <p className="small-print">{contact.smallPrint}</p>
      </footer>
    </>
  )
}
