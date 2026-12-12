import { expect, type Page, type Response, test } from '@playwright/test'
import { caseStudy } from '../src/content/case-study.ts'
import { home, stops } from '../src/content/home.ts'
import { site } from '../src/content/site.ts'

const CASE_STUDY = '/work/tesco-routing-platform'
const CLASSIC = '/classic'
const CLASSIC_STUDY = '/work/classic'
const PAGES = [
  { path: '/', title: home.title, description: home.description, headline: site.name },
  { path: CASE_STUDY, title: caseStudy.title, description: caseStudy.description, headline: caseStudy.headline },
]
// The ground colour of each theme, as the browser reports it.
const GROUND = { light: 'rgb(246, 247, 244)', dark: 'rgb(14, 17, 19)' }

// The tests never reach Mapbox. The build they run against has a made-up token, and this
// answers the map's requests itself: an empty style in place of the real one, nothing else.
test.beforeEach(async ({ page }) => {
  // Chrome here reports a pointer resting in the page's top-left corner once the page is laid
  // out, as a move that goes nowhere. The hero map takes any move for the visitor's first
  // input (see LiveMap.tsx), so whether it starts by itself depends on whether its code is
  // listening by then. Only the tests move the pointer here, so that move is dropped.
  await page.addInitScript(() => {
    addEventListener(
      'pointermove',
      (event) => {
        if (!event.movementX && !event.movementY) event.stopImmediatePropagation()
      },
      { capture: true },
    )
  })
  await page.route(/^https:\/\/[^/]*\.mapbox\.com\//, (route) =>
    route.request().url().includes('/styles/v1/')
      ? route.fulfill({ json: { version: 8, sources: {}, layers: [] } })
      : route.fulfill({ status: 204 }),
  )
})

const ground = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor)

/** Fails the test at the end if the page logged an error. Waits for React to take over. */
async function openWithoutErrors(page: Page, path: string) {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(path, { waitUntil: 'networkidle' })
  return () => expect(errors).toEqual([])
}

for (const { path, title, description, headline } of PAGES) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`${path} renders in the ${scheme} theme without errors`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme })
      const expectNoErrors = await openWithoutErrors(page, path)
      await expect(page).toHaveTitle(title)
      await expect(page.getByRole('heading', { level: 1, name: headline })).toBeVisible()
      await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(17, 13, 35)')
      // Nothing may be wider than the screen.
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      expectNoErrors()
    })
  }

  test(`${path} describes itself to search engines and link previews`, async ({ page, request }) => {
    await page.goto(path)
    // Search engines may list it.
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
    await expect(page.locator('meta[name="description"]')).toHaveCount(1)
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', description)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', site.url + path)
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', title)
    const image = await page.locator('meta[property="og:image"]').getAttribute('content')
    expect(image).toBe(site.url + site.socialImage.path)
    const response = await request.get(site.socialImage.path)
    expect(response.headers()['content-type']).toBe('image/png')
  })

  test(`${path} has its icons`, async ({ page, request }) => {
    await page.goto(path)
    const icons = await page
      .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')!))
    expect(icons).toHaveLength(3)
    for (const icon of icons) expect((await request.get(icon)).status(), icon).toBe(200)
  })

  test(`every link on ${path} to this site leads somewhere`, async ({ page, request }) => {
    await page.goto(path)
    const links = await page
      .locator('a[href^="/"], a[href^="#"]')
      .evaluateAll((anchors) => anchors.map((anchor) => (anchor as HTMLAnchorElement).href))
    expect(links.length).toBeGreaterThan(0)
    for (const link of new Set(links)) {
      const url = new URL(link)
      const response = await request.get(url.pathname)
      expect(response.status(), link).toBe(200)
      if (!url.hash) continue
      const target = /id="([^"]+)"/g
      const ids = [...(await response.text()).matchAll(target)].map((match) => match[1])
      expect(ids, link).toContain(url.hash.slice(1))
    }
  })
}

test('the public homepage opens directly on Vice and links to the public case study', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('iframe')).toHaveCount(0)
  await expect(page.locator('.hero')).toBeVisible()
  await expect(page.getByRole('link', { name: 'View work' })).toBeInViewport()
  await page.getByRole('link', { name: 'View work' }).click()
  await page.getByRole('link', { name: 'Case study →', exact: true }).click()
  await expect(page).toHaveURL(CASE_STUDY)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(caseStudy.headline)
})

