import type { Event } from '../../types/api'

export const eventFixture: Event = {
  id: 10,
  event_code: 'EVT-001',
  name: 'Technology Conference',
  venue: 'Convention Centre',
  category: 'conference',
  starts_at: '2099-06-15T10:00:00Z',
  ticket_price: '499.99',
  seats_available: 100,
  created_at: '2026-12-13T00:00:00Z',
  updated_at: '2026-12-13T00:00:00Z',
}

export function makeEvent(
  overrides: Partial<Event> = {},
): Event {
  return {
    ...eventFixture,
    ...overrides,
  }
}
