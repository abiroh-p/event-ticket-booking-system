import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { server } from '../../test/mocks/server'

import { apiClient } from './client'
import { authApi } from './auth'
import { eventsApi } from './events'
import { bookingsApi } from './bookings'
import { normalizeApiError } from './errors'

import type {
  Event,
  Booking,
  BookingHistory,
} from '../../types/api'

const token = 'test-access-token'

function endpoint(path: string) {
  const baseUrl = new URL(
    apiClient.defaults.baseURL || '/api',
    window.location.origin,
  )

  return `${baseUrl.href.replace(/\/+$/, '')}${path}`
}

const event: Event = {
  id: 10,
  event_code: 'EVT-001',
  name: 'Technology Conference',
  venue: 'Convention Centre',
  category: 'conference',
  starts_at: '2030-06-15T10:00:00Z',
  ticket_price: '499.99',
  seats_available: 100,
  created_at: '2026-12-13T00:00:00Z',
  updated_at: '2026-12-13T00:00:00Z',
}

const booking: Booking = {
  id: 1,
  user: 5,
  event: 10,
  tickets: 2,
  unit_price: '499.99',
  total_price: '999.98',
  status: 'confirmed',
  booked_at: '2026-12-13T00:00:00Z',
  cancelled_at: null,
}

describe('HTTP API integration', () => {
  it('serializes login credentials and receives JWT tokens', async () => {
    const credentials = {
      email: 'customer@example.com',
      password: 'ExamplePassword123!',
    }

    server.use(
      http.post(
        endpoint('/auth/login'),
        async ({ request }) => {
          expect(await request.json()).toEqual(credentials)

          expect(
            request.headers.get('content-type'),
          ).toContain('application/json')

          return HttpResponse.json({
            access: token,
            refresh: 'test-refresh-token',
          })
        },
      ),
    )

    expect(
      await authApi.login(credentials),
    ).toEqual({
      access: token,
      refresh: 'test-refresh-token',
    })
  })

  it('transmits the Bearer authorization header', async () => {
    server.use(
      http.get(
        endpoint('/events'),
        ({ request }) => {
          expect(
            request.headers.get('authorization'),
          ).toBe(`Bearer ${token}`)

          return HttpResponse.json([event])
        },
      ),
    )

    expect(
      await eventsApi.list(token),
    ).toEqual([event])
  })

  it('serializes event search parameters correctly', async () => {
    server.use(
      http.get(
        endpoint('/events/search'),
        ({ request }) => {
          const url = new URL(request.url)

          expect(url.searchParams.get('name')).toBe(
            'Technology Conference',
          )

          expect(url.searchParams.get('category')).toBe(
            'conference',
          )

          expect(url.searchParams.get('max_price')).toBe(
            '499.99',
          )

          return HttpResponse.json([event])
        },
      ),
    )

    expect(
      await eventsApi.search(
        {
          name: 'Technology Conference',
          category: 'conference',
          max_price: '499.99',
        },
        token,
      ),
    ).toEqual([event])
  })

  it('serializes numeric ticket quantities', async () => {
    server.use(
      http.post(
        endpoint('/events/10/book'),
        async ({ request }) => {
          expect(await request.json()).toEqual({
            tickets: 2,
          })

          return HttpResponse.json(booking, {
            status: 201,
          })
        },
      ),
    )

    expect(
      await bookingsApi.book(10, { tickets: 2 }, token),
    ).toEqual(booking)
  })

  it('retrieves booking history with embedded event details', async () => {
    const history: BookingHistory = {
      ...booking,
      event_details: {
        id: event.id,
        event_code: event.event_code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        starts_at: event.starts_at,
      },
    }

    server.use(
      http.get(endpoint('/bookings/me'), () => {
        return HttpResponse.json([history])
      }),
    )

    expect(
      await bookingsApi.listMine(token),
    ).toEqual([history])
  })

  it('sends cancellation without a request body', async () => {
    const cancelled: Booking = {
      ...booking,
      status: 'cancelled',
      cancelled_at: '2026-12-13T01:00:00Z',
    }

    server.use(
      http.post(
        endpoint('/bookings/1/cancel'),
        async ({ request }) => {
          expect(await request.text()).toBe('')

          return HttpResponse.json(cancelled)
        },
      ),
    )

    expect(
      await bookingsApi.cancel(1, token),
    ).toEqual(cancelled)
  })

  it('handles successful deletion without a response body', async () => {
    server.use(
      http.delete(endpoint('/events/10'), () => {
        return new HttpResponse(null, {
          status: 204,
        })
      }),
    )

    expect(
      await eventsApi.remove(10, token),
    ).toBeUndefined()
  })

  it('normalizes real HTTP validation errors', async () => {
    server.use(
      http.post(endpoint('/events/10/book'), () => {
        return HttpResponse.json(
          {
            tickets: ['Not enough tickets available.'],
          },
          { status: 400 },
        )
      }),
    )

    await expect(
      bookingsApi
        .book(10, { tickets: 500 }, token)
        .catch((error: unknown) => {
          throw normalizeApiError(error)
        }),
    ).rejects.toMatchObject({
      status: 400,
      kind: 'validation',
      fieldErrors: {
        tickets: ['Not enough tickets available.'],
      },
    })
  })

  it('normalizes real HTTP authentication failures', async () => {
    server.use(
      http.get(endpoint('/events'), () => {
        return HttpResponse.json(
          { detail: 'Invalid token.' },
          { status: 401 },
        )
      }),
    )

    await expect(
      eventsApi.list(token).catch((error: unknown) => {
        throw normalizeApiError(error)
      }),
    ).rejects.toMatchObject({
      status: 401,
      kind: 'authentication',
      message: 'Invalid token.',
    })
  })

  it('normalizes rate limits and retry-after headers', async () => {
    server.use(
      http.post(endpoint('/auth/login'), () => {
        return HttpResponse.json(
          { detail: 'Request was throttled.' },
          {
            status: 429,
            headers: {
              'Retry-After': '30',
            },
          },
        )
      }),
    )

    await expect(
      authApi
        .login({
          email: 'customer@example.com',
          password: 'ExamplePassword123!',
        })
        .catch((error: unknown) => {
          throw normalizeApiError(error)
        }),
    ).rejects.toMatchObject({
      status: 429,
      kind: 'rate_limit',
      retryAfter: 30,
    })
  })

  it('normalizes network connection failures', async () => {
    server.use(
      http.get(endpoint('/events'), () => {
        return HttpResponse.error()
      }),
    )

    await expect(
      eventsApi.list(token).catch((error: unknown) => {
        throw normalizeApiError(error)
      }),
    ).rejects.toMatchObject({
      status: null,
      kind: 'network',
    })
  })

  it('does not expose internal server error details', async () => {
    server.use(
      http.get(endpoint('/events'), () => {
        return HttpResponse.json(
          {
            detail: 'Sensitive internal database information',
          },
          { status: 500 },
        )
      }),
    )

    await expect(
      eventsApi.list(token).catch((error: unknown) => {
        throw normalizeApiError(error)
      }),
    ).rejects.toMatchObject({
      status: 500,
      kind: 'server',
      message:
        'Something went wrong on the server. Please try again.',
    })
  })
})
