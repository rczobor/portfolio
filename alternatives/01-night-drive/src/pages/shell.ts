// The parts both pages share: the bar across the top and the foot of the page.
import { caseStudy } from '../content/case-study.ts'
import { home } from '../content/home.ts'
import { site } from '../content/site.ts'
import { anchor, html } from './html.ts'

export const topBar = html`
  <a class="skip" href="#content">Skip to content</a>
  <header class="top">
    <a class="top-name" href="./">${site.name}</a>
    <nav class="top-nav" aria-label="Sections">
      ${site.nav.map((link) => anchor(link, `top-link top-link--${link.label.toLowerCase()}`))}
    </nav>
    <button class="theme" type="button" hidden>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <circle class="theme-sun" cx="12" cy="12" r="4.2" />
        <path class="theme-rays" d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
        <path class="theme-moon" d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z" />
      </svg>
    </button>
  </header>
`

export const contact = html`
  <section class="contact" id="contact" aria-labelledby="contact-heading">
    <h2 id="contact-heading" class="display">${home.contact.heading}</h2>
    <a class="contact-email" href="mailto:${home.contact.email}">${home.contact.email}</a>
    <ul class="contact-links">
      ${home.contact.links.map((link) => html`<li>${anchor(link)}</li>`)}
    </ul>
  </section>
`

export const foot = html`
  <footer class="foot">
    <p>${home.contact.smallPrint}</p>
    <p>${anchor(caseStudy.demo.credit)}</p>
  </footer>
`
