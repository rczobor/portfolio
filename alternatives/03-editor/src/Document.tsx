import type { ReactNode } from 'react'
import { caseStudy } from './content/case-study.ts'
import { cv } from './content/cv.ts'
import { plans } from './content/demo-routes.ts'
import { home } from './content/home.ts'
import { GROUPS, openSource, STOPS, type GroupId, type ItemId } from './items.ts'
import { href, plain, TextLink } from './links.tsx'
import { setVehicle, useStore } from './store.ts'
import { writeHash } from './url-state.ts'

/**
 * Everything the site says, once. With JavaScript off, and in the document view, it reads as
 * a page from top to bottom. In the editor the same elements are the inspector: the
 * stylesheet shows the selected item and hides the rest.
 */
export function Document() {
  return (
    <main className="doc" id="content">
      <About />
      <Career />
      <Work />
      <CaseStudy />
      <Projects />
      <Contact />
    </main>
  )
}

function Group({ id, children }: { id: GroupId; children: ReactNode }) {
  return (
    <section className="group" data-group={id}>
      <h2 className="group-title">{GROUPS[id]}</h2>
      {children}
    </section>
  )
}

function Item({ id, className, children }: { id: ItemId; className?: string; children: ReactNode }) {
  return (
    <article className={className ? `item ${className}` : 'item'} id={id} data-item={id}>
      {children}
    </article>
  )
}

/** A heading that can take focus, so selecting an item can hand the keyboard to its text. */
const Title = ({ children, className }: { children: ReactNode; className?: string }) => (
  <h3 className={className ?? 'item-title'} tabIndex={-1}>
    {children}
  </h3>
)

/**
 * The editor's panel for the road that is selected in the illustration. It floats beside
 * the road on the map; under the narrow strip of map, where it would not fit, it sits in the text.
 */
export function RoadPanel() {
  const { panel } = caseStudy.built.figure
  return (
    <div className="road-panel live">
      <b>{panel.title}</b>
      <span className="road-limit">
        <span>{panel.limit[0]}</span>
        <span>{panel.limit[1]}</span>
      </span>
      <span className="road-status">{panel.status}</span>
    </div>
  )
}

const credit = caseStudy.demo.credit

/**
 * A map as a still picture, for the document. The editor shows the live map instead. A narrow
 * screen gets a picture drawn for it, with lettering it can read.
 */
function Still({ name, alt, size, caption }: { name: string; alt: string; size: [wide: number, narrow: number]; caption?: string }) {
  return (
    <figure className="still" data-still={name}>
      <picture>
        <source media="(max-width: 640px)" srcSet={`./figures/${name}-narrow.svg`} width="600" height={size[1]} />
        <img src={`./figures/${name}.svg`} alt={alt} width="1200" height={size[0]} loading="lazy" decoding="async" />
      </picture>
      <figcaption>
        {caption && <span className="still-caption">{caption}</span>}
        <a className="credit" href={credit.target.href}>
          {credit.label}
        </a>
      </figcaption>
    </figure>
  )
}

function About() {
  const { hero } = home
  return (
    <section className="item about" id="about" data-item="about">
      <p className="eyebrow">{hero.label}</p>
      <h2 className="headline" tabIndex={-1}>
        {hero.headline}
      </h2>
      <p className="lede">{hero.paragraph}</p>
      <p className="actions">
        <a className="button primary" href={href(hero.primary.target)}>
          {plain(hero.primary.label)}
        </a>
        <a className="button" href={href(hero.secondary.target)}>
          {hero.secondary.label}
        </a>
      </p>
      <dl className="props skills">
        {cv.skills.map(({ label, items }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{items.join(', ')}</dd>
          </div>
        ))}
      </dl>
      <Still name="career" alt={home.map.description} size={[460, 380]} />
    </section>
  )
}

const degrees = (n: number, positive: string, negative: string) => `${Math.abs(n).toFixed(4)}° ${n < 0 ? negative : positive}`

function Career() {
  return (
    <Group id="career">
      {STOPS.map((stop) => (
        <Item id={stop.id} key={stop.id}>
          {/* The dot stays with the employer, so a second line never starts with it. */}
          <Title>{stop.title.replace(' · ', '\u00a0· ')}</Title>
          <p className="meta">
            {stop.years}
            <span className="coords">
              {degrees(stop.coordinates.latitude, 'N', 'S')}, {degrees(stop.coordinates.longitude, 'E', 'W')}
            </span>
          </p>
          <p>{stop.text}</p>
          <ul className="bullets">
            {cv.experience
              .find((job) => job.id === stop.id)
              ?.bullets.map(([lead, rest]) => (
                <li key={lead}>
                  <strong>{lead}</strong>
                  {rest}
                </li>
              ))}
          </ul>
          <p className="more">
            <TextLink link={stop.link} />
          </p>
        </Item>
      ))}
    </Group>
  )
}

const WORK_IDS = ['tesco-routing-platform', 'ishares-fund-screener', 'ishares-core-builder'] satisfies ItemId[]
const PROJECT_IDS = ['kartyavar', 'calorie-counter', 'pitlane'] satisfies ItemId[]

function Work() {
  return (
    <Group id="work">
      {home.work.items.map((item, i) => (
        <Item id={WORK_IDS[i]} key={item.title}>
          <Title>{item.title}</Title>
          <p className="meta">{item.role}</p>
          <p>{item.text}</p>
          <p className="more">
            <TextLink link={item.link} />
          </p>
        </Item>
      ))}
    </Group>
  )
}