test.describe('with JavaScript off', () => {
  test.use({ javaScriptEnabled: false })

  test('Vice shows each job and switches routes at the public URLs', async ({ page }) => {
    await page.goto('/')
    for (const stop of stops) {
      await page.getByRole('link', { name: stop.marker[0], exact: true }).click()
      await expect(page.getByText(stop.text)).toBeVisible()
    }
    await page.getByRole('link', { name: 'Read the case study' }).click()
    await expect(page).toHaveURL(CASE_STUDY)
    await expect(page.getByText(caseStudy.demo.readouts.allowed)).toBeVisible()
    const truck = caseStudy.demo.vehicles[1].button
    await page.locator('label').filter({ hasText: truck }).click()
    await expect(page.getByRole('radio', { name: truck })).toBeChecked()
    await expect(page.getByText(caseStudy.demo.readouts.avoided)).toBeVisible()
  })

  test('Classic lists every stop in full', async ({ page }) => {
    await page.goto(CLASSIC)
    await expect(page.getByRole('heading', { level: 1, name: home.hero.headline })).toBeVisible()
    // The picture of the map needs no script.
    await expect(page.getByRole('img', { name: home.map.description })).toBeVisible()
    for (const stop of stops) {
      await expect(page.getByText(stop.title)).toBeVisible()
      await expect(page.getByText(stop.text)).toBeVisible()
    }
    // The controls that need JavaScript are gone rather than dead.
    await expect(page.getByRole('button')).toHaveCount(0)
  })

  test('the Classic case study reads in full', async ({ page }) => {
    await page.goto(CLASSIC_STUDY)
    await expect(page.getByRole('heading', { level: 1, name: caseStudy.headline })).toBeVisible()
    await expect(page.getByText(caseStudy.problem.text)).toBeVisible()
    await expect(page.getByRole('img', { name: /map editor/ })).toBeVisible()
    // The demo lists what each vehicle's route comes to.
    // The hidden buttons carry the same names, hence the filter.
    for (const vehicle of caseStudy.demo.vehicles) {
      await expect(page.getByText(vehicle.button).filter({ visible: true })).toHaveCount(1)
    }
    await expect(page.getByText(caseStudy.demo.readouts.allowed)).toBeVisible()
    await expect(page.getByText(caseStudy.demo.readouts.avoided)).toBeVisible()
  })
})

/** The home headline as the browser breaks it: the words of each line. */
async function headlineLines(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  return page.locator('h1').evaluate((h1) => {
    const text = h1.firstChild as Text
    const lines: string[][] = []
    let lineTop: number | undefined
    for (const word of text.data.matchAll(/\S+/g)) {
      const range = document.createRange()
      range.setStart(text, word.index)
      range.setEnd(text, word.index + word[0].length)
      const top = Math.round(range.getBoundingClientRect().top)
      if (top !== lineTop) lines.push([])
      lineTop = top
      lines.at(-1)?.push(word[0])
    }
    return lines
  })
}

test('the home headline never leaves one word alone on its last line', async ({ page }) => {
  await page.goto(CLASSIC)
  expect((await headlineLines(page)).at(-1)?.length).toBeGreaterThan(1)
})

test('the home headline breaks the same way on a phone as beside the map', async ({ page }) => {
  // One still frame of the background. Animated, it redraws a canvas of up to 3840 x 1946
  // pixels in software WebGL on every frame at these widths, and each step here waits its
  // turn behind those frames: 8 s on two cores against 1 s still.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(CLASSIC)
  await page.setViewportSize({ width: 390, height: 844 })
  const phone = await headlineLines(page)
  expect(phone).toHaveLength(4)
  for (const width of [320, 1030, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await headlineLines(page), `${width} px wide`).toEqual(phone)
  }
})

test("both of the hero's buttons are on a phone's first screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(CLASSIC)
  await page.evaluate(() => document.fonts.ready)
  for (const { label } of [home.hero.primary, home.hero.secondary]) {
    await expect(page.getByRole('link', { name: label, exact: true })).toBeInViewport({ ratio: 1 })
  }
})

