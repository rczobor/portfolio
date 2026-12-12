// Draws public/social.png, the picture shown where a link to the site is shared.
//
// Capture the hero without the navigation and controls. After a design change run
// pnpm build && node scripts/draw-social-image.ts

import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { site } from '../src/content/site.ts'

const BUILT = join(import.meta.dirname, '../dist/client')
const OUTPUT = join(import.meta.dirname, '../public', site.socialImage.path)
// Any address will do: every request is answered from the built files.
const ORIGIN = 'http://site.test'

if (!existsSync(join(BUILT, 'index.html'))) throw new Error('Nothing is built. Run `pnpm build` first.')

const browser = await chromium.launch()
const page = await browser.newPage({
  viewport: site.socialImage,
  reducedMotion: 'reduce',
})

await page.route('**/*', (route) => {
  const url = new URL(route.request().url())
  if (url.origin !== ORIGIN) return route.abort()
  return route.fulfill({ path: join(BUILT, url.pathname === '/' ? 'index.html' : url.pathname) })
})
await page.goto(ORIGIN)
await page.addStyleTag({
  content: `
    .top, .actions, .hud, .document, .foot { display: none; }
    .hero { padding-block: 0; }
    .intro h1 { font-size: 130px; }
  `,
})
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: OUTPUT })
await browser.close()
console.log(`Wrote ${OUTPUT}`)
