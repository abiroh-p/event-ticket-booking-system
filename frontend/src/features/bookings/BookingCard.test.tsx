import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { makeBooking } from '../../test/fixtures/bookings'
import { BookingCard } from './BookingCard'

const now = Date.parse('2030-01-01T00:00:00Z')

describe('BookingCard', () => {
  it('renders booking reference and event information', () => {
    render(
      <BookingCard
        booking={makeBooking()}
        now={now}
        onCancel={vi.fn()}
      />,
    )

    expect(screen.getByText('Booking #42')).toBeInTheDocument()

    expect(
      screen.getByRole('heading', {
        name: 'Technology Conference',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByText('Convention Centre'),
    ).toBeInTheDocument()
  })

  it('displays historical prices and booking status', () => {
    render(
      <BookingCard
        booking={makeBooking()}
        now={now}
        onCancel={vi.fn()}
      />,
    )

    expect(screen.getByText('₹499.99')).toBeInTheDocument()
    expect(screen.getByText('₹999.98')).toBeInTheDocument()
    expect(screen.getByText('Confirmed')).toBeInTheDocument()
  })

  it('passes the selected booking to the cancellation handler', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()
    const booking = makeBooking()

    render(
      <BookingCard
        booking={booking}
        now={now}
        onCancel={onCancel}
      />,
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Cancel booking 42',
      }),
    )

    expect(onCancel).toHaveBeenCalledExactlyOnceWith(
      booking,
    )
  })

  it('prevents repeated cancellation', () => {
    render(
      <BookingCard
        booking={makeBooking({
          status: 'cancelled',
          cancelled_at: '2026-12-13T01:00:00Z',
        })}
        now={now}
        onCancel={vi.fn()}
      />,
    )

    expect(screen.getByText('Cancelled')).toBeInTheDocument()

    expect(
      screen.queryByRole('button', {
        name: /cancel booking/i,
      }),
    ).not.toBeInTheDocument()

    expect(
      screen.getByText(/Cancelled on/),
    ).toBeInTheDocument()
  })

  it('prevents cancellation after the event starts', () => {
    const booking = makeBooking()

    render(
      <BookingCard
        booking={{
          ...booking,
          event_details: {
            ...booking.event_details,
            starts_at: '2000-01-01T00:00:00Z',
          },
        }}
        now={now}
        onCancel={vi.fn()}
      />,
    )

    expect(
      screen.getByText(
        'Cancellation is unavailable after the event starts.',
      ),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('button'),
    ).not.toBeInTheDocument()
  })
})
