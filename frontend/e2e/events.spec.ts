import { expect, test } from '@playwright/test'

import {
  accounts,
  login,
  eventCard,
} from './helpers'

test.describe('Event discovery', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, accounts.customer)

    await expect(
      eventCard(page, 'Technology Conference'),
    ).toBeVisible()
  })

  test('displays upcoming events and excludes past events', async ({ page }) => {
    for (const name of [
      'Technology Conference',
      'Live Music Festival',
      'Football Championship',
      'Community Meetup',
    ]) {
      await expect(eventCard(page, name)).toBeVisible()
    }

    await expect(
      eventCard(page, 'Past Music Event'),
    ).toHaveCount(0)
  })

  test('prevents booking sold-out events', async ({ page }) => {
    const card = eventCard(page, 'Football Championship')

    await expect(card.getByText(/sold out/i).first())
      .toBeVisible()

    await expect(
      card.getByRole('button', {
        name: /book|sold out/i,
      }),
    ).toBeDisabled()
  })

  test('searches events by name and resets filters', async ({ page }) => {
    await page.getByLabel(/event name/i)
      .fill('Technology')

    await page.getByRole('button', {
      name: /apply filters|search events|search/i,
    }).click()

    await expect(
      eventCard(page, 'Technology Conference'),
    ).toBeVisible()

    await expect(
      eventCard(page, 'Live Music Festival'),
    ).toHaveCount(0)

    await page.getByRole('button', {
      name: /reset filters|clear filters|reset/i,
    }).click()

    await expect(
      eventCard(page, 'Live Music Festival'),
    ).toBeVisible()
  })

  test('filters events by category', async ({ page }) => {
    await page.getByLabel(/^category/i)
      .selectOption('concert')

    await page.getByRole('button', {
      name: /apply filters|search events|search/i,
    }).click()

    await expect(
      eventCard(page, 'Live Music Festival'),
    ).toBeVisible()

    await expect(
      eventCard(page, 'Technology Conference'),
    ).toHaveCount(0)
  })

  test('displays empty search results', async ({ page }) => {
    await page.getByLabel(/event name/i)
      .fill('Nonexistent-E2E-Event')

    await page.getByRole('button', {
      name: /apply filters|search events|search/i,
    }).click()

    await expect(
      page.getByRole('heading', {
        name: /no matching events/i,
      }),
    ).toBeVisible()
  })
})
