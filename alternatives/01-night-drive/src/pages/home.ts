// The home page: the film of the drive, then the work as a plain document.
import { caseStudy } from '../content/case-study.ts'
import { home, stops } from '../content/home.ts'
import { plan } from '../generated/maps.ts'
import { anchor, html } from './html.ts'
import { contact, foot, topBar } from './shell.ts'

/** "GE Healthcare · Software Engineer (Frontend)" as the two lines of a title card. */
const titleLines = (title: string) => title.split(' · ')

/** The avenue as a flat drawing: what stands behind the titles until the film is ready, and when it cannot run. */
const flatPlan = html`
  <div class="plan" aria-hidden="true">
    <div class="plan-sheet" style="aspect-ratio:${plan.width}/${plan.height}">
      <div class="plan-water"></div>
      <div class="plan-roads"></div>
      <svg viewBox="0 0 ${plan.width} ${plan.height}">
        <path class="plan-route" d="${plan.route}" />
        ${plan.stops.map(
          (stop, i) => html`
            <g class="plan-stop" data-stop="${stop.id}">
              <circle cx="${stop.x}" cy="${stop.y}" r="7" />
              <text x="${stop.x + 16}" y="${stop.y - 1}">${stops[i].marker[0]}</text>
              <text class="plan-years" x="${stop.x + 16}" y="${stop.y + 17}">${stops[i].marker[1]}</text>
            </g>
          `,
        )}
      </svg>
    </div>
  </div>
`

const film = html`
  <section class="film">
    <div class="stage">
      ${flatPlan}
      <canvas class="scene" role="img" aria-label="${home.map.description}"></canvas>
      <div class="scrim" aria-hidden="true"></div>

      <div class="chapters">
        <article class="chapter chapter--intro is-active" id="start">
          <div class="chapter-title">
            <p class="chapter-kicker">${home.hero.label}</p>
            <h1 class="headline">${home.hero.headline}</h1>
          </div>
          <div class="chapter-caption">
            <p>${home.hero.paragraph}</p>
            <p class="actions">${anchor(home.hero.primary, 'button')} ${anchor(home.hero.secondary, 'quiet-link')}</p>
          </div>
        </article>

        ${stops.map((stop) => {
          const [company, role] = titleLines(stop.title)
          return html`
            <article class="chapter" id="${stop.id}">
              <div class="chapter-title">
                <p class="chapter-kicker">${stop.years}</p>
                <h2 class="headline headline--stop">${company}</h2>
                <p class="chapter-role">${role}</p>
              </div>
              <div class="chapter-caption">
                <p>${stop.text}</p>
                <p class="actions">${anchor(stop.link, 'quiet-link')}</p>
              </div>
            </article>
          `
        })}
      </div>

      <nav class="ticks" aria-label="Career stops">
        <ol>
          ${stops.map((stop) => html`<li><a href="#${stop.id}"><span>${stop.button}</span></a></li>`)}
        </ol>
      </nav>

      <div class="markers" aria-hidden="true">
        ${stops.map((stop) => html`<p class="marker" data-stop="${stop.id}"><b>${stop.marker[0]}</b> ${stop.marker[1]}</p>`)}
      </div>

      <p class="scroll-hint" aria-hidden="true">Scroll</p>
      <p class="credit">${anchor(caseStudy.demo.credit)}</p>
    </div>
  </section>
`

const work = html`
  <section class="listing" id="work" aria-labelledby="work-heading">
    <h2 id="work-heading" class="display">${home.work.label}</h2>
    <ol class="cards">
      ${home.work.items.map(
        (item) => html`
          <li class="card">
            <h3>${item.title}</h3>
            <p class="card-meta">${item.role}</p>
            <p>${item.text}</p>
            <p class="card-link">${anchor(item.link, 'quiet-link')}</p>
          </li>
        `,
      )}
    </ol>
  </section>
`

const projects = html`
  <section class="listing" id="projects" aria-labelledby="projects-heading">
    <h2 id="projects-heading" class="display">${home.projects.label}</h2>
    <ul class="cards">
      ${home.projects.items.map(
        (item) => html`
          <li class="card">
            <h3>${item.title}</h3>
            <p class="card-meta">${item.stack}</p>
            <p>${item.text}</p>
            <p class="card-link">${anchor(item.link, 'quiet-link')}</p>
          </li>
        `,
      )}
    </ul>
  </section>
`

export const homePage = {
  title: home.title,
  description: home.description,
  body: html`
    ${topBar}
    <main>
      ${film}
      <div class="document" id="content">${work} ${projects} ${contact}</div>
    </main>
    ${foot}
  `.markup,
}
