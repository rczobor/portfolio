// Draws public/social.png, the picture shown where a link to the site is shared.
//
// It is a photograph of the built home page with the page's content swapped for a card:
// the real background, colours and fonts, and the drawn map from the hero. Run it again
// when the headline, the name or the look of the site changes:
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
    /* The map's writing would be too small to read here, so the stops and the route grow. */
    #card svg :is(text, g[aria-hidden]) { display: none; }
    #card svg circle { r: 18px; }
    #card svg .route-leg { stroke-width: 6; }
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
    card.append(document.querySelector(`svg[aria-label="${map}"]`)!.cloneNode(true))
    document.body.append(card)
  },
  { label: home.hero.label, headline: home.hero.headline, name: site.name, map: home.map.description },
)
await page.evaluate(() => document.fonts.ready)
// The background draws itself again at its new size on the next frame.
await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))

await page.screenshot({ path: OUTPUT })
await browser.close()
console.log(`Wrote ${OUTPUT}`)