test('choosing a stop shows that stop and only that stop', async ({ page }) => {
  await openWithoutErrors(page, CLASSIC)
  const [first, , last] = stops
  await expect(page.getByText(last.title)).toBeVisible()
  await expect(page.getByText(first.title)).toBeHidden()

  await page.getByRole('button', { name: first.button }).click()
  await expect(page.getByRole('button', { name: first.button })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText(first.title)).toBeVisible()
  await expect(page.getByText(first.text)).toBeVisible()
  await expect(page.getByText(last.title)).toBeHidden()
})

test.describe('the live map', () => {
  const [first, second] = stops
  const liveMap = (page: Page) => page.locator('[data-live]')
  const button = (page: Page, stop: (typeof stops)[number]) => page.getByRole('button', { name: stop.button })

  /** The picture of the map's opening view, which holds its place until the map is there. */
  const picture = (page: Page) => page.getByRole('img', { name: home.map.description })

  /** The map waits for the visitor to do something, and moving the mouse will do. */
  async function openMap(page: Page) {
    const expectNoErrors = await openWithoutErrors(page, CLASSIC)
    await page.mouse.move(8, 8)
    return expectNoErrors
  }

  async function expectSelectorToWork(page: Page) {
    await button(page, first).click()
    await expect(page.getByText(first.title)).toBeVisible()
    await expect(page.getByText(first.text)).toBeVisible()
  }

  test('waits for the visitor before it downloads anything', async ({ page }) => {
    const requested: string[] = []
    page.on('request', (request) => requested.push(request.url()))
    await openWithoutErrors(page, CLASSIC)
    // Long enough for the map to have loaded, had it been going to.
    await page.waitForTimeout(1000)
    expect(requested.filter((url) => /career-map|mapbox/.test(url))).toEqual([])
    await page.mouse.move(8, 8)
    await expect(liveMap(page)).toBeVisible()
  })

  test('shows a picture of it in the theme in use, and downloads only that one', async ({ page, isMobile }) => {
    const shown = () => picture(page).evaluate((element) => getComputedStyle(element).backgroundImage)
    const pictures: Response[] = []
    page.on('response', (response) => response.url().includes('career-poster') && pictures.push(response))
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto(CLASSIC, { waitUntil: 'networkidle' })
    // A phone's card is too narrow for every label, so its picture has only the selected one.
    const dark = isMobile ? /career-poster-dark-(?!wide-)/ : /career-poster-dark-wide-/
    expect(await shown()).toMatch(dark)
    expect(pictures).toHaveLength(1)
    expect(pictures[0].url()).toMatch(dark)
    expect(pictures[0].ok()).toBe(true)
    // A theme chosen on the page wins over the system's.
    await page.evaluate(() => (document.documentElement.dataset.theme = 'light'))
    expect(await shown()).toContain('career-poster-light')
  })

  test("gives Mapbox's credit in words, clear of its logo, as its picture does", async ({ page }) => {
    // A style whose one source carries the real one's credit.
    const credit = [
      '<a href="https://www.mapbox.com/about/maps/">© Mapbox</a>',
      '<a href="https://www.openstreetmap.org/about/">© OpenStreetMap</a>',
      '<a class="mapbox-improve-map" href="https://apps.mapbox.com/feedback/">Improve this map</a>',
    ].join(' ')
    await page.route(/\/styles\/v1\//, (route) =>
      route.fulfill({
        json: {
          version: 8,
          sources: { streets: { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, attribution: credit } },
          layers: [{ id: 'streets', type: 'circle', source: 'streets' }],
        },
      }),
    )
    await openMap(page)
    await expect(liveMap(page).getByRole('link', { name: 'Improve this map' })).toBeVisible()
    const words = await liveMap(page).locator('.mapboxgl-ctrl-attrib').boundingBox()
    const logo = await liveMap(page).locator('.mapboxgl-ctrl-logo').boundingBox()
    if (!words || !logo) throw new Error('The credit or the logo is not on screen.')
    expect(words.x).toBeGreaterThan(logo.x + logo.width)
  })

  test("keeps the selected stop's label inside it on the narrowest screen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 })
    await openMap(page)
    await expect(liveMap(page)).toBeVisible()
    // The map opens on the last stop, at the right-hand end of the route.
    const label = await liveMap(page).getByText(stops[stops.length - 1].marker[0]).boundingBox()
    const map = await liveMap(page).boundingBox()
    if (!label || !map) throw new Error('The map or the label is not on screen.')
    expect(label.x + label.width).toBeLessThan(map.x + map.width)
  })

  test('shows that it is loading from the first input until it is there', async ({ page }) => {
    // The map's code arrives only when the test lets it.
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route(/\/career-map-.*\.js$/, async (route) => {
      await held
      await route.continue()
    })
    const loader = page.locator('.animate-stop-pulse')
    await openWithoutErrors(page, CLASSIC)
    await expect(loader).toHaveCount(0)
    await page.mouse.move(8, 8)
    await expect(loader).toHaveCount(stops.length)
    release()
    await expect(liveMap(page)).toBeVisible()
    await expect(loader).toHaveCount(0)
  })

  test('loads and follows the selector', async ({ page }) => {
    const expectNoErrors = await openMap(page)
    await expect(liveMap(page)).toBeVisible()
    await expect(page.getByRole('region', { name: home.map.description })).toBeVisible()
    await expectSelectorToWork(page)

    // A marker selects its stop too. It may be off screen by now, so no real click.
    await liveMap(page).getByText(second.marker[0]).dispatchEvent('click')
    await expect(button(page, second)).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText(second.title)).toBeVisible()
    expectNoErrors()
  })

  /** How far a stop's dot is from the middle of the map, across it, as a share of its width. */
  async function offCentre(page: Page, index: number) {
    const map = await liveMap(page).boundingBox()
    const dot = await liveMap(page).getByText(String(index + 1), { exact: true }).boundingBox()
    if (!map || !dot) throw new Error('The map or the dot is not on screen.')
    return Math.abs(dot.x + dot.width / 2 - (map.x + map.width / 2)) / map.width
  }

  test('moves to a chosen stop, the one already chosen too', async ({ page }) => {
    await openMap(page)
    await expect(liveMap(page)).toBeVisible()
    const index = stops.length - 1
    await expect(button(page, stops[index])).toHaveAttribute('aria-pressed', 'true')
    // Over the whole route, the last stop is well off the middle.
    expect(await offCentre(page, index)).toBeGreaterThan(0.1)
    await button(page, stops[index]).click()
    await expect.poll(() => offCentre(page, index), { timeout: 5000 }).toBeLessThan(0.02)
  })

  test('moves to a stop chosen before it was there', async ({ page }) => {
    // The map's code arrives only after the choice.
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route(/\/career-map-.*\.js$/, async (route) => {
      await held
      await route.continue()
    })
    const expectNoErrors = await openWithoutErrors(page, CLASSIC)
    // The visitor's first input.
    await button(page, second).click()
    release()
    await expect(liveMap(page)).toBeVisible()
    await expect.poll(() => offCentre(page, 1), { timeout: 5000 }).toBeLessThan(0.02)
    expectNoErrors()
  })

  test('keeps moving when the map is clicked on the way', async ({ page }) => {
    await openMap(page)
    await expect(liveMap(page)).toBeVisible()
    await button(page, first).click()
    const map = await liveMap(page).boundingBox()
    if (!map) throw new Error('The map is not on screen.')
    // A click that does not move the map, as on a marker.
    await page.mouse.click(map.x + 10, map.y + 10)
    await expect.poll(() => offCentre(page, 0), { timeout: 5000 }).toBeLessThan(0.02)
  })

  test('lets the wheel scroll the page', async ({ page }) => {
    await openMap(page)
    await expect(liveMap(page)).toBeVisible()
    await liveMap(page).hover()
    await page.mouse.wheel(0, 300)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
    // Mapbox has a hint about zooming with the wheel, which is off here.
    await expect(page.getByText(/scroll to zoom/)).toBeHidden()
  })

  test('loads for a visitor who prefers reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const expectNoErrors = await openMap(page)
    await expect(liveMap(page)).toBeVisible()
    await expectSelectorToWork(page)
    expectNoErrors()
  })

  test('keeps its picture without WebGL and never downloads the map', async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null
    })
    const requested: string[] = []
    page.on('request', (request) => requested.push(request.url()))
    const expectNoErrors = await openWithoutErrors(page, CLASSIC)
    // Long enough for the map to have loaded, had it been going to.
    await page.waitForTimeout(500)
    await expect(picture(page)).toBeVisible()
    expect(requested.filter((url) => /career-map|mapbox/.test(url))).toEqual([])
    await expectSelectorToWork(page)
    expectNoErrors()
  })

  test('keeps its picture when Mapbox refuses the map', async ({ page }) => {
    await page.route(/\/styles\/v1\//, (route) => route.fulfill({ status: 401, json: { message: 'Not Authorized' } }))
    const refused = page.waitForResponse(/\/styles\/v1\//)
    await page.goto(CLASSIC)
    await page.mouse.move(8, 8)
    await refused
    // The map removes itself.
    await expect(page.locator('.mapboxgl-canvas')).toHaveCount(0)
    await expect(picture(page)).toBeVisible()
    await expect(page.locator('.animate-stop-pulse')).toHaveCount(0)
    await expectSelectorToWork(page)
  })
})

