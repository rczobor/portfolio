/** The header and footer both pages share. */
import { site } from '../content/site.ts'
import { esc, href, type Page } from './html.ts'

export function header(from: Page) {
  const nav = [...site.nav, site.cv]
    .map((item) => `<li><a href="${esc(href(item.target, from))}">${esc(item.label)}</a></li>`)
    .join('')
  return `<a class="skip" href="#main">Skip to content</a>
<header class="top">
<a class="brand" href="${from === 'home' ? '#main' : './'}"><span class="brand-mark" aria-hidden="true"></span>${esc(site.name)}</a>
<nav class="top-nav" aria-label="Main"><ul>${nav}</ul></nav>
<button type="button" class="theme js-only" id="theme" aria-label="Dark theme" aria-pressed="false"><span aria-hidden="true"></span></button>
</header>`
}

export function footer(smallPrint: string, extra = '') {
  return `<footer class="foot"><p>${esc(smallPrint)}</p>${extra}</footer>`
}
