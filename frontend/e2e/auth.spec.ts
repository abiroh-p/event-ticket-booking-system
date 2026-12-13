import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

import {
  accounts,
  password,
  login,
  logout,
} from './helpers'

test.describe('Authentication and authorization', () => {
  test('registers a customer and signs in', async ({ page }) => {
    const email = `e2e-${randomUUID()}@evently.test`

    await page.goto('/register')

    await page.getByLabel(/first name/i).fill('Browser')
    await page.getByLabel(/last name/i).fill('Tester')

    await page.getByLabel(/email address/i).fill(email)

    await page
      .getByLabel(/^password\s*\*?$/i)
      .fill(password)

    await page
      .getByLabel(/confirm password/i)
      .fill(password)

    await page.getByRole('button', {
      name: /create account|register|create an account/i,
    }).click()

    await expect(page).toHaveURL(/\/login$/)

    await login(page, email)
  })

  test('rejects incorrect credentials', async ({ page }) => {
    await page.goto('/login')

    await page.getByLabel(/email address/i)
      .fill(accounts.customer)

    await page.getByLabel(/^password\s*\*?$/i)
      .fill('IncorrectPassword!2026')

    const responsePromise = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/auth/login') &&
        response.request().method() === 'POST',
    )

    await page.getByRole('button', {
      name: 'Sign in',
      exact: true,
    }).click()

    const response = await responsePromise

    expect(response.status()).toBe(401)

    await expect(page.getByRole('alert').first())
      .toBeVisible()

    await expect(page).toHaveURL(/\/login$/)
  })

  test('restores authentication after browser reload', async ({ page }) => {
    await login(page, accounts.customer)

    await page.reload()

    await expect(page).toHaveURL(/\/events$/)

    await expect(
      page.getByRole('heading', {
        name: 'Technology Conference',
      }),
    ).toBeVisible()
  })

  test('signs out and clears stored authentication', async ({ page }) => {
    await login(page, accounts.customer)

    await logout(page)

    const tokens = await page.evaluate(
      () => sessionStorage.getItem('evently.auth.tokens'),
    )

    expect(tokens).toBeNull()

    await page.goto('/bookings')

    await expect(page).toHaveURL(/\/login$/)
  })

  test('denies customer access to administrator routes', async ({ page }) => {
    await login(page, accounts.customer)

    for (const route of ['/admin', '/admin/events']) {
      await page.goto(route)

      await expect(
        page.getByRole('heading', {
          name: /access denied/i,
        }),
      ).toBeVisible()

      await expect(
        page.getByRole('button', {
          name: 'Create event',
          exact: true,
        }),
      ).toHaveCount(0)
    }
  })

  test('allows an administrator to access the dashboard', async ({ page }) => {
    await login(page, accounts.admin)

    await page.goto('/admin')

    await expect(
      page.getByRole('heading', {
        name: 'Administration overview',
      }),
    ).toBeVisible()

    await expect(
      page.getByText('Available seats', {
        exact: true,
      }),
    ).toBeVisible()
  })

  test('refreshes an invalid access token using a valid refresh token', async ({ page }) => {
    await login(page, accounts.customer)

    await expect(
      page.getByRole('heading', {
        name: 'Technology Conference',
      }),
    ).toBeVisible()

    await page.evaluate(() => {
      const raw = sessionStorage.getItem('evently.auth.tokens')

      if (!raw) {
        throw new Error('Expected an authenticated session.')
      }

      const tokens = JSON.parse(raw)

      tokens.access = 'invalid-e2e-access-token'

      sessionStorage.setItem(
        'evently.auth.tokens',
        JSON.stringify(tokens),
      )
    })

    const refreshResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/auth/refresh') &&
        response.request().method() === 'POST',
    )

    await page.reload()

    expect((await refreshResponse).status()).toBe(200)

    await expect(
      page.getByRole('heading', {
        name: 'Technology Conference',
      }),
    ).toBeVisible()

    await expect(page).toHaveURL(/\/events$/)
  })
})
