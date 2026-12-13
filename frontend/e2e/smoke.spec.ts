import { expect, test } from '@playwright/test'

test.describe('Application smoke tests', () => {
  test('renders the Evently home page', async ({ page }) => {
    const errors: string[] = []

    page.on('pageerror', (error) => {
      errors.push(error.message)
    })

    const response = await page.goto('/')

    expect(response?.ok()).toBe(true)

    await expect(page).toHaveTitle(/Evently/i)

    await expect(
      page.getByRole('heading', {
        name: 'Event Ticket Booking System',
      }),
    ).toBeVisible()

    expect(errors).toEqual([])
  })

  test('renders the login page', async ({ page }) => {
    await page.goto('/login')

    await expect(
      page.getByRole('heading', {
        name: 'Sign in',
        exact: true,
      }),
    ).toBeVisible()

    await expect(
      page.getByLabel(/email address/i),
    ).toBeVisible()

    await expect(
      page.getByLabel(/^password\s*\*?$/i),
    ).toBeVisible()
  })

  test('renders the registration page', async ({ page }) => {
    await page.goto('/register')

    await expect(
      page.getByRole('heading', {
        name: 'Create an account',
      }),
    ).toBeVisible()
  })

  for (const route of [
    '/events',
    '/bookings',
    '/admin',
    '/admin/events',
  ]) {
    test(`protects ${route} from guests`, async ({ page }) => {
      await page.goto(route)

      await expect(page).toHaveURL(/\/login$/)

      await expect(
        page.getByRole('heading', {
          name: 'Sign in',
          exact: true,
        }),
      ).toBeVisible()
    })
  }

  test('renders the home page on a mobile viewport', async ({
    page,
  }) => {
    await page.setViewportSize({
      width: 375,
      height: 812,
    })

    await page.goto('/')

    await expect(
      page.getByRole('heading', {
        name: 'Event Ticket Booking System',
      }),
    ).toBeVisible()

    const hasHorizontalOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        window.innerWidth,
    )

    expect(hasHorizontalOverflow).toBe(false)
  })
})
