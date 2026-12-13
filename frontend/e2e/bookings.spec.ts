import { expect, test } from '@playwright/test'

import {
  accounts,
  login,
  eventCard,
  dialog,
} from './helpers'

test.describe('Customer bookings', () => {
  test('books tickets, verifies history, and restores inventory on cancellation', async ({
    page,
    browser,
  }) => {
    await login(page, accounts.customer)

    const card = eventCard(page, 'Technology Conference')

    await expect(card).toBeVisible()
    await expect(card).toContainText(/100\s*seats/i)

    await card.getByRole('button', {
      name: /book/i,
    }).click()

    const modal = dialog(page)

    await modal.getByLabel(/number of tickets/i)
      .fill('2')

    await expect(modal).toContainText('999.98')

    const bookingResponse = page.waitForResponse(
      (response) =>
        /\/api\/events\/\d+\/book$/.test(response.url()) &&
        response.request().method() === 'POST',
    )

    await modal.getByRole('button', {
      name: 'Confirm booking',
    }).click()

    const response = await bookingResponse

    expect(response.status()).toBe(201)

    const booking = await response.json()

    expect(booking.tickets).toBe(2)
    expect(booking.unit_price).toBe('499.99')
    expect(booking.total_price).toBe('999.98')
    expect(booking.status).toBe('confirmed')

    await expect(
      modal.getByRole('heading', {
        name: 'Booking confirmed',
      }),
    ).toBeVisible()

    await modal.getByRole('button', {
      name: 'Done',
    }).click()

    await expect(card).toContainText(/98\s*seats/i)

    await page.goto('/bookings')

    const bookingCard = page.getByRole('listitem')
      .filter({ hasText: `Booking #${booking.id}` })

    await expect(bookingCard).toBeVisible()
    await expect(bookingCard).toContainText('Technology Conference')
    await expect(bookingCard).toContainText('Confirmed')
    await expect(bookingCard).toContainText('999.98')

    // A second browser context represents a separate customer.
    const context = await browser.newContext({
      baseURL: 'http://127.0.0.1:5174',
    })

    try {
      const otherPage = await context.newPage()

      await login(otherPage, accounts.customer2)

      const historyResponse = otherPage.waitForResponse(
        (response) =>
          response.url().endsWith('/api/bookings/me') &&
          response.request().method() === 'GET',
      )

      await otherPage.goto('/bookings')

      const history = await historyResponse

      expect(history.status()).toBe(200)

      const otherBookings = await history.json()

      expect(Array.isArray(otherBookings)).toBe(true)

      expect(
        otherBookings.map(
          (item: { id: number }) => item.id,
        ),
      ).not.toContain(booking.id)

      await expect(
        otherPage.getByRole('heading', {
          name: 'My bookings',
          exact: true,
        }),
      ).toBeVisible()

      await expect(
        otherPage.getByText(`Booking #${booking.id}`, {
          exact: true,
        }),
      ).toHaveCount(0)
    } finally {
      await context.close()
    }

    await page.reload()

    await expect(bookingCard).toBeVisible()

    await bookingCard.getByRole('button', {
      name: /cancel booking/i,
    }).click()

    await modal.getByRole('button', {
      name: 'Keep booking',
    }).click()

    await expect(bookingCard).toContainText('Confirmed')

    await bookingCard.getByRole('button', {
      name: /cancel booking/i,
    }).click()

    const cancellationResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith(
          `/api/bookings/${booking.id}/cancel`,
        ) &&
        response.request().method() === 'POST',
    )

    await modal.getByRole('button', {
      name: 'Confirm cancellation',
    }).click()

    const cancelled = await cancellationResponse

    expect(cancelled.status()).toBe(200)

    const cancellation = await cancelled.json()

    expect(cancellation.status).toBe('cancelled')
    expect(cancellation.total_price).toBe('999.98')

    await expect(bookingCard).toContainText('Cancelled')

    await expect(
      bookingCard.getByRole('button', {
        name: /cancel booking/i,
      }),
    ).toHaveCount(0)

    await page.goto('/events')

    await expect(
      eventCard(page, 'Technology Conference'),
    ).toContainText(/100\s*seats/i)
  })

  test('rejects invalid ticket quantities before submission', async ({
    page,
  }) => {
    await login(page, accounts.customer)

    const card = eventCard(page, 'Live Music Festival')

    await card.getByRole('button', {
      name: /book/i,
    }).click()

    const modal = dialog(page)

    const quantity = modal.getByLabel(/number of tickets/i)

    const confirm = modal.getByRole('button', {
      name: 'Confirm booking',
    })

    for (const value of ['0', '-1', '1.5', '6']) {
      await quantity.fill(value)

      await expect(confirm).toBeDisabled()
    }

    await quantity.fill('2')

    await expect(confirm).toBeEnabled()

    await modal.getByRole('button', {
      name: 'Cancel',
      exact: true,
    }).click()

    await expect(modal).toHaveCount(0)

    await expect(card).toContainText(/5\s*seats/i)
  })

  test('books and cancels a free event', async ({ page }) => {
    await login(page, accounts.customer)

    const card = eventCard(page, 'Community Meetup')

    await card.getByRole('button', {
      name: /book/i,
    }).click()

    const modal = dialog(page)

    await modal.getByLabel(/number of tickets/i)
      .fill('1')

    const bookingResponse = page.waitForResponse(
      (response) =>
        /\/api\/events\/\d+\/book$/.test(response.url()) &&
        response.request().method() === 'POST',
    )

    await modal.getByRole('button', {
      name: 'Confirm booking',
    }).click()

    const response = await bookingResponse

    expect(response.status()).toBe(201)

    const booking = await response.json()

    expect(booking.total_price).toBe('0.00')

    await modal.getByRole('button', {
      name: 'Done',
    }).click()

    await page.goto('/bookings')

    const bookingCard = page.getByRole('listitem')
      .filter({ hasText: `Booking #${booking.id}` })

    await expect(bookingCard).toBeVisible()

    await bookingCard.getByRole('button', {
      name: /cancel booking/i,
    }).click()

    await modal.getByRole('button', {
      name: 'Confirm cancellation',
    }).click()

    await expect(bookingCard).toContainText('Cancelled')
  })
})
