// Draws public/social.png, the picture shown where a link to the site is shared.
//
// It is a photograph of the built home page with the page's content swapped for a card:
// the real background, colours and fonts, and a small drawn map of the three stops. Run it
// again when the headline, the name or the look of the site changes:
//
//   pnpm build && node scripts/draw-social-image.ts

import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { home } from '../src/content/home.ts'
import { site } from '../src/content/site.ts'

const BUILT = join(import.meta.dirname, '../dist/client')
const OUTPUT = join(import.meta.dirname, '../public', site.socialImage.path)
// Any address will do: every request is answered from the built files.
const ORIGIN = 'http://site.test'

// The avenue, its side streets, the river and the stops in the order of the route, which
// goes from the first stop down to the second and back up past it to the third.
const STOPS = [
  [448, 264],
  [110, 440],
  [650, 110],
]
const LEGS = ['M448 264L432 239L108 437L110 440', 'M110 440L112 443L652 113L650 110']
const SIDE_STREETS =
  'M283 334L205 206M283 334L345 436M175 400L140 343M175 400L215 466M364 285L330 229M364 285L412 364M434 242L448 264L470 300M520 190L490 141M520 190L566 265M596 143L572 104M596 143L640 215M215 466L412 364L566 265L640 215L740 170M205 206L150 116'
const AVENUE = 'M20 495L740 55'
const MAP = `
  <svg viewBox="0 0 760 520">
    <rect width="760" height="520" class="land" />
    <path d="M-80 388C140 250 420 90 660 -70" class="water" />
    <path d="M0 60L70 0H0ZM560 520L610 430L760 380V520Z" class="forest" />
    <path d="${SIDE_STREETS}" class="case" stroke-width="6" />
    <path d="${SIDE_STREETS}" class="road" stroke-width="3.5" />
    <path d="${AVENUE}" class="case" stroke-width="13" />
    <path d="${AVENUE}" class="road" stroke-width="10" />
    ${LEGS.map((d) => `<path d="${d}" class="route" />`).join('')}
    ${STOPS.map(([x, y], index) => `<circle cx="${x}" cy="${y}" r="18" class="${index === STOPS.length - 1 ? 'now' : 'stop'}" />`).join('')}
  </svg>`

if (!existsSync(join(BUILT, 'index.html'))) throw new Error('Nothing is built. Run `pnpm build` first.')

const browser = await chromium.launch()
const page = await browser.newPage({
  viewport: site.socialImage,
  colorScheme: 'light',
  // One still frame of the background, the same on every run.
  reducedMotion: 'reduce',
})

await page.route('**/*', (route) => {
  const url = new URL(route.request().url())
  if (url.origin !== ORIGIN) return route.abort()
  return route.fulfill({ path: join(BUILT, url.pathname === '/' ? 'index.html' : url.pathname) })
})
await page.goto(ORIGIN)
await page.locator('canvas[data-ready]').waitFor()

await page.addStyleTag({
  content: `
    html, body { height: 100%; overflow: hidden; }
    header, main, footer, body > a { visibility: hidden; }
    canvas { position: fixed; inset: 0; width: 100%; height: 100%; mask: none; }
    #card {
      position: fixed; inset: 0; z-index: 1; padding: 64px 72px;
      display: grid; grid-template: auto 1fr / 1fr auto; align-items: end; column-gap: 48px;
    }
    #card .label { font-size: 21px; color: var(--color-muted); }
    #card h1 {
      grid-column: 1 / -1; align-self: start; margin-top: 22px;
      font-size: 66px; line-height: 1.08; font-weight: 700; letter-spacing: -0.02em;
    }
    #card .name { font-size: 34px; font-weight: 700; letter-spacing: -0.01em; }
    #card svg { width: 400px; border: 1px solid var(--color-ink); }
    #card svg path { fill: none; stroke-linecap: round; stroke-linejoin: round; }
    #card .land { fill: var(--color-map-land); }
    #card .water { stroke: var(--color-map-water); stroke-width: 86; stroke-linecap: butt; }
    #card path.forest { fill: var(--color-map-forest); }
    #card .case { stroke: var(--color-map-road-case); }
    #card .road { stroke: var(--color-map-road); }
    #card .route { stroke: var(--color-accent); stroke-width: 6; }
    #card .stop { fill: var(--color-ink); }
    #card .now { fill: var(--color-accent); }
  `,
})
await page.evaluate(
  ({ label, headline, name, map }) => {
    const card = document.createElement('div')
    card.id = 'card'
    const add = (tag: string, className: string, text: string) => {
      const made = card.appendChild(document.createElement(tag))
      made.className = className
      made.textContent = text
    }
    add('p', 'label', label)
    add('h1', '', headline)
    add('p', 'name', name)
    card.insertAdjacentHTML('beforeend', map)
    document.body.append(card)
  },
  { label: home.hero.label, headline: home.hero.headline, name: site.name, map: MAP },
)
await page.evaluate(() => document.fonts.ready)
// The background draws itself again at its new size on the next frame.
await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))

await page.screenshot({ path: OUTPUT })
await browser.close()
console.log(`Wrote ${OUTPUT}`)
