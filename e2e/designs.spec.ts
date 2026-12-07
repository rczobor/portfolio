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

  // With no choice in the address, the first design.
  await expect.poll(() => framed(page)).toBe('/designs/relief/')
  await expect(bar.getByRole('link', { name: 'Relief' })).toHaveAttribute('aria-current', 'true')
  await expect(page.frameLocator('iframe').getByRole('heading', { level: 1 })).toBeVisible()

  await bar.getByRole('link', { name: 'Lines' }).click()
  await expect(page).toHaveURL(`${SHELL}#lines`)
  await expect.poll(() => framed(page)).toBe('/designs/lines/')
  await expect(bar.getByRole('link', { name: 'Lines' })).toHaveAttribute('aria-current', 'true')
  await expect(bar.getByRole('link', { name: 'Relief' })).not.toHaveAttribute('aria-current')
  await expect(bar.getByRole('link', { name: 'Open on its own' })).toHaveAttribute('href', /\/designs\/lines\/$/)

  await page.goBack()
  await expect.poll(() => framed(page)).toBe('/designs/relief/')
})
