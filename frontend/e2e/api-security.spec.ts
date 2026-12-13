import { expect, test } from '@playwright/test'

import {
  accounts,
  login,
  futureDate,
} from './helpers'

test.describe('Backend authorization through browser session', () => {
  test('rejects unauthenticated event requests', async ({
    request,
  }) => {
    const response = await request.get('/api/events')

    expect(response.status()).toBe(401)
  })

  test('rejects event creation by an ordinary customer', async ({
    page,
  }) => {
    await login(page, accounts.customer)

    const status = await page.evaluate(
      async (startsAt) => {
        const raw = sessionStorage.getItem(
          'evently.auth.tokens',
        )

        if (!raw) {
          throw new Error('Missing authenticated session.')
        }

        const tokens = JSON.parse(raw)

        const response = await fetch('/api/events', {
          method: 'POST',

          headers: {
            Authorization: `Bearer ${tokens.access}`,
            'Content-Type': 'application/json',
          },

          body: JSON.stringify({
            event_code: 'E2E-FORBIDDEN',
            name: 'Unauthorized event',
            venue: 'Test venue',
            category: 'conference',
            starts_at: startsAt,
            ticket_price: '100.00',
            seats_available: 10,
          }),
        })

        return response.status
      },
      new Date(futureDate()).toISOString(),
    )

    expect(status).toBe(403)
  })
})