function Projects() {
  return (
    <Group id="projects">
      {home.projects.items.map((item, i) => (
        <Item id={PROJECT_IDS[i]} key={item.title}>
          <Title>{item.title}</Title>
          <p>{item.text}</p>
          <p className="stack">{item.stack}</p>
          <p className="more">
            <TextLink link={item.link} />
          </p>
        </Item>
      ))}
      <Item id="open-source">
        <Title>{openSource.name}</Title>
        <p>{openSource.text}</p>
      </Item>
    </Group>
  )
}

function CaseStudy() {
  const { problem, built, demo, decisions, bug } = caseStudy
  return (
    <Group id="case">
      <Item id="case-study" className="case-intro">
        <Title className="case-headline">{caseStudy.headline}</Title>
        <p className="lede">{caseStudy.introduction}</p>
        <ul className="figures">
          {caseStudy.figures.map(({ figure, label }) => (
            <li key={figure}>
              <strong>{figure}</strong>
              <span>{label}</span>
            </li>
          ))}
        </ul>
        <dl className="props">
          {caseStudy.facts.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Item>
      <Item id="problem">
        <Title>{problem.heading}</Title>
        <p>{problem.text}</p>
      </Item>
      <Item id="built">
        <Title>{built.heading}</Title>
        <p>{built.text}</p>
        <RoadPanel />
        <Still
          name="editor"
          alt={[built.figure.avoidArea, built.figure.speedLimit, `${built.figure.panel.title}: ${built.figure.panel.limit.join(' ')}`, built.figure.panel.status].join('. ')}
          size={[800, 620]}
          caption={built.figure.caption}
        />
      </Item>
      <Item id="demo">
        <Title>{demo.heading}</Title>
        <p>{demo.text}</p>
        <Demo />
        <Still name="demo" alt={demo.description} size={[760, 640]} />
      </Item>
      <Item id="decisions">
        <Title>{decisions.heading}</Title>
        {decisions.items.map(({ title, text }, i) => (
          <section className="decision" key={title}>
            <h4>{title}</h4>
            <p>{text}</p>
            {i === 1 && <LinkState />}
          </section>
        ))}
      </Item>
      <Item id="bug">
        <Title>{bug.heading}</Title>
        <p>
          {bug.before}
          <TextLink link={bug.link} />
          {bug.after}
        </p>
      </Item>
    </Group>
  )
}

/**
 * The routing demo's controls and read-outs. The map draws the chosen vehicle's route; the
 * document, which has a still picture of both, lists both.
 */
function Demo() {
  const { demo } = caseStudy
  const vehicle = useStore((state) => state.vehicle)
  return (
    <div className="demo">
      <fieldset className="vehicles live">
        <legend>{demo.vehicleLabel}</legend>
        {plans.map((plan) => (
          <label key={plan.id}>
            <input type="radio" name="vehicle" value={plan.id} checked={vehicle === plan.id} onChange={() => setVehicle(plan.id === 'hgv' ? 'hgv' : 'van')} />
            <span>{plan.button}</span>
          </label>
        ))}
      </fieldset>
      <div className="plans" aria-live="polite">
        {plans.map((plan) => (
          <section className="plan" data-vehicle={plan.id} key={plan.id}>
            <h4 className="plan-title">
              <span className="swatch" aria-hidden="true" />
              {plan.button}
            </h4>
            <dl className="props readouts">
              <div>
                <dt>{demo.readouts.distance}</dt>
                <dd>{plan.distance}</dd>
              </div>
              <div>
                <dt>{demo.readouts.time}</dt>
                <dd>{plan.time}</dd>
              </div>
              <div>
                <dt>
                  {demo.bridge.name} <span className="limit">{demo.bridge.limit}</span>
                </dt>
                <dd data-bridge={plan.bridge === demo.readouts.allowed ? 'allowed' : 'avoided'}>{plan.bridge}</dd>
              </div>
            </dl>
          </section>
        ))}
      </div>
    </div>
  )
}

/** A link in the format this site wrote one version ago: longitude first, no view, no vehicle. */
const OLD_LINK = '#v1/blackrock/19.0655,47.529,15.6'

/** A link as text that breaks after a slash or before the camera, not in the middle of a number. */
const Hash = ({ children }: { children: string }) => (
  <code>{children.match(/@?[^/@]+\/?/g)?.flatMap((part, i) => [<wbr key={i} />, part])}</code>
)

/** The decision "State in the URL, versioned", shown working: this page's own state, and an old link that still opens. */
function LinkState() {
  const state = useStore((state) => state)
  return (
    <dl className="props link-state live">
      <div>
        <dt>This view</dt>
        <dd>
          <Hash>{writeHash(state)}</Hash>
        </dd>
      </div>
      <div>
        <dt>A version 1 link</dt>
        <dd>
          <a href={OLD_LINK}>
            <Hash>{OLD_LINK}</Hash>
          </a>
        </dd>
      </div>
    </dl>
  )
}

function Contact() {
  const { contact } = home
  return (
    <section className="item contact" id="contact" data-item="contact">
      <h2 className="item-title" tabIndex={-1}>
        {contact.heading}
      </h2>
      <p>
        <a className="email" href={`mailto:${contact.email}`}>
          {contact.email}
        </a>
      </p>
      <ul className="contact-links">
        {contact.links.map((link) => (
          <li key={link.label}>
            <TextLink link={link} className="button" />
          </li>
        ))}
      </ul>
      <p className="small">{contact.smallPrint}</p>
    </section>
  )
}
