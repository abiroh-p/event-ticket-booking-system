import {
  CalendarDays,
  MapPin,
  Ticket,
} from 'lucide-react'

import { Button } from '../../components/ui/Button'
import type { BookingHistory } from '../../types/api'

import {
  formatCategory,
  formatEventDate,
  formatEventTime,
} from '../events/eventUtils'

import {
  canCancelBooking,
  formatBookingTotal,
} from './bookingUtils'

interface BookingCardProps {
  booking: BookingHistory
  now: number
  onCancel: (booking: BookingHistory) => void
}

export function BookingCard({
  booking,
  now,
  onCancel,
}: BookingCardProps) {
  const event = booking.event_details
  const cancelled = booking.status === 'cancelled'
  const cancellable = canCancelBooking(booking, now)

  return (
    <article className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-medium text-muted">
          Booking #{booking.id}
        </span>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            cancelled
              ? 'bg-zinc-100 text-zinc-600'
              : 'bg-success-soft text-success'
          }`}
        >
          {cancelled ? 'Cancelled' : 'Confirmed'}
        </span>
      </div>

      <div className="mt-5 flex items-start gap-4">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          <Ticket className="size-6" aria-hidden="true" />
        </div>

        <div className="min-w-0">
          <p className="text-xs font-medium text-brand-600">
            {formatCategory(event.category)}
          </p>

          <h2 className="mt-1 break-words text-xl font-semibold text-foreground">
            {event.name}
          </h2>

          <div className="mt-3 flex items-center gap-2 text-sm text-muted">
            <MapPin
              className="size-4 shrink-0"
              aria-hidden="true"
            />
            {event.venue}
          </div>

          <div className="mt-2 flex items-center gap-2 text-sm text-muted">
            <CalendarDays
              className="size-4 shrink-0"
              aria-hidden="true"
            />

            <time dateTime={event.starts_at}>
              {formatEventDate(event.starts_at)}
              {' · '}
              {formatEventTime(event.starts_at)}
              {' (local time)'}
            </time>
          </div>
        </div>
      </div>

      <dl className="my-5 grid grid-cols-2 gap-4 rounded-xl bg-canvas p-4 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted">Tickets</dt>
          <dd className="mt-1 font-semibold">
            {booking.tickets}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-muted">
            Price per ticket
          </dt>

          <dd className="mt-1 break-all font-semibold">
            {formatBookingTotal(booking.unit_price)}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-muted">
            Booking total
          </dt>

          <dd className="mt-1 break-all font-bold">
            {formatBookingTotal(booking.total_price)}
          </dd>
        </div>
      </dl>

      <div className="flex flex-col gap-2 text-xs text-muted">
        <p>
          Booked on{' '}
          <time dateTime={booking.booked_at}>
            {formatEventDate(booking.booked_at)}
          </time>
        </p>

        {booking.cancelled_at && (
          <p>
            Cancelled on{' '}
            <time dateTime={booking.cancelled_at}>
              {formatEventDate(booking.cancelled_at)}
            </time>
          </p>
        )}
      </div>

      <div className="mt-5 border-t border-line pt-4">
        {cancelled ? (
          <p className="text-sm text-muted">
            This booking has been cancelled.
          </p>
        ) : cancellable ? (
          <Button
            variant="danger"
            aria-label={`Cancel booking ${booking.id}`}
            onClick={() => onCancel(booking)}
          >
            Cancel booking
          </Button>
        ) : (
          <p className="text-sm text-muted">
            Cancellation is unavailable after the event starts.
          </p>
        )}
      </div>
    </article>
  )
}
