// Everything there is to read, as one document in reading order. Each placed thing carries
// its board position as custom properties (`at`), which only the board layout uses: as a
// page, and without JavaScript, the same elements simply follow one another.
//
// `data-stop` names the stop of the guided route a thing belongs to; `data-step` marks the
// things a phone, too narrow for a whole stop, visits one at a time.
import type { CSSProperties } from 'react'
import { PLACES, type PlaceId } from './board/layout.ts'
import { caseStudy } from './content/case-study.ts'
import { home, stops } from './content/home.ts'
import { site, type Target, type TextLink } from './content/site.ts'
import { CareerMap, EditorFigure, RoutingDemo } from './maps.tsx'

const CAREER = ['careerStop0', 'careerStop1', 'careerStop2'] as const
const WORK = ['work0', 'work1', 'work2'] as const
const FIGURES = ['figure0', 'figure1', 'figure2'] as const
const PROJECTS = ['project0', 'project1', 'project2'] as const
/** A slight turn for each project note, as if stuck on by hand. Only the board uses it. */
const TILT = ['-1.1deg', '0.7deg', '-0.5deg']

function at(id: PlaceId): CSSProperties {
  const place: { x: number; y: number; w: number; h?: number } = PLACES[id]
  return { '--x': place.x, '--y': place.y, '--w': place.w, '--h': place.h }
}

/** On this one-page site the case study and the home page's sections are places on the same page. */
function hrefOf(target: Target) {
  if ('href' in target) return target.href.startsWith('/') ? `.${target.href}` : target.href
  return target.to === '/' ? `#${target.hash ?? 'intro'}` : '#case-study'
}

function A({ link, className }: { link: TextLink; className?: string }) {
  return (
    <a href={hrefOf(link.target)} className={className}>
      {link.label}
    </a>
  )
}

export function Intro() {
  const { hero } = home
  const [role, city] = hero.label.split(' · ')
  return (
    <section className="place intro" style={at('intro')} id="intro" data-stop="intro" data-step>
      <p className="intro-role">
        <span>{role}</span>
        <span>{city}</span>
      </p>
      <h1>{site.name}</h1>
      <p className="intro-headline">{hero.headline}</p>
      <div className="intro-body detail" data-stop="intro" data-step>
        <p>{hero.paragraph}</p>
        <p className="actions">
          <A link={hero.primary} className="button" />
          <A link={hero.secondary} className="button button-quiet" />
        </p>
      </div>
    </section>
  )
}

export function Career() {
  return (
    <section aria-labelledby="career">
      <h2 className="place title" style={at('careerTitle')} id="career" data-stop="career">
        Career
      </h2>
      <ol className="cards">
        {stops.map((stop, index) => {
          const [company, role] = stop.title.split(' · ')
          return (
            <li key={stop.id} className="place sheet" style={at(CAREER[index])} data-stop="career" data-step>
              <p className="tag">
                <span className="tag-number">{index + 1}</span>
                {stop.years}
              </p>
              <h3>{company}</h3>
              <p className="detail role">{role}</p>
              <p className="detail">{stop.text}</p>
              <p className="detail">
                <A link={stop.link} />
              </p>
            </li>
          )
        })}
      </ol>
      <figure className="place map-sheet" style={at('careerMap')} id="map" data-stop="map" data-step>
        <CareerMap />
      </figure>
    </section>
  )
}

export function Work() {
  const { work } = home
  return (
    <section aria-labelledby="work">
      <h2 className="place title" style={at('workTitle')} id="work" data-stop="work">
        {work.label}
      </h2>
      <div className="cards">
        {work.items.map((item, index) => (
          <article key={item.number} className={index === 0 ? 'place sheet sheet-ink' : 'place sheet'} style={at(WORK[index])} data-stop="work" data-step>
            <p className="tag">{item.number}</p>
            <h3>{item.title}</h3>
            <p className="detail role">{item.role}</p>
            <p className="detail">{item.text}</p>
            <p className="detail">
              <A link={item.link} />
            </p>
          </article>
        ))}
      </div>
    </section>
  )
}

export function CaseStudy() {
  const { figures, facts, problem, built, decisions, bug } = caseStudy
  return (
    <section aria-labelledby="case-study" className="case">
      <h2 className="place title title-long" style={at('caseTitle')} id="case-study" data-stop="case-study" data-step>
        {caseStudy.headline}
      </h2>
      <p className="place lead detail" style={at('caseIntro')} data-stop="case-study" data-step>
        {caseStudy.introduction}
      </p>
      <ul className="cards figures">
        {figures.map((item, index) => {
          // "Hours → under an hour" may break after its arrow and nowhere else.
          const [before, after] = item.figure.split('→ ')
          return (
            <li key={item.figure} className="place figure" style={at(FIGURES[index])} data-stop="case-study" data-step>
              <strong>
                {after ? (
                  <>
                    <span>{before}→</span> <span>{after}</span>
                  </>
                ) : (
                  item.figure
                )}
              </strong>
              <span className="detail">{item.label}</span>
            </li>
          )
        })}
      </ul>

      <div className="place prose" style={at('problem')} id="problem" data-stop="problem" data-step>
        <h3>{problem.heading}</h3>
        <p className="detail">{problem.text}</p>
      </div>
      <dl className="place sheet facts detail" style={at('facts')} data-stop="problem" data-step>
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt>{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>

      <div className="place prose" style={at('built')} id="built" data-stop="built" data-step>
        <h3>{built.heading}</h3>
        <p className="detail">{built.text}</p>
      </div>
      <figure className="place editor" style={at('editor')} data-stop="built" data-step>
        <EditorFigure />
      </figure>

      <RoutingDemo panel={at('demo')} map={at('demoMap')} />

      <div className="place decisions" style={at('decisions')} id="decisions" data-stop="decisions">
        <h3>{decisions.heading}</h3>
        <ul>
          {decisions.items.map((item) => (
            <li key={item.title} className="sheet" data-stop="decisions" data-step>
              <h4>{item.title}</h4>
              <p className="detail">{item.text}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="place sheet sheet-ink prose bug" style={at('bug')} id="bug" data-stop="bug" data-step>
        <h3>{bug.heading}</h3>
        <p className="detail">
          {bug.before}
          <A link={bug.link} />
          {bug.after}
        </p>
      </div>
    </section>
  )
}

export function Projects() {
  const { projects } = home
  return (
    <section aria-labelledby="projects">
      <h2 className="place title" style={at('projectsTitle')} id="projects" data-stop="projects">
        {projects.label}
      </h2>
      <div className="cards">
        {projects.items.map((item, index) => (
          <article key={item.title} className="place note" style={{ ...at(PROJECTS[index]), '--tilt': TILT[index] }} data-stop="projects" data-step>
            <h3>{item.title}</h3>
            <p className="detail">{item.text}</p>
            <p className="detail stack">{item.stack}</p>
            <p className="detail">
              <A link={item.link} />
            </p>
          </article>
        ))}
      </div>
    </section>
  )
}

export function Contact() {
  const { contact } = home
  return (
    <section className="place contact" style={at('contact')} aria-labelledby="contact" data-stop="contact">
      <h2 className="title" id="contact">
        {contact.heading}
      </h2>
      <div className="contact-body" data-stop="contact" data-step>
        <p className="contact-email">
          <a href={`mailto:${contact.email}`}>{contact.email}</a>
        </p>
        <ul className="detail">
          {contact.links.map((link) => (
            <li key={link.label}>
              <A link={link} />
            </li>
          ))}
        </ul>
        <p className="detail small-print">{contact.smallPrint}</p>
      </div>
    </section>
  )
}
