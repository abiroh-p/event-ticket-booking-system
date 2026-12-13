import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiClient } from './client'
import { bookingsApi } from './bookings'

import type {
  Booking,
  BookingHistory,
} from '../../types/api'

vi.mock('./client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}))

const accessToken = 'example-access-token'

const authConfig = {
  headers: {
    Authorization: `Bearer ${accessToken}`,
  },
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

const bookingHistory: BookingHistory = {
  ...booking,
  event_details: {
    id: 10,
    event_code: 'EVT-001',
    name: 'Technology Conference',
    venue: 'Convention Centre',
    category: 'conference',
    starts_at: '2030-06-15T10:00:00Z',
  },
}

const cancelledBooking: Booking = {
  ...booking,
  status: 'cancelled',
  cancelled_at: '2026-12-13T01:00:00Z',
}

describe('bookingsApi', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  describe('book', () => {
    it('posts ticket quantity to the selected event', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: booking,
      })

      await bookingsApi.book(
        10,
        { tickets: 2 },
        accessToken,
      )

      expect(apiClient.post).toHaveBeenCalledExactlyOnceWith(
        '/events/10/book',
        { tickets: 2 },
        authConfig,
      )
    })

    it('returns the confirmed booking', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: booking,
      })

      expect(
        await bookingsApi.book(
          10,
          { tickets: 2 },
          accessToken,
        ),
      ).toEqual(booking)
    })

    it('preserves decimal monetary values', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: booking,
      })

      const result = await bookingsApi.book(
        10,
        { tickets: 2 },
        accessToken,
      )

      expect(result.unit_price).toBe('499.99')
      expect(result.total_price).toBe('999.98')
    })

    it('propagates insufficient inventory errors', async () => {
      const error = new Error('Not enough tickets available')

      vi.mocked(apiClient.post).mockRejectedValue(error)

      await expect(
        bookingsApi.book(
          10,
          { tickets: 500 },
          accessToken,
        ),
      ).rejects.toBe(error)
    })

    it('propagates past event booking errors', async () => {
      const error = new Error('Event has already started')

      vi.mocked(apiClient.post).mockRejectedValue(error)

      await expect(
        bookingsApi.book(
          10,
          { tickets: 1 },
          accessToken,
        ),
      ).rejects.toBe(error)
    })
  })

  describe('listMine', () => {
    it('requests personal booking history', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [bookingHistory],
      })

      await bookingsApi.listMine(accessToken)

      expect(apiClient.get).toHaveBeenCalledExactlyOnceWith(
        '/bookings/me',
        authConfig,
      )
    })

    it('returns personal booking history', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [bookingHistory],
      })

      expect(
        await bookingsApi.listMine(accessToken),
      ).toEqual([bookingHistory])
    })

    it('preserves embedded event details', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [bookingHistory],
      })

      const result = await bookingsApi.listMine(accessToken)

      expect(result[0].event_details).toEqual(
        bookingHistory.event_details,
      )
    })

    it('supports an empty booking history', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: [],
      })

      expect(
        await bookingsApi.listMine(accessToken),
      ).toEqual([])
    })

    it('preserves confirmed and cancelled bookings', async () => {
      const history: BookingHistory[] = [
        bookingHistory,
        {
          ...bookingHistory,
          id: 2,
          status: 'cancelled',
          cancelled_at: '2026-12-13T01:00:00Z',
        },
      ]

      vi.mocked(apiClient.get).mockResolvedValue({
        data: history,
      })

      const result = await bookingsApi.listMine(accessToken)

      expect(result.map((item) => item.status)).toEqual([
        'confirmed',
        'cancelled',
      ])
    })

    it('propagates booking history failures', async () => {
      const error = new Error('Unauthorized')

      vi.mocked(apiClient.get).mockRejectedValue(error)

      await expect(
        bookingsApi.listMine(accessToken),
      ).rejects.toBe(error)
    })
  })

  describe('cancel', () => {
    it('posts cancellation to the selected booking', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: cancelledBooking,
      })

      await bookingsApi.cancel(1, accessToken)

      expect(apiClient.post).toHaveBeenCalledExactlyOnceWith(
        '/bookings/1/cancel',
        undefined,
        authConfig,
      )
    })

    it('returns the cancelled booking', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: cancelledBooking,
      })

      expect(
        await bookingsApi.cancel(1, accessToken),
      ).toEqual(cancelledBooking)
    })

    it('preserves the cancellation timestamp', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: cancelledBooking,
      })

      const result = await bookingsApi.cancel(1, accessToken)

      expect(result.status).toBe('cancelled')
      expect(result.cancelled_at).toBe(
        cancelledBooking.cancelled_at,
      )
    })

    it('preserves original booking prices after cancellation', async () => {
      vi.mocked(apiClient.post).mockResolvedValue({
        data: cancelledBooking,
      })

      const result = await bookingsApi.cancel(1, accessToken)

      expect(result.unit_price).toBe(booking.unit_price)
      expect(result.total_price).toBe(booking.total_price)
    })

    it('propagates repeated cancellation failures', async () => {
      const error = new Error('Booking already cancelled')

      vi.mocked(apiClient.post).mockRejectedValue(error)

      await expect(
        bookingsApi.cancel(1, accessToken),
      ).rejects.toBe(error)
    })

    it('propagates booking ownership errors', async () => {
      const error = new Error('Booking not found')

      vi.mocked(apiClient.post).mockRejectedValue(error)

      await expect(
        bookingsApi.cancel(42, accessToken),
      ).rejects.toBe(error)
    })

    it('propagates cancellation after event start failures', async () => {
      const error = new Error('Event has already started')

      vi.mocked(apiClient.post).mockRejectedValue(error)

      await expect(
        bookingsApi.cancel(1, accessToken),
      ).rejects.toBe(error)
    })
  })
})
