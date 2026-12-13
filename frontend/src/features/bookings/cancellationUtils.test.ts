import { describe, expect, it } from 'vitest'
import { makeBooking } from '../../test/fixtures/bookings'
import { canCancelBooking } from './bookingUtils'

const now = Date.parse('2030-01-01T00:00:00Z')

describe('canCancelBooking', () => {
  it('allows confirmed upcoming bookings', () => {
    expect(
      canCancelBooking(makeBooking(), now),
    ).toBe(true)
  })

  it('rejects already cancelled bookings', () => {
    expect(
      canCancelBooking(
        makeBooking({ status: 'cancelled' }),
        now,
      ),
    ).toBe(false)
  })

  it.each([
    '2000-01-01T00:00:00Z',
    '2030-01-01T00:00:00Z',
  ])('rejects events starting at %s', (starts_at) => {
    const booking = makeBooking()

    expect(
      canCancelBooking({
        ...booking,
        event_details: {
          ...booking.event_details,
          starts_at,
        },
      }, now),
    ).toBe(false)
  })
})
