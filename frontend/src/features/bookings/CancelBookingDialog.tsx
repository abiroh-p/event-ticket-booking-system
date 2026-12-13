import { useRef, useState } from 'react'
import { CircleAlert } from 'lucide-react'

import { Dialog } from '../../components/ui/Dialog'
import { Button } from '../../components/ui/Button'

import { normalizeApiError } from '../../lib/api/errors'

import type { BookingHistory } from '../../types/api'

import { canCancelBooking } from './bookingUtils'
import { useCancelBooking } from './useBookings'

interface CancelBookingDialogProps {
  booking: BookingHistory
  now: number
  onClose: () => void
  onSuccess: () => void
}

export function CancelBookingDialog({
  booking,
  now,
  onClose,
  onSuccess,
}: CancelBookingDialogProps) {
  const mutation = useCancelBooking()

  const [error, setError] = useState('')
  const [uncertainOutcome, setUncertainOutcome] =
    useState(false)

  const submittingRef = useRef(false)

  const cancellable = canCancelBooking(booking, now)

  async function handleCancel() {
    if (
      submittingRef.current ||
      uncertainOutcome
    ) {
      return
    }

    if (!canCancelBooking(booking, Date.now())) {
      setError('This booking can no longer be cancelled.')
      return
    }

    submittingRef.current = true
    setError('')

    try {
      await mutation.mutateAsync(booking.id)
      onSuccess()
    } catch (error) {
      const normalized = normalizeApiError(error)

      const ambiguous = [
        'network',
        'timeout',
        'server',
        'unknown',
        'cancelled',
      ].includes(normalized.kind)

      setUncertainOutcome(ambiguous)

      setError(
        ambiguous
          ? 'The cancellation outcome could not be confirmed. Refresh My bookings before trying again.'
          : normalized.message,
      )
    } finally {
      submittingRef.current = false
    }
  }

  return (
    <Dialog
      title="Cancel booking?"
      description="Review the booking before confirming cancellation."
      onClose={onClose}
      isBusy={mutation.isPending}
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-start gap-3 rounded-xl bg-warning-soft p-4 text-warning">
          <CircleAlert
            className="size-6 shrink-0"
            aria-hidden="true"
          />

          <div className="text-sm">
            <p className="font-semibold">
              This action cannot be undone.
            </p>

            <p className="mt-1">
              Your tickets will be released back into
              the event's available inventory.
            </p>
          </div>
        </div>

        <dl className="flex flex-col gap-3 rounded-xl border border-line p-4 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Booking</dt>
            <dd className="font-medium">
              #{booking.id}
            </dd>
          </div>

          <div className="flex justify-between gap-3">
            <dt className="text-muted">Event</dt>

            <dd className="text-right font-medium">
              {booking.event_details.name}
            </dd>
          </div>

          <div className="flex justify-between gap-3">
            <dt className="text-muted">Tickets</dt>

            <dd className="font-medium">
              {booking.tickets}
            </dd>
          </div>
        </dl>

        {!cancellable && !mutation.isPending && (
          <p role="alert" className="text-sm text-danger">
            This booking can no longer be cancelled.
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-lg bg-danger-soft p-3 text-sm text-danger"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            disabled={mutation.isPending}
            onClick={onClose}
          >
            Keep booking
          </Button>

          <Button
            variant="danger"
            isLoading={mutation.isPending}
            disabled={!cancellable || uncertainOutcome}
            onClick={() => {
              void handleCancel()
            }}
          >
            {mutation.isPending
              ? 'Cancelling...'
              : 'Confirm cancellation'}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
