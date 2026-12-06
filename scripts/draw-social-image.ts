// Draws public/social.png, the picture shown where a link to the site is shared.
//
// It is a photograph of the built home page with the page's boxes swapped for one: the
// real picture of the map, colours and fonts, and a box with the headline. Run it again
// when the headline, the name, the map's picture or the look of the site changes:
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
const page = await browser.newPage({ viewport: site.socialImage, colorScheme: 'light' })

await page.route('**/*', (route) => {
  const url = new URL(route.request().url())
  if (url.origin !== ORIGIN) return route.abort()
  return route.fulfill({ path: join(BUILT, url.pathname === '/' ? 'index.html' : url.pathname) })
})
await page.goto(ORIGIN, { waitUntil: 'networkidle' })

await page.addStyleTag({
  content: `
    html, body { height: 100%; overflow: hidden; }
    /* Only the map's picture stays, over the whole image. */
    header, main > div > :not(:first-child), main > :not(:first-child), footer, body > a, .career-poster ~ * { visibility: hidden; }
    main > div > :first-child { position: fixed; inset: 0; height: auto; }
    #card {
      position: fixed; left: 56px; top: 56px; width: 640px; z-index: 1; padding: 44px 48px;
      background: var(--color-ground); display: flex; flex-direction: column; gap: 22px;
    }
    #card h1 { font-size: 58px; line-height: 1.04; font-weight: 700; font-stretch: 125%; letter-spacing: -0.01em; }
    #card .label { font-size: 26px; font-weight: 600; font-stretch: 75%; color: var(--color-muted); }
    #card .name { margin-top: 18px; font-size: 30px; font-weight: 700; font-stretch: 125%; letter-spacing: -0.01em; }
  `,
})
await page.evaluate(
  ({ label, headline, name }) => {
    const card = document.createElement('div')
    card.id = 'card'
    const add = (tag: string, className: string, text: string) => {
      const made = card.appendChild(document.createElement(tag))
      made.className = className
      made.textContent = text
    }
    add('h1', '', headline)
    add('p', 'label', label)
    add('p', 'name', name)
    document.body.append(card)
  },
  { label: home.hero.label, headline: home.hero.headline, name: site.name },
)
await page.evaluate(() => document.fonts.ready)

await page.screenshot({ path: OUTPUT })
await browser.close()
console.log(`Wrote ${OUTPUT}`)
