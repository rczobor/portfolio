import { expect, type Page, type Response, test } from '@playwright/test'
import { caseStudy } from '../src/content/case-study.ts'
import { home, stops } from '../src/content/home.ts'
import { site } from '../src/content/site.ts'

const CASE_STUDY = '/work/tesco-routing-platform'
const PAGES = [
  { path: '/', title: home.title, description: home.description, headline: home.hero.headline },
  { path: CASE_STUDY, title: caseStudy.title, description: caseStudy.description, headline: caseStudy.headline },
]
// The ground colour of each theme, as the browser reports it.
const GROUND = { light: 'rgb(255, 255, 255)', dark: 'rgb(15, 17, 20)' }

// The tests never reach Mapbox. The build they run against has a made-up token, and this
// answers the map's requests itself: an empty style in place of the real one, nothing else.
test.beforeEach(async ({ page }) => {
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
      expect(await ground(page)).toBe(GROUND[scheme])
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

test.describe('with JavaScript off', () => {
  test.use({ javaScriptEnabled: false })

  test('the home page lists every stop in full', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: home.hero.headline })).toBeVisible()
    // The picture of the map needs no script.
    await expect(page.getByRole('img', { name: home.map.description })).toBeVisible()
    for (const stop of stops) {
      await expect(page.getByText(stop.title)).toBeVisible()
      if (stop.text) await expect(page.getByText(stop.text)).toBeVisible()
    }
    // The controls that need JavaScript are gone rather than dead.
    await expect(page.getByRole('button')).toHaveCount(0)
  })

  test('the case study reads in full', async ({ page }) => {
    await page.goto(CASE_STUDY)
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

test('the home headline never leaves one word alone on its last line', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  const lastLine = await page.locator('h1').evaluate((h1) => {
    const text = h1.firstChild as Text
    const tops = [...text.data.matchAll(/\S+/g)].map((word) => {
      const range = document.createRange()
      range.setStart(text, word.index)
      range.setEnd(text, word.index + word[0].length)
      return Math.round(range.getBoundingClientRect().top)
    })
    return tops.filter((top) => top === Math.max(...tops)).length
  })
  expect(lastLine).toBeGreaterThan(1)
})

test('choosing a stop shows that stop and only that stop', async ({ page }) => {
  await openWithoutErrors(page, '/')
  const [first, , last] = stops
  await expect(page.getByText(last.title)).toBeVisible()
  await expect(page.getByText(first.title)).toBeHidden()

  await page.getByRole('button', { name: first.button }).click()
  await expect(page.getByRole('button', { name: first.button })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText(first.title)).toBeVisible()
  // In the key: the stop's label on the map has its years too.
  await expect(page.getByRole('listitem').filter({ hasText: first.title }).getByText(first.years)).toBeVisible()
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
    const expectNoErrors = await openWithoutErrors(page, '/')
    await page.mouse.move(8, 8)
    return expectNoErrors
  }

  async function expectSelectorToWork(page: Page) {
    await button(page, first).click()
    // In the key: the stop's label on the map has its years too.
    const details = page.getByRole('listitem').filter({ hasText: first.title })
    await expect(details).toBeVisible()
    await expect(details.getByText(first.years)).toBeVisible()
  }

  test('waits for the visitor before it downloads anything', async ({ page }) => {
    const requested: string[] = []
    page.on('request', (request) => requested.push(request.url()))
    await openWithoutErrors(page, '/')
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
    await page.goto('/', { waitUntil: 'networkidle' })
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

  test('shows that it is loading from the first input until it is there', async ({ page }) => {
    // The map's code arrives only when the test lets it.
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route(/\/career-map-.*\.js$/, async (route) => {
      await held
      await route.continue()
    })
    const loader = page.locator('.animate-stop-pulse')
    await openWithoutErrors(page, '/')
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
    await liveMap(page).getByText('2', { exact: true }).dispatchEvent('click')
    await expect(button(page, second)).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText(second.title)).toBeVisible()
    expectNoErrors()
  })

  /**
   * How far a stop's dot is from the middle of the map, across it, as a share of its width.
   * With `close`, from the middle of the room the map keeps clear of the page's boxes when it
   * is close to a stop.
   */
  async function offCentre(page: Page, index: number, { close = true } = {}) {
    const map = await liveMap(page).boundingBox()
    const dot = await liveMap(page).getByText(String(index + 1), { exact: true }).boundingBox()
    if (!map || !dot) throw new Error('The map or the dot is not on screen.')
    // The middle of the room the page's boxes leave, and close to a stop, of what more is kept clear.
    const { left, right } = await liveMap(page)
      .locator('.mapboxgl-map')
      .evaluate((container, close) => {
        const style = getComputedStyle(container)
        const inset = (name: string) => Number.parseFloat(style.getPropertyValue(name)) || 0
        return { left: inset('--map-left') + (close ? inset('--close-left') : 0), right: inset('--map-right') }
      }, close)
    return Math.abs(dot.x + dot.width / 2 - (map.x + (left + map.width - right) / 2)) / map.width
  }

  test('moves to a chosen stop, the one already chosen too', async ({ page }) => {
    await openMap(page)
    await expect(liveMap(page)).toBeVisible()
    const index = stops.length - 1
    await expect(button(page, stops[index])).toHaveAttribute('aria-pressed', 'true')
    // Over the whole route, the last stop is well off the middle.
    expect(await offCentre(page, index, { close: false })).toBeGreaterThan(0.1)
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
    const expectNoErrors = await openWithoutErrors(page, '/')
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
    const expectNoErrors = await openWithoutErrors(page, '/')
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
    await page.goto('/')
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

  test('loads its map once the visitor does something, and follows the selector', async ({ page }) => {
    const expectNoErrors = await openWithoutErrors(page, CASE_STUDY)
    // It opens the page, but waits for the visitor all the same.
    await expect(page.locator('.mapboxgl-canvas')).toHaveCount(0)
    await page.mouse.move(8, 8)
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
    const expectNoErrors = await openWithoutErrors(page, CASE_STUDY)
    await page.mouse.move(8, 8)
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
  await openWithoutErrors(page, '/')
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
    await expect(page.getByRole('heading', { level: 1, name: home.hero.headline })).toBeVisible()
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

test('the case study says what it is before its demo asks anything', async ({ page, isMobile }) => {
  // The phone the page is designed for.
  if (isMobile) await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(CASE_STUDY)
  const title = page.getByRole('heading', { level: 1, name: caseStudy.headline })
  const vehicles = page.getByRole('group', { name: caseStudy.demo.vehicleLabel })
  // A screen reader meets the title first, and the vehicles after the introduction.
  expect(await page.locator('main').locator('h1, h2').first().textContent()).toBe(caseStudy.headline)
  const order = await page
    .locator('main')
    .evaluate(
      (main, texts) => [...main.querySelectorAll('h1, p, fieldset')].map((element) => element.tagName === 'FIELDSET' ? 'vehicles' : texts.indexOf(element.textContent ?? '')).filter((entry) => entry !== -1),
      [caseStudy.headline, caseStudy.introduction],
    )
  expect(order.slice(0, 3)).toEqual([0, 1, 'vehicles'])
  // And the title is on the first screen, above the vehicles.
  await expect(title).toBeInViewport({ ratio: 1 })
  const titleBox = await title.boundingBox()
  const vehiclesBox = await vehicles.boundingBox()
  if (!titleBox || !vehiclesBox) throw new Error('The title or the vehicles are not on the page.')
  expect(titleBox.y + titleBox.height).toBeLessThan(vehiclesBox.y)
})

test("the case study's facts come before the story on a phone and beside it on a desktop", async ({ page, isMobile }) => {
  await page.goto(CASE_STUDY)
  // A screen reader reads them where a phone shows them, before the story.
  const order = await page
    .locator('main')
    .locator('aside, h2')
    .evaluateAll((elements) => elements.map((element) => (element.tagName === 'ASIDE' ? 'facts' : element.textContent)))
  expect(order.indexOf('facts')).toBe(order.indexOf(caseStudy.problem.heading) - 1)
  const facts = await page.getByRole('complementary').boundingBox()
  const story = await page.getByRole('heading', { name: caseStudy.problem.heading }).boundingBox()
  if (!facts || !story) throw new Error('The facts or the story are not on screen.')
  if (isMobile) expect(facts.y + facts.height).toBeLessThan(story.y)
  else expect(facts.x).toBeGreaterThan(story.x + story.width)
})
