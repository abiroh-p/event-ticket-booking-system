import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import {
  accounts,
  login,
  eventCard,
  dialog,
} from './helpers'

async function checkPageWidth(page: Page) {
  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
  }))

  expect(dimensions.document).toBeLessThanOrEqual(
    dimensions.viewport + 1,
  )
}

const viewports = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
]

test.describe('Responsive layouts', () => {
  for (const viewport of viewports) {
    test(`customer catalogue fits ${viewport.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      })

      await login(page, accounts.customer)

      await expect(
        eventCard(page, 'Technology Conference'),
      ).toBeVisible()

      await checkPageWidth(page)
    })

    test(`administrator table fits ${viewport.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      })

      await login(page, accounts.admin)

      await page.goto('/admin/events')

      await expect(
        page.getByRole('table'),
      ).toBeVisible()

      await checkPageWidth(page)
    })
  }

  test('booking dialog remains inside the mobile viewport', async ({
    page,
  }) => {
    await page.setViewportSize({
      width: 375,
      height: 812,
    })

    await login(page, accounts.customer)

    await eventCard(page, 'Technology Conference')
      .getByRole('button', { name: /book/i })
      .click()

    const modal = dialog(page)

    await expect(modal).toBeVisible()

    const bounds = await modal.boundingBox()

    expect(bounds).not.toBeNull()

    if (!bounds) {
      throw new Error('Dialog bounds unavailable.')
    }

    expect(bounds.x).toBeGreaterThanOrEqual(0)

    expect(bounds.x + bounds.width)
      .toBeLessThanOrEqual(376)

    expect(bounds.y).toBeGreaterThanOrEqual(0)

    expect(bounds.y + bounds.height)
      .toBeLessThanOrEqual(813)

    await checkPageWidth(page)

    await modal.getByRole('button', {
      name: 'Cancel',
      exact: true,
    }).click()

    await expect(modal).toHaveCount(0)
  })

  test('administrator creation form remains usable on mobile', async ({
    page,
  }) => {
    await page.setViewportSize({
      width: 375,
      height: 812,
    })

    await login(page, accounts.admin)

    await page.goto('/admin/events')

    await page.getByRole('button', {
      name: 'Create event',
      exact: true,
    }).click()

    const modal = dialog(page)

    await expect(modal).toBeVisible()

    await modal.getByLabel(/^Event code/i)
      .fill('MOBILE-TEST')

    await modal.getByRole('button', {
      name: 'Cancel',
      exact: true,
    }).click()

    await expect(modal).toHaveCount(0)

    await checkPageWidth(page)
  })
})
