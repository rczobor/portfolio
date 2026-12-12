import { createFileRoute } from '@tanstack/react-router'
import { plan } from '../../alternatives/01-night-drive/src/generated/maps.ts'
import sunset from '../../alternatives/14-vice/src/danube.webp'
import { Contact, Footer, Header, TextAnchor } from '../components/Vice.tsx'
import { caseStudy } from '../content/case-study.ts'
import { home, stops } from '../content/home.ts'
import { CV, site } from '../content/site.ts'
import { pageHead } from './-page-head.ts'

export const Route = createFileRoute('/')({
  head: () => {
    const head = pageHead({ title: home.title, description: home.description, path: '/' })
    return { ...head, links: [...head.links, { rel: 'preload', as: 'image', href: sunset }] }
  },
  component: Home,
})

function Arrow() {
  return <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v17m-7-7 7 7 7-7" /></svg>
}

function MapDrawing() {
  return (
    <span className="map" style={{ aspectRatio: `${plan.width}/${plan.height}` }} aria-hidden="true">
      <svg viewBox={`0 0 ${plan.width} ${plan.height}`}>
        <path d={plan.route} />
        {plan.stops.map(({ id, x, y }) => <circle key={id} className={id} cx={x} cy={y} r="16" />)}
      </svg>
    </span>
  )
}

function Hero() {
  const [first, last] = site.name.split(' ')
  return (
    <section className="hero" aria-label="Introduction">
      <div className="intro">
        <h1><span>{first}</span> <span>{last}</span></h1>
        <p className="role">Senior Frontend Engineer</p>
        <p className="pitch">{home.hero.headline}</p>
        <div className="actions">
          <a className="button" href="#work">View work <Arrow /></a>
          <a href={CV.href} download>
            <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
            </svg>
            {home.hero.secondary.label}
          </a>
        </div>
      </div>
      <div className="hud">
        <div>
          <a className="radar" href="#career">
            <span className="dial"><MapDrawing /></span>
            <span>Career map <Arrow /></span>
          </a>
          <small><TextAnchor link={caseStudy.demo.credit} /></small>
        </div>
        <div className="location">
          Budapest
          <svg viewBox="0 0 200 18" aria-hidden="true"><path d="M1 14Q76 -4 199 5Q83 6 5 18Z" /></svg>
        </div>
      </div>
    </section>
  )
}

function Career() {
  return (
    <section className="career" id="career" aria-labelledby="career-heading">
      <div>
        <h2 className="display" id="career-heading">Career map</h2>
        {stops.toReversed().map((stop, index) => {
          const [company, role] = stop.title.split(' · ')
          return (
            <details key={stop.id} id={stop.id} name="job" open={index === 0}>
              <summary>{company} <span>{stop.years}</span></summary>
              <strong id={`role-${stop.id}`}>{role}</strong>
              <p>{stop.text}</p>
              <TextAnchor link={stop.link} className="quiet-link" />
            </details>
          )
        })}
      </div>
      <figure aria-label={home.map.description}>
        <MapDrawing />
        {plan.stops.map(({ id, x, y }) => (
          <a key={id} href={`#role-${id}`} className={`pin ${id}`}
            style={{ left: `${100 * x / plan.width}%`, top: `${100 * y / plan.height}%` }}>
            {stops.find(stop => stop.id === id)?.marker[0]}
          </a>
        ))}
        <figcaption><TextAnchor link={caseStudy.demo.credit} /></figcaption>
      </figure>
    </section>
  )
}

function Listing({ id }: { id: 'work' | 'projects' }) {
  const { label, items } = home[id]
  return (
    <section className="listing" id={id} aria-labelledby={`${id}-heading`}>
      <h2 className="display" id={`${id}-heading`}>{label}</h2>
      <ul className="cards">
        {items.map(item => (
          <li key={item.title} className="card">
            <h3>{item.title}</h3>
            <p className="card-meta">{'role' in item ? item.role : item.stack}</p>
            <p>{item.text}</p>
            <p className="card-link"><TextAnchor link={item.link} className="quiet-link" /></p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Home() {
  return (
    <>
      <Header />
      <main id="main">
        <Hero />
        <div className="document">
          <Career />
          <Listing id="work" />
          <Listing id="projects" />
          <Contact />
        </div>
      </main>
      <Footer />
    </>
  )
}
