import { home, stops } from '../../_shared/content/home.ts'
import { cv } from '../../_shared/content/cv.ts'
import { caseStudy } from '../../_shared/content/case-study.ts'
import { plan } from '../../01-night-drive/src/generated/maps.ts'
import { anchor, html } from '../../01-night-drive/src/pages/html.ts'
import { contact, foot, topBar } from '../../01-night-drive/src/pages/shell.ts'

const arrow = html`<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 3v17m-7-7 7 7 7-7" />
</svg>`

const map = html`
  <span class="map" style="aspect-ratio:${plan.width}/${plan.height}" aria-hidden="true">
    <svg viewBox="0 0 ${plan.width} ${plan.height}">
      <path d="${plan.route}" />
      ${plan.stops.map(({ id, x, y }) => html`<circle class="${id}" cx="${x}" cy="${y}" r="16" />`)}
    </svg>
  </span>
`

const hero = html`
  <section class="hero" aria-label="Introduction">
    <div class="intro">
      <h1><span>Róbert</span> <span>Czobor</span></h1>
      <p class="role">${cv.title}</p>
      <p class="pitch">${home.hero.headline}</p>
      <div class="actions">
        <a class="button" href="#work">View work ${arrow}</a>
        <a href="./cv.pdf" download>
          <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
          </svg>
          ${home.hero.secondary.label}
        </a>
      </div>
    </div>
    <div class="hud">
      <div>
        <a class="radar" href="#career">
          <span class="dial">${map}</span>
          <span>Career map ${arrow}</span>
        </a>
        <small>${anchor(caseStudy.demo.credit)}</small>
      </div>
      <div class="location">
        Budapest
        <svg viewBox="0 0 200 18" aria-hidden="true">
          <path d="M1 14Q76 -4 199 5Q83 6 5 18Z" />
        </svg>
      </div>
    </div>
  </section>
`

const career = html`
  <section class="career" id="career" aria-labelledby="career-heading">
    <div>
      <h2 class="display" id="career-heading">Career map</h2>
      ${stops.toReversed().map((stop, index) => {
        const [company, role] = stop.title.split(' · ')
        return html`
          <details id="${stop.id}" name="job" ${index === 0 && html`open`}>
            <summary>${company} <span>${stop.years}</span></summary>
            <strong id="role-${stop.id}">${role}</strong>
            <p>${stop.text}</p>
            ${anchor(stop.link, 'quiet-link')}
          </details>
        `
      })}
    </div>
    <figure>
      ${map}
      ${plan.stops.map(({ id, x, y }) => html`
        <a href="#role-${id}" class="pin ${id}" style="left:${100 * x / plan.width}%;top:${100 * y / plan.height}%">
          ${stops.find(stop => stop.id === id)?.marker[0]}
        </a>
      `)}
      <figcaption>${anchor(caseStudy.demo.credit)}</figcaption>
    </figure>
  </section>
`

function listing(id: 'work' | 'projects') {
  const { label, items } = home[id]
  return html`
    <section class="listing" id="${id}" aria-labelledby="${id}-heading">
      <h2 class="display" id="${id}-heading">${label}</h2>
      <ul class="cards">
        ${items.map(item => html`
          <li class="card">
            <h3>${item.title}</h3>
            <p class="card-meta">${'role' in item ? item.role : item.stack}</p>
            <p>${item.text}</p>
            <p class="card-link">${anchor(item.link, 'quiet-link')}</p>
          </li>
        `)}
      </ul>
    </section>
  `
}

export const homePage = {
  title: home.title,
  description: home.description,
  body: html`
    ${topBar}
    <main>
      ${hero}
      <div class="document" id="content">
        ${career}
        ${listing('work')}
        ${listing('projects')}
        ${contact}
      </div>
    </main>
    ${foot}
  `.markup,
}
