import { expect, type Page, test } from '@playwright/test'

// The designs under review (scripts/build-designs.ts): a bar of links and a frame.
const SHELL = '/designs/'

/** Where the frame is, as a path. */
const framed = (page: Page) => page.evaluate(() => document.querySelector('iframe')?.contentWindow?.location.pathname)

test('the bar switches the design in the frame, and back returns to the one before', async ({ page }) => {
  // The designs then draw one still frame. Animating in software WebGL, they slow the tests
  // running beside this one.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(SHELL)
  await expect(page).toHaveTitle('Designs')
  const bar = page.getByRole('navigation', { name: 'Designs' })

  await expect(bar.locator('[data-design]')).toHaveText(['Vice', 'Night drive', 'Relief', 'Classic'])

  // With no choice in the address, the first design.
  await expect.poll(() => framed(page)).toBe('/designs/vice/')
  await expect(bar.getByRole('link', { name: 'Vice' })).toHaveAttribute('aria-current', 'true')
  await expect(page.frameLocator('iframe').getByRole('heading', { level: 1 })).toBeVisible()

  await bar.getByRole('link', { name: 'Night drive' }).click()
  await expect(page).toHaveURL(`${SHELL}#night-drive`)
  await expect.poll(() => framed(page)).toBe('/designs/night-drive/')
  await expect(bar.getByRole('link', { name: 'Night drive' })).toHaveAttribute('aria-current', 'true')
  await expect(bar.getByRole('link', { name: 'Vice' })).not.toHaveAttribute('aria-current')
  await expect(bar.getByRole('link', { name: 'Open on its own' })).toHaveAttribute('href', /\/designs\/night-drive\/$/)

  await page.goBack()
  await expect.poll(() => framed(page)).toBe('/designs/vice/')
})

test.describe('Vice', () => {
  test.use({ javaScriptEnabled: false, reducedMotion: 'reduce' })

  test('map pins reveal career stops and link to the routing case study without JavaScript', async ({ page }) => {
    await page.goto('/designs/vice/')
    await page.getByRole('link', { name: 'Career map' }).click()
    await page.getByRole('link', { name: 'BlackRock' }).click()
    await expect(page.getByText('Associate to Vice President')).toBeVisible()
    await page.getByRole('link', { name: 'Tesco', exact: true }).click()
    await page.getByRole('link', { name: 'Read the case study' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("A live map of Tesco's own road rules")
  })
})
