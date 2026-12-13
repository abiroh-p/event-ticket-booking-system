import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiClient } from './client'
import { eventsApi } from './events'

import type {
  Event,
  CreateEventRequest,
  UpdateEventRequest,
  EventSearchParams,
} from '../../types/api'

vi.mock('./client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

const accessToken = 'example-access-token'

const authConfig = {
  headers: {
    Authorization: `Bearer ${accessToken}`,
  },
}

const createPayload: CreateEventRequest = {
  event_code: 'EVT-001',
  name: 'Technology Conference',
  venue: 'Convention Centre',
  category: 'conference',
  starts_at: '2030-06-15T10:00:00Z',
  ticket_price: '499.99',
  seats_available: 100,
}

const event: Event = {
  id: 1,
  ...createPayload,
  created_at: '2026-12-13T00:00:00Z',
  updated_at: '2026-12-13T00:00:00Z',
}

const updatePayload: UpdateEventRequest = {
  event_code: 'EVT-001',
  name: 'Updated Technology Conference',
  venue: 'Convention Centre',
  category: 'conference',
  starts_at: '2030-06-15T10:00:00Z',
  ticket_price: '599.99',
}

describe('eventsApi', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  describe('list', () => {
    it('requests events with an authorization header', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [event],
      })

      await eventsApi.list(accessToken)

      expect(apiClient.get).toHaveBeenCalledExactlyOnceWith(
        '/events',
        authConfig,
      )
    })

    it('returns the event collection', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [event],
      })

      expect(
        await eventsApi.list(accessToken),
      ).toEqual([event])
    })

    it('supports an empty event collection', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [],
      })

      expect(
        await eventsApi.list(accessToken),
      ).toEqual([])
    })

    it('propagates event listing failures', async () => {
      const error = new Error('Unauthorized')
      vi.mocked(apiClient.get).mockRejectedValue(error)

      await expect(
        eventsApi.list(accessToken),
      ).rejects.toBe(error)
    })
  })

  describe('search', () => {
    it('sends all supported search parameters', async () => {
      const params: EventSearchParams = {
        name: 'Technology',
        venue: 'Convention',
        category: 'conference',
        date_from: '2030-06-01T00:00:00Z',
        date_to: '2030-06-30T23:59:59Z',
        min_price: '100.00',
        max_price: '1000.00',
      }

      vi.mocked(apiClient.get).mockResolvedValue({
        data: [event],
      })

      await eventsApi.search(params, accessToken)

      expect(apiClient.get).toHaveBeenCalledExactlyOnceWith(
        '/events/search',
        {
          ...authConfig,
          params,
        },
      )
    })

    it('supports empty search parameters', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [event],
      })

      await eventsApi.search({}, accessToken)

      expect(apiClient.get).toHaveBeenCalledExactlyOnceWith(
        '/events/search',
        {
          ...authConfig,
          params: {},
        },
      )
    })

    it('preserves decimal price filter values', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [],
      })

      const params = {
        min_price: '0.00',
        max_price: '499.99',
      }

      await eventsApi.search(params, accessToken)

      expect(apiClient.get).toHaveBeenCalledWith(
        '/events/search',
        {
          ...authConfig,
          params,
        },
      )
    })

    it('returns matching events', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [event],
      })

      expect(
        await eventsApi.search(
          { name: 'Technology' },
          accessToken,
        ),
      ).toEqual([event])
    })

    it('returns an empty array when no events match', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [],
      })

      expect(
        await eventsApi.search(
          { name: 'Unknown event' },
          accessToken,
        ),
      ).toEqual([])
    })

    it('propagates invalid search failures', async () => {
      const error = new Error('Invalid date range')
      vi.mocked(apiClient.get).mockRejectedValue(error)

      await expect(
        eventsApi.search({}, accessToken),
      ).rejects.toBe(error)
    })
  })

  describe('create', () => {
    it('posts event data with administrator credentials', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: event,
      })

      await eventsApi.create(createPayload, accessToken)

      expect(apiClient.post).toHaveBeenCalledExactlyOnceWith(
        '/events',
        createPayload,
        authConfig,
      )
    })

    it('returns the created event', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: event,
      })

      expect(
        await eventsApi.create(createPayload, accessToken),
      ).toEqual(event)
    })

    it('propagates event creation failures', async () => {
      const error = new Error('Duplicate event code')
      vi.mocked(apiClient.post).mockRejectedValue(error)

      await expect(
        eventsApi.create(createPayload, accessToken),
      ).rejects.toBe(error)
    })
  })

  describe('update', () => {
    it('sends a PUT request to the selected event', async () => {
      vi.mocked(apiClient.put).mockResolvedValue({
        data: { ...event, ...updatePayload },
      })

      await eventsApi.update(1, updatePayload, accessToken)

      expect(apiClient.put).toHaveBeenCalledExactlyOnceWith(
        '/events/1',
        updatePayload,
        authConfig,
      )
    })

    it('does not include seat inventory in the update payload', async () => {
      vi.mocked(apiClient.put).mockResolvedValue({
        data: event,
      })

      await eventsApi.update(1, updatePayload, accessToken)

      const payload =
        vi.mocked(apiClient.put).mock.calls[0][1]

      expect(payload).not.toHaveProperty('seats_available')
    })

    it('returns the updated event', async () => {
      const updatedEvent = {
        ...event,
        ...updatePayload,
      }

      vi.mocked(apiClient.put).mockResolvedValue({
        data: updatedEvent,
      })

      expect(
        await eventsApi.update(
          1,
          updatePayload,
          accessToken,
        ),
      ).toEqual(updatedEvent)
    })

    it('propagates event update failures', async () => {
      const error = new Error('Event not found')
      vi.mocked(apiClient.put).mockRejectedValue(error)

      await expect(
        eventsApi.update(1, updatePayload, accessToken),
      ).rejects.toBe(error)
    })
  })

  describe('remove', () => {
    it('sends a DELETE request to the selected event', async () => {
      vi.mocked(apiClient.delete).mockResolvedValue({
        status: 204,
        data: '',
      })

      await eventsApi.remove(42, accessToken)

      expect(apiClient.delete).toHaveBeenCalledExactlyOnceWith(
        '/events/42',
        authConfig,
      )
    })

    it('returns no value after successful deletion', async () => {
      vi.mocked(apiClient.delete).mockResolvedValue({
        status: 204,
        data: '',
      })

      expect(
        await eventsApi.remove(1, accessToken),
      ).toBeUndefined()
    })

    it('propagates event deletion conflicts', async () => {
      const error = new Error('Event has booking history')
      vi.mocked(apiClient.delete).mockRejectedValue(error)

      await expect(
        eventsApi.remove(1, accessToken),
      ).rejects.toBe(error)
    })
  })

  describe('addSeats', () => {
    it('posts seat quantity to the selected event', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: {
          ...event,
          seats_available: 125,
        },
      })

      await eventsApi.addSeats(
        1,
        { seats: 25 },
        accessToken,
      )

      expect(apiClient.post).toHaveBeenCalledExactlyOnceWith(
        '/events/1/add-seats',
        { seats: 25 },
        authConfig,
      )
    })

    it('returns the event with updated inventory', async () => {
      const updatedEvent = {
        ...event,
        seats_available: 125,
      }

      vi.mocked(apiClient.post).mockResolvedValue({
        data: updatedEvent,
      })

      expect(
        await eventsApi.addSeats(
          1,
          { seats: 25 },
          accessToken,
        ),
      ).toEqual(updatedEvent)
    })

    it('propagates seat inventory failures', async () => {
      const error = new Error('Invalid seat quantity')
      vi.mocked(apiClient.post).mockRejectedValue(error)

      await expect(
        eventsApi.addSeats(
          1,
          { seats: 0 },
          accessToken,
        ),
      ).rejects.toBe(error)
    })
  })
})
