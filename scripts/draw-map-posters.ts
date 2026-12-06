// Draws the hero map's posters in src/assets: pictures of the live map's opening view, which
// the page shows until the map fades in over them, and keeps if it cannot load. There is one
// for each theme and each shape the map takes: the first screen of a phone, a band across
// the top of a tablet, and the whole window of a desktop (see Sheet.tsx).
//
// The pictures come from the built site, which must have the real Mapbox token. The token
// answers only on localhost, so the pages are opened there. Run it again when the stops, the
// route, or the look or size of the map change:
//
//   pnpm build && node scripts/draw-map-posters.ts

import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const BUILT = join(import.meta.dirname, '../dist/client')
const OUTPUT = join(import.meta.dirname, '../src/assets')
// Requests to this address are answered from the built files, and all others go out.
const ORIGIN = 'http://localhost:4173'
// The screens the map is drawn on: a common phone's, a tablet's and a common desktop's. The
// phone's is tall enough for its map to be as tall as it gets. `scale` is how many pixels of
// the picture go to one of the screen: fewer on the desktop, where the picture is largest
// and has no label to keep sharp.
const SCREENS = [
  { suffix: '', viewport: { width: 390, height: 844 }, scale: 2 },
  { suffix: '-band', viewport: { width: 900, height: 1200 }, scale: 2 },
  { suffix: '-wide', viewport: { width: 1440, height: 900 }, scale: 1.5 },
]
const THEMES = ['light', 'dark'] as const
/** WebP quality, from 0 to 1. */
const QUALITY = 0.8

if (!existsSync(join(BUILT, 'index.html'))) throw new Error('Nothing is built. Run `pnpm build` first.')

const browser = await chromium.launch()
for (const theme of THEMES) {
  for (const { suffix, viewport, scale } of SCREENS) {
    const page = await browser.newPage({
      viewport,
      deviceScaleFactor: scale,
      colorScheme: theme,
      // The map shows at once, with no fade.
      reducedMotion: 'reduce',
    })
    await page.route(`${ORIGIN}/**`, (route) => {
      const { pathname } = new URL(route.request().url())
      return route.fulfill({ path: join(BUILT, pathname === '/' ? 'index.html' : pathname) })
    })
    // Once the page is ready: the map waits for the visitor to do something, and input
    // before its code has arrived goes unseen.
    await page.goto(ORIGIN, { waitUntil: 'networkidle' })
    await page.mouse.move(8, 8)
    const map = page.locator('[data-live] .mapboxgl-map')
    await map.waitFor({ timeout: 60_000 }).catch((error: unknown) => {
      throw new Error('The map did not load. Is the site built with the real token?', { cause: error })
    })
    await page.evaluate(() => document.fonts.ready)
    // Only the map is in the picture: the page's boxes lie over it, but not at the same
    // places on every screen. And the page says the picture's credit in words of its own, as
    // links (see `MapCredit`).
    await page.addStyleTag({
      content: 'header, main > div:first-child > :not(:first-child), .mapboxgl-ctrl-attrib { visibility: hidden }',
    })
    const png = await map.screenshot()
    const webp = await page.evaluate(
      async ({ png, quality }) => {
        const image = new Image()
        image.src = `data:image/png;base64,${png}`
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.naturalWidth
        canvas.height = image.naturalHeight
        canvas.getContext('2d')?.drawImage(image, 0, 0)
        return canvas.toDataURL('image/webp', quality).split(',')[1]
      },
      { png: png.toString('base64'), quality: QUALITY },
    )
    const file = join(OUTPUT, `career-poster-${theme}${suffix}.webp`)
    await writeFile(file, Buffer.from(webp, 'base64'))
    console.log(`Wrote ${file}`)
    await page.close()
  }
}
await browser.close()
