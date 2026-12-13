import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

import {
  accounts,
  login,
  eventCard,
  dialog,
} from './helpers'

async function checkAccessibility(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags([
      'wcag2a',
      'wcag2aa',
      'wcag21a',
      'wcag21aa',
    ])
    .analyze()

  const violations = results.violations.map(
    (violation) => ({
      id: violation.id,
      impact: violation.impact,
      description: violation.description,
      nodes: violation.nodes.map(
        (node) => ({
          target: node.target,
          html: node.html,
          failureSummary: node.failureSummary,
        }),
      ),
    }),
  )

  expect(
    violations,
    JSON.stringify(violations, null, 2),
  ).toEqual([])
}

test.describe('Accessibility verification', () => {
  for (const route of ['/', '/login', '/register']) {
    test(`checks accessibility of ${route}`, async ({ page }) => {
      await page.goto(route)

      await expect(
        page.getByRole('heading', { level: 1 }),
      ).toBeVisible()

      await checkAccessibility(page)
    })
  }

  test('checks event catalogue accessibility', async ({ page }) => {
    await login(page, accounts.customer)

    await expect(
      eventCard(page, 'Technology Conference'),
    ).toBeVisible()

    await checkAccessibility(page)
  })

  test('checks booking dialog accessibility', async ({ page }) => {
    await login(page, accounts.customer)

    await eventCard(page, 'Technology Conference')
      .getByRole('button', { name: /book/i })
      .click()

    await expect(dialog(page)).toBeVisible()

    await checkAccessibility(page)
  })

  test('checks booking history accessibility', async ({ page }) => {
    await login(page, accounts.customer)

    const historyResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/bookings/me') &&
        response.request().method() === 'GET',
    )

    await page.goto('/bookings')

    expect((await historyResponse).status()).toBe(200)

    await expect(
      page.getByRole('heading', {
        name: 'My bookings',
        exact: true,
      }),
    ).toBeVisible()

    await expect(
      page.getByText('Loading your bookings...', {
        exact: true,
      }),
    ).toHaveCount(0)

    await checkAccessibility(page)
  })

  test('checks administrator dashboard accessibility', async ({ page }) => {
    await login(page, accounts.admin)

    await page.goto('/admin')

    await expect(
      page.getByText('Available seats', {
        exact: true,
      }),
    ).toBeVisible()

    await checkAccessibility(page)
  })

  test('checks administrator event management accessibility', async ({ page }) => {
    await login(page, accounts.admin)

    await page.goto('/admin/events')

    await expect(
      page.getByRole('table'),
    ).toBeVisible()

    await checkAccessibility(page)
  })

  test('checks create event dialog accessibility', async ({ page }) => {
    await login(page, accounts.admin)

    await page.goto('/admin/events')

    await page.getByRole('button', {
      name: 'Create event',
      exact: true,
    }).click()

    await expect(dialog(page)).toBeVisible()

    await checkAccessibility(page)
  })

  test('restores keyboard focus after closing a booking dialog', async ({
    page,
  }) => {
    await login(page, accounts.customer)

    const trigger = eventCard(
      page,
      'Technology Conference',
    ).getByRole('button', { name: /book/i })

    await trigger.focus()

    await expect(trigger).toBeFocused()

    await page.keyboard.press('Enter')

    await expect(dialog(page)).toBeVisible()

    await page.keyboard.press('Escape')

    await expect(dialog(page)).toHaveCount(0)

    await expect(trigger).toBeFocused()
  })

  test('contains keyboard focus inside the booking dialog', async ({
    page,
  }) => {
    await login(page, accounts.customer)

    await eventCard(page, 'Technology Conference')
      .getByRole('button', { name: /book/i })
      .click()

    const modal = dialog(page)

    await expect(modal).toBeVisible()

    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab')

      const outsideFocus = await page.evaluate(() => {
        const active = document.activeElement
        const modal = document.querySelector('dialog[open]')

        return Boolean(
          active &&
          active !== document.body &&
          !modal?.contains(active),
        )
      })

      expect(outsideFocus).toBe(false)
    }

    await page.keyboard.press('Escape')

    await expect(modal).toHaveCount(0)
  })
})