test.describe('the routing demo', () => {
  const { demo } = caseStudy
  const [van, hgv] = demo.vehicles
  const liveMap = (page: Page) => page.locator('[data-live]')
  const drawing = (page: Page) => page.getByRole('img', { name: demo.description })
  const button = (page: Page, vehicle: typeof van) => page.getByRole('button', { name: vehicle.button })
  const readout = (page: Page, text: string) => page.getByText(text, { exact: true })

  /** The van crosses the bridge, and choosing the HGV shows the route that avoids it. */
  async function expectSelectorToWork(page: Page) {
    await expect(button(page, van)).toHaveAttribute('aria-pressed', 'true')
    await expect(readout(page, demo.readouts.allowed)).toBeVisible()
    await button(page, hgv).click()
    await expect(button(page, hgv)).toHaveAttribute('aria-pressed', 'true')
    await expect(readout(page, demo.readouts.avoided)).toBeVisible()
    await expect(readout(page, demo.readouts.allowed)).toBeHidden()
  }

  test('loads its map only when it comes near, and follows the selector', async ({ page }) => {
    const expectNoErrors = await openWithoutErrors(page, CLASSIC_STUDY)
    // It starts further down than a screen and a bit, so nothing has loaded yet.
    await expect(page.locator('.mapboxgl-canvas')).toHaveCount(0)
    await button(page, van).scrollIntoViewIfNeeded()
    await expect(liveMap(page)).toBeVisible()
    await expect(page.getByRole('region', { name: demo.description })).toBeVisible()
    await expect(drawing(page)).toHaveCount(0)
    await expectSelectorToWork(page)
    expectNoErrors()
  })

  test('stays a drawing without WebGL, with its credit', async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null
    })
    const expectNoErrors = await openWithoutErrors(page, CLASSIC_STUDY)
    await button(page, van).scrollIntoViewIfNeeded()
    // Long enough for the map to have loaded, had it been going to.
    await page.waitForTimeout(500)
    await expect(liveMap(page)).toBeHidden()
    await expect(drawing(page)).toBeVisible()
    await expect(page.getByRole('link', { name: demo.credit.label })).toBeVisible()
    await expectSelectorToWork(page)
    expectNoErrors()
  })
})

