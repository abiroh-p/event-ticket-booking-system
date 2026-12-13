import type { BookingHistory } from '../../types/api'
import { eventFixture } from './events'

export const bookingFixture: BookingHistory = {
  id: 42,
  user: 1,
  event: eventFixture.id,
  tickets: 2,
  unit_price: '499.99',
  total_price: '999.98',
  status: 'confirmed',
  booked_at: '2026-12-13T00:00:00Z',
  cancelled_at: null,

  event_details: {
    id: eventFixture.id,
    event_code: eventFixture.event_code,
    name: eventFixture.name,
    venue: eventFixture.venue,
    category: eventFixture.category,
    starts_at: eventFixture.starts_at,
  },
}

export function makeBooking(
  overrides: Partial<BookingHistory> = {},
): BookingHistory {
  return {
    ...bookingFixture,
    ...overrides,
  }
}
