import { expect, test } from '@playwright/test'

const name = { level: 1, name: 'Róbert Czobor' } as const

test.describe('with JavaScript off', () => {
  test.use({ javaScriptEnabled: false })

  test('the home page still reads', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle('Róbert Czobor | Senior Frontend Engineer')
    await expect(page.getByRole('heading', name)).toBeVisible()
  })
})

test('the home page starts up without errors', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))

  // Waiting for the network to go quiet gives React time to take over the page.
  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', name)).toBeVisible()
  expect(errors).toEqual([])
})
