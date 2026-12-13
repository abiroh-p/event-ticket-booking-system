import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  RefreshCw,
  Ticket,
} from 'lucide-react'

import { Button } from '../../components/ui/Button'
import { LoadingState } from '../../components/ui/LoadingState'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'

import { normalizeApiError } from '../../lib/api/errors'

import type { BookingHistory } from '../../types/api'

import { useMyBookings } from './useBookings'
import { BookingCard } from './BookingCard'
import { CancelBookingDialog } from './CancelBookingDialog'
import { canCancelBooking } from './bookingUtils'

export function MyBookingsPage() {
  const query = useMyBookings()
  const navigate = useNavigate()

  const [now, setNow] = useState(Date.now)

  const [selectedBooking, setSelectedBooking] =
    useState<BookingHistory | null>(null)

  const [successMessage, setSuccessMessage] =
    useState('')

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now())
    }, 1000)

    return () => window.clearInterval(timer)
  }, [])

  function refreshBookings() {
    setSuccessMessage('')
    void query.refetch()
  }

  function selectBooking(booking: BookingHistory) {
    if (canCancelBooking(booking, Date.now())) {
      setSuccessMessage('')
      setSelectedBooking(booking)
    }
  }

  const bookings = query.data ?? []

  const confirmedCount = bookings.filter(
    (booking) => booking.status === 'confirmed',
  ).length

  const cancelledCount = bookings.filter(
    (booking) => booking.status === 'cancelled',
  ).length

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            My bookings
          </h1>

          <p className="mt-2 text-muted">
            View and manage your event tickets.
          </p>
        </div>

        <Button
          variant="secondary"
          isLoading={query.isFetching}
          onClick={refreshBookings}
        >
          {!query.isFetching && (
            <RefreshCw
              className="size-4"
              aria-hidden="true"
            />
          )}

          Refresh bookings
        </Button>
      </div>

      {successMessage && (
        <div
          role="status"
          className="rounded-xl border border-green-200 bg-success-soft p-4 text-sm text-success"
        >
          {successMessage}
        </div>
      )}

      {query.isPending ? (
        <LoadingState
          message="Loading your bookings..."
        />
      ) : query.isError && !query.data ? (
        <ErrorState
          title="Unable to load bookings"
          description={normalizeApiError(query.error).message}
          onRetry={refreshBookings}
          isRetrying={query.isFetching}
        />
      ) : (
        <>
          {query.isError && (
            <div
              role="alert"
              className="rounded-lg bg-warning-soft p-3 text-sm text-warning"
            >
              Unable to refresh bookings. Displayed
              information may be outdated.
            </div>
          )}

          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              {
                label: 'Total bookings',
                value: bookings.length,
              },
              {
                label: 'Confirmed bookings',
                value: confirmedCount,
              },
              {
                label: 'Cancelled bookings',
                value: cancelledCount,
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-line bg-surface p-5 shadow-card"
              >
                <dt className="text-sm text-muted">
                  {stat.label}
                </dt>

                <dd className="mt-2 text-3xl font-bold">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>

          {bookings.length === 0 ? (
            <EmptyState
              icon={Ticket}
              title="No bookings yet"
              description="Your booked tickets will appear here."
              actionLabel="Explore events"
              onAction={() => navigate('/events')}
            />
          ) : (
            <ul
              aria-label="Booking history"
              className="grid grid-cols-1 gap-5 lg:grid-cols-2"
            >
              {bookings.map((booking) => (
                <li key={booking.id} className="min-w-0">
                  <BookingCard
                    booking={booking}
                    now={now}
                    onCancel={selectBooking}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {selectedBooking && (
        <CancelBookingDialog
          key={selectedBooking.id}
          booking={
            bookings.find(
              (booking) => booking.id === selectedBooking.id,
            ) ?? selectedBooking
          }
          now={now}
          onClose={() => setSelectedBooking(null)}
          onSuccess={() => {
            setSelectedBooking(null)
            setSuccessMessage(
              'Booking cancelled successfully. Your tickets have been released.',
            )
          }}
        />
      )}
    </section>
  )
}
