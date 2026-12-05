import { expect, type Page, test } from '@playwright/test'
import { caseStudy } from '../src/content/case-study.ts'
import { home, stops } from '../src/content/home.ts'

const CASE_STUDY = '/work/tesco-routing-platform'
const PAGES = [
  { path: '/', title: home.title, headline: home.hero.headline },
  { path: CASE_STUDY, title: caseStudy.title, headline: caseStudy.headline },
]
// The ground colour of each theme, as the browser reports it.
const GROUND = { light: 'rgb(246, 247, 244)', dark: 'rgb(14, 17, 19)' }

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

for (const { path, title, headline } of PAGES) {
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
    for (const stop of stops) {
      await expect(page.getByText(stop.title)).toBeVisible()
      await expect(page.getByText(stop.text)).toBeVisible()
    }
    // The controls that need JavaScript are gone rather than dead.
    await expect(page.getByRole('button')).toHaveCount(0)
  })

  test('the case study reads in full', async ({ page }) => {
    await page.goto(CASE_STUDY)
    await expect(page.getByRole('heading', { level: 1, name: caseStudy.headline })).toBeVisible()
    await expect(page.getByText(caseStudy.problem.text)).toBeVisible()
    await expect(page.getByRole('img', { name: /map editor/ })).toBeVisible()
  })
})

test('choosing a stop shows that stop and only that stop', async ({ page }) => {
  await openWithoutErrors(page, '/')
  const [first, , last] = stops
  await expect(page.getByText(last.title)).toBeVisible()
  await expect(page.getByText(first.title)).toBeHidden()

  await page.getByRole('button', { name: first.button }).click()
  await expect(page.getByRole('button', { name: first.button })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText(first.title)).toBeVisible()
  await expect(page.getByText(first.text)).toBeVisible()
  await expect(page.getByText(last.title)).toBeHidden()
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

test('a link to a section of the other page lands on that section', async ({ page }) => {
  await openWithoutErrors(page, CASE_STUDY)
  await page.getByRole('link', { name: 'Work', exact: true }).click()
  await expect(page).toHaveURL(/\/#work$/)
  await expect(page.getByRole('heading', { name: home.work.label })).toBeInViewport()
})