test('the theme control steps through the themes and the choice survives a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await openWithoutErrors(page, CLASSIC)
  const toggle = page.getByRole('button', { name: /^Theme/ })
  await expect(toggle).toHaveAccessibleName('Theme: system')
  expect(await ground(page)).toBe(GROUND.light)

  await toggle.click()
  await expect(toggle).toHaveAccessibleName('Theme: light')
  await toggle.click()
  await expect(toggle).toHaveAccessibleName('Theme: dark')
  expect(await ground(page)).toBe(GROUND.dark)

  await page.reload()
  await expect(toggle).toHaveAccessibleName('Theme: dark')
  expect(await ground(page)).toBe(GROUND.dark)

  await toggle.click()
  await expect(toggle).toHaveAccessibleName('Theme: system')
  expect(await ground(page)).toBe(GROUND.light)
})

// The second differs from a real page only by a capital letter, which is enough for the host.
for (const path of ['/no/such/road', '/work/Tesco-routing-platform']) {
  test(`${path}, which has no page, answers 404 and offers the way back`, async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => {
      // The browser's own report of the 404 is expected.
      if (message.type() === 'error' && message.location().url !== page.url()) errors.push(message.text())
    })
    page.on('pageerror', (error) => errors.push(error.message))

    const response = await page.goto(path, { waitUntil: 'networkidle' })
    expect(response?.status()).toBe(404)
    await expect(page.getByRole('heading', { level: 1, name: site.notFound.headline })).toBeVisible()
    await page.getByRole('link', { name: site.notFound.link.label }).click()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('heading', { level: 1, name: site.name })).toBeVisible()
    expect(errors).toEqual([])
  })
}

