import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

import {
  accounts,
  login,
  openAdminEvents,
  createEvent,
  eventRow,
  eventCard,
  dialog,
} from './helpers'

test.describe('Administrator workflows', () => {
  test('creates, edits, adds seats and deletes an event', async ({
    page,
    browser,
  }) => {
    await openAdminEvents(page)

    const code = `E2E-${randomUUID().slice(0, 8)}`

    await createEvent(page, {
      code,
      name: 'E2E Developer Summit',
      seats: 50,
    })

    let row = eventRow(page, 'E2E Developer Summit')

    await expect(
      row.getByRole('cell', {
        name: '50',
        exact: true,
      }),
    ).toBeVisible()

    await row.getByRole('button', {
      name: 'Edit E2E Developer Summit',
    }).click()

    const modal = dialog(page)

    await expect(
      modal.getByLabel(/^Event name/i),
    ).toHaveValue('E2E Developer Summit')

    await expect(
      modal.getByLabel(/^Initial seats/i),
    ).toHaveCount(0)

    await modal.getByLabel(/^Event name/i)
      .fill('Updated Developer Summit')

    await modal.getByLabel(/^Ticket price/i)
      .fill('350.00')

    const updateResponse = page.waitForResponse(
      (response) =>
        /\/api\/events\/\d+$/.test(response.url()) &&
        response.request().method() === 'PUT',
    )

    await modal.getByRole('button', {
      name: 'Save changes',
    }).click()

    const updated = await updateResponse

    expect(updated.status()).toBe(200)

    expect(
      updated.request().postDataJSON(),
    ).not.toHaveProperty('seats_available')

    await expect(
      page.getByText('Event updated successfully.'),
    ).toBeVisible()

    row = eventRow(page, 'Updated Developer Summit')

    await expect(row).toBeVisible()
    await expect(row).toContainText('350.00')

    await row.getByRole('button', {
      name: 'Add seats to Updated Developer Summit',
    }).click()

    const additionalSeats = modal.getByLabel(
      /additional seats/i,
    )

    await additionalSeats.fill('0')

    await expect(
      modal.getByRole('button', {
        name: 'Confirm add seats',
      }),
    ).toBeDisabled()

    await additionalSeats.fill('25')

    await modal.getByRole('button', {
      name: 'Confirm add seats',
    }).click()

    await expect(
      page.getByText('Seats added successfully.'),
    ).toBeVisible()

    await expect(
      row.getByRole('cell', {
        name: '75',
        exact: true,
      }),
    ).toBeVisible()

    // Verify the customer's view using a separate browser session.
    const context = await browser.newContext({
      baseURL: 'http://127.0.0.1:5174',
    })

    try {
      const customer = await context.newPage()

      await login(customer, accounts.customer2)

      const card = eventCard(
        customer,
        'Updated Developer Summit',
      )

      await expect(card).toBeVisible()
      await expect(card).toContainText('350.00')
      await expect(card).toContainText(/75\s*seats/i)

      await row.getByRole('button', {
        name: 'Delete Updated Developer Summit',
      }).click()

      await modal.getByRole('button', {
        name: 'Cancel',
        exact: true,
      }).click()

      await expect(row).toBeVisible()

      await row.getByRole('button', {
        name: 'Delete Updated Developer Summit',
      }).click()

      const deleteResponse = page.waitForResponse(
        (response) =>
          /\/api\/events\/\d+$/.test(response.url()) &&
          response.request().method() === 'DELETE',
      )

      await modal.getByRole('button', {
        name: 'Confirm deletion',
      }).click()

      expect((await deleteResponse).status()).toBe(204)

      await expect(
        page.getByText('Event deleted successfully.'),
      ).toBeVisible()

      await expect(row).toHaveCount(0)

      await customer.reload()

      await expect(
        eventCard(customer, 'Technology Conference'),
      ).toBeVisible()

      await expect(card).toHaveCount(0)
    } finally {
      await context.close()
    }
  })

  test('rejects duplicate event codes', async ({ page }) => {
    await openAdminEvents(page)

    await page.getByRole('button', {
      name: 'Create event',
      exact: true,
    }).click()

    const modal = dialog(page)

    await modal.getByLabel(/^Event code/i).fill('E2E-001')
    await modal.getByLabel(/^Event name/i).fill('Duplicate event')
    await modal.getByLabel(/^Venue/i).fill('Test venue')

    await modal.getByLabel(/^Category/i)
      .selectOption('conference')

    const date = new Date(Date.now() + 30 * 86_400_000)

    await modal.getByLabel(/^Event date and time/i)
      .fill(`${date.toISOString().slice(0, 10)}T10:00`)

    await modal.getByLabel(/^Ticket price/i).fill('250')
    await modal.getByLabel(/^Initial seats/i).fill('10')

    const responsePromise = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/events') &&
        response.request().method() === 'POST',
    )

    await modal.getByRole('button', {
      name: 'Create event',
      exact: true,
    }).click()

    expect((await responsePromise).status()).toBe(400)

    await expect(modal.getByRole('alert').first())
      .toBeVisible()

    await expect(modal).toBeVisible()
  })

  test('prevents deleting an event with booking history', async ({
    page,
    browser,
  }) => {
    await openAdminEvents(page)

    const code = `E2E-${randomUUID().slice(0, 8)}`

    await createEvent(page, {
      code,
      name: 'E2E Protected Event',
      seats: 20,
    })

    const context = await browser.newContext({
      baseURL: 'http://127.0.0.1:5174',
    })

    try {
      const customer = await context.newPage()

      await login(customer, accounts.customer2)

      await eventCard(customer, 'E2E Protected Event')
        .getByRole('button', { name: /book/i })
        .click()

      const customerDialog = dialog(customer)

      await customerDialog
        .getByLabel(/number of tickets/i)
        .fill('1')

      await customerDialog.getByRole('button', {
        name: 'Confirm booking',
      }).click()

      await expect(
        customerDialog.getByRole('heading', {
          name: 'Booking confirmed',
        }),
      ).toBeVisible()
    } finally {
      await context.close()
    }

    await page.getByRole('button', {
      name: 'Refresh events',
    }).click()

    const row = eventRow(page, 'E2E Protected Event')

    await expect(
      row.getByRole('cell', {
        name: '19',
        exact: true,
      }),
    ).toBeVisible()

    await row.getByRole('button', {
      name: 'Delete E2E Protected Event',
    }).click()

    const responsePromise = page.waitForResponse(
      (response) =>
        /\/api\/events\/\d+$/.test(response.url()) &&
        response.request().method() === 'DELETE',
    )

    await dialog(page).getByRole('button', {
      name: 'Confirm deletion',
    }).click()

    expect((await responsePromise).status()).toBe(409)

    await expect(
      dialog(page).getByRole('alert').first(),
    ).toBeVisible()

    await dialog(page).getByRole('button', {
      name: 'Cancel',
      exact: true,
    }).click()

    await expect(row).toBeVisible()
  })
})