test('the host is told that every script and stylesheet of a page can be kept for good', async ({ page, request }) => {
  await page.goto('/')
  const files = await page
    .locator('script[src], link[rel="stylesheet"], link[rel="modulepreload"], link[rel="preload"]')
    .evaluateAll((elements) =>
      // The ones added while the page runs carry the site's address too.
      elements.map((element) => new URL((element.getAttribute('src') ?? element.getAttribute('href'))!, location.href).pathname),
    )
  expect(files.length).toBeGreaterThan(0)
  const rules = (await (await request.get('/_headers')).text()).split('\n')
  for (const file of files) expect(rules, file).toContain(file)
})

test('a link to a section of the other page lands on that section', async ({ page }) => {
  await openWithoutErrors(page, CASE_STUDY)
  await page.getByRole('link', { name: 'Work', exact: true }).click()
  await expect(page).toHaveURL(/\/#work$/)
  await expect(page.getByRole('heading', { name: home.work.label })).toBeInViewport()
})

test.describe('a change of page', () => {
  type Seen = { moved: string[]; animations: number }
  type Watched = typeof globalThis & { seen: Promise<Seen> | undefined }

  /**
   * Has the page note what each View Transition does: the names of the parts it moves from
   * a place on the old page to a place on the new one, and how many animations it runs in
   * all. Resolves when the transition is over.
   */
  async function watchTransitions(page: Page) {
    await page.addInitScript(() => {
      const start = document.startViewTransition?.bind(document)
      if (!start) return
      document.startViewTransition = (update) => {
        const transition = start(update)
        const seen = transition.ready.then(() => {
          const parts = document
            .getAnimations()
            .flatMap((animation) => (animation.effect as KeyframeEffect).pseudoElement ?? [])
            .filter((part) => part.startsWith('::view-transition'))
          const moved = parts.flatMap((part) => part.match(/group\((.+)\)/)?.[1] ?? [])
          return { moved: moved.filter((name) => name !== 'root'), animations: parts.length }
        })
        ;(globalThis as Watched).seen = transition.finished.then(() => seen)
        return transition
      }
    })
    return () => page.evaluate(() => (globalThis as Watched).seen)
  }

  const rowLink = (page: Page) => page.getByRole('link', { name: home.work.items[0].link.label, exact: true })
  const backLink = (page: Page) => page.getByRole('link', { name: caseStudy.back.label })

  test("carries the Tesco row into the case study's header, and back", async ({ page }) => {
    const seen = await watchTransitions(page)
    const check = await openWithoutErrors(page, CLASSIC)
    expect(await seen()).toBeUndefined()

    await rowLink(page).click()
    await expect(page.getByRole('heading', { level: 1, name: caseStudy.headline })).toBeVisible()
    // The row was on screen and the site's header was not: it is far above the work list.
    expect((await seen())?.moved).toEqual(['case-study'])
    // Named only for the change: a name costs an element a layer of its own.
    const name = await page.locator('[data-carried="case-study"]').evaluate((header) => getComputedStyle(header).viewTransitionName)
    expect(name).toBe('none')

    await backLink(page).click()
    await expect(page).toHaveURL(/\/classic#work$/)
    await expect(rowLink(page)).toBeInViewport()
    expect((await seen())?.moved).toEqual(['case-study'])
    await check()
  })

  test("carries nothing in from off screen, and holds the site's header still", async ({ page }) => {
    const seen = await watchTransitions(page)
    await openWithoutErrors(page, CLASSIC)
    await expect(rowLink(page)).not.toBeInViewport()
    await page.getByRole('link', { name: home.hero.primary.label }).click()
    await expect(page.getByRole('heading', { level: 1, name: caseStudy.headline })).toBeVisible()
    expect((await seen())?.moved).toEqual(['site-header'])
  })

  test('is not one for a move within the page', async ({ page }) => {
    const seen = await watchTransitions(page)
    await openWithoutErrors(page, CLASSIC)
    await page.getByRole('link', { name: 'Work', exact: true }).click()
    await expect(page).toHaveURL(/\/classic#work$/)
    expect(await seen()).toBeUndefined()
  })

  test('has no animation for a visitor who prefers reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const seen = await watchTransitions(page)
    await openWithoutErrors(page, CLASSIC)
    await rowLink(page).click()
    await expect(page.getByRole('heading', { level: 1, name: caseStudy.headline })).toBeVisible()
    expect(await seen()).toEqual({ moved: [], animations: 0 })
  })

  test('is a plain change of page in a browser without View Transitions', async ({ page }) => {
    await page.addInitScript(() => {
      // As in a browser that has never heard of them.
      Reflect.deleteProperty(Document.prototype, 'startViewTransition')
      const supports = CSS.supports
      CSS.supports = (...query: [string, string?]) =>
        !query[0].includes('view-transition') && Reflect.apply(supports, CSS, query)
    })
    const check = await openWithoutErrors(page, CLASSIC)
    await rowLink(page).click()
    await expect(page.getByRole('heading', { level: 1, name: caseStudy.headline })).toBeVisible()
    await backLink(page).click()
    await expect(rowLink(page)).toBeInViewport()
    await check()
  })
})

test("the case study's facts come before the story on a phone and beside it on a desktop", async ({ page, isMobile }) => {
  await page.goto(CLASSIC_STUDY)
  // A screen reader reads them where a phone shows them, before the first section.
  expect(await page.locator('main').locator('aside, h2').first().evaluate((element) => element.tagName)).toBe('ASIDE')
  const facts = await page.getByRole('complementary').boundingBox()
  const story = await page.getByRole('heading', { name: caseStudy.problem.heading }).boundingBox()
  if (!facts || !story) throw new Error('The facts or the story are not on screen.')
  if (isMobile) expect(facts.y + facts.height).toBeLessThan(story.y)
  else expect(facts.x).toBeGreaterThan(story.x + story.width)
})

test.describe('the background', () => {
  type Counted = typeof globalThis & { backgroundDraws: number }

  /** Counts the frames the background draws, by wrapping WebGL's draw call before the page loads. */
  async function countDraws(page: Page) {
    await page.addInitScript(() => {
      const counted = globalThis as Counted
      const draw = WebGLRenderingContext.prototype.drawArrays
      counted.backgroundDraws = 0
      WebGLRenderingContext.prototype.drawArrays = function (...args) {
        counted.backgroundDraws++
        draw.apply(this, args)
      }
    })
    return () => page.evaluate(() => (globalThis as Counted).backgroundDraws)
  }

  /** How many frames are drawn over a short wait, once anything in flight has settled. */
  async function drawnMeanwhile(page: Page, draws: () => Promise<number>) {
    await page.waitForTimeout(300)
    const before = await draws()
    await page.waitForTimeout(300)
    return (await draws()) - before
  }

  const background = (page: Page) => page.locator('canvas[data-ready]')

  test('animates only while it is on screen and the tab is showing', async ({ page }) => {
    const draws = await countDraws(page)
    const expectNoErrors = await openWithoutErrors(page, CLASSIC)
    await expect(background(page)).toBeVisible()
    expect(await drawnMeanwhile(page, draws)).toBeGreaterThan(0)

    await page.getByRole('heading', { name: home.contact.heading }).scrollIntoViewIfNeeded()
    await expect(background(page)).not.toBeInViewport()
    expect(await drawnMeanwhile(page, draws)).toBe(0)

    await page.getByRole('heading', { level: 1 }).scrollIntoViewIfNeeded()
    expect(await drawnMeanwhile(page, draws)).toBeGreaterThan(0)

    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(await drawnMeanwhile(page, draws)).toBe(0)
    expectNoErrors()
  })

  test('is one still frame for a visitor who prefers reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const draws = await countDraws(page)
    const expectNoErrors = await openWithoutErrors(page, CLASSIC)
    await expect(background(page)).toBeVisible()
    expect(await draws()).toBeGreaterThan(0)

    // Neither time nor the pointer redraws it.
    await page.mouse.move(200, 300)
    expect(await drawnMeanwhile(page, draws)).toBe(0)
    expectNoErrors()
  })

  test('is simply absent without WebGL', async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null
    })
    const expectNoErrors = await openWithoutErrors(page, CLASSIC)
    await expect(page.getByRole('heading', { level: 1, name: home.hero.headline })).toBeVisible()
    // Long enough for the shader to have loaded and found nothing to draw on.
    await page.waitForTimeout(500)
    await expect(background(page)).toHaveCount(0)
    expectNoErrors()
  })
})
