import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { CheckCircle, Ticket } from 'lucide-react'

import { Dialog } from '../../components/ui/Dialog'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'

import { normalizeApiError } from '../../lib/api/errors'

import type {
  Booking,
  Event,
} from '../../types/api'

import {
  formatEventDate,
  formatEventTime,
} from '../events/eventUtils'

import {
  calculateBookingTotal,
  formatBookingTotal,
  validateTicketQuantity,
} from './bookingUtils'

import { useBookEvent } from './useBookEvent'

interface BookingDialogProps {
  event: Event
  now: number
  onClose: () => void
}

export function BookingDialog({
  event,
  now,
  onClose,
}: BookingDialogProps) {
  const mutation = useBookEvent()

  const [quantity, setQuantity] = useState('1')
  const [fieldError, setFieldError] = useState('')
  const [generalError, setGeneralError] = useState('')
  const [uncertainOutcome, setUncertainOutcome] = useState(false)

  const [booking, setBooking] =
    useState<Booking | null>(null)

  const submittingRef = useRef(false)

  const availabilityError = validateTicketQuantity(
    quantity,
    event,
    now,
  )

  const total = availabilityError
    ? null
    : calculateBookingTotal(
        event.ticket_price,
        Number(quantity),
      )

  async function handleSubmit(
    submitEvent: FormEvent<HTMLFormElement>,
  ) {
    submitEvent.preventDefault()

    if (
      submittingRef.current ||
      uncertainOutcome ||
      booking
    ) {
      return
    }

    const validationError = validateTicketQuantity(
      quantity,
      event,
      Date.now(),
    )

    setFieldError(validationError ?? '')
    setGeneralError('')

    if (validationError) {
      return
    }

    submittingRef.current = true

    try {
      const result = await mutation.mutateAsync({
        eventId: event.id,
        tickets: Number(quantity),
      })

      setBooking(result)
    } catch (error) {
      const normalized = normalizeApiError(error)

      setFieldError(
        normalized.fieldErrors.tickets?.join(' ') ?? '',
      )

      const ambiguous =
        normalized.kind === 'network' ||
        normalized.kind === 'timeout' ||
        normalized.kind === 'server' ||
        normalized.kind === 'unknown' ||
        normalized.kind === 'cancelled'

      setUncertainOutcome(ambiguous)

      setGeneralError(
        ambiguous
          ? 'The booking outcome could not be confirmed. Check My bookings before attempting another booking.'
          : normalized.message,
      )
    } finally {
      submittingRef.current = false
    }
  }

  if (booking) {
    return (
      <Dialog
        title="Booking confirmed"
        onClose={onClose}
      >
        <div className="flex flex-col gap-5">
          <div
            role="status"
            className="flex items-center gap-3 rounded-xl bg-success-soft p-4 text-success"
          >
            <CheckCircle
              className="size-8 shrink-0"
              aria-hidden="true"
            />

            <p className="font-medium">
              Your tickets have been booked successfully.
            </p>
          </div>

          <dl className="flex flex-col gap-3 rounded-xl border border-line p-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Booking reference</dt>
              <dd className="font-medium">#{booking.id}</dd>
            </div>

            <div className="flex justify-between gap-3">
              <dt className="text-muted">Event</dt>
              <dd className="text-right font-medium">
                {event.name}
              </dd>
            </div>

            <div className="flex justify-between gap-3">
              <dt className="text-muted">Tickets</dt>
              <dd className="font-medium">
                {booking.tickets}
              </dd>
            </div>

            <div className="flex justify-between gap-3 border-t border-line pt-3">
              <dt className="font-semibold">Total</dt>
              <dd className="font-bold">
                {formatBookingTotal(booking.total_price)}
              </dd>
            </div>
          </dl>

          <Button onClick={onClose} className="w-full">
            Done
          </Button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog
      title="Book tickets"
      description="Review your event and select the number of tickets."
      onClose={onClose}
      isBusy={mutation.isPending}
    >
      <form
        noValidate
        onSubmit={handleSubmit}
        className="flex flex-col gap-5"
      >
        <div className="flex items-start gap-3 rounded-xl bg-brand-50 p-4">
          <Ticket
            className="size-6 shrink-0 text-brand-600"
            aria-hidden="true"
          />

          <div>
            <h3 className="font-semibold text-brand-900">
              {event.name}
            </h3>

            <p className="mt-1 text-sm text-brand-700">
              {event.venue}
            </p>

            <p className="mt-1 text-sm text-brand-700">
              {formatEventDate(event.starts_at)}
              {' · '}
              {formatEventTime(event.starts_at)}
              {' (local time)'}
            </p>
          </div>
        </div>

        {generalError && (
          <div
            role="alert"
            className="rounded-lg bg-danger-soft p-3 text-sm text-danger"
          >
            {generalError}
          </div>
        )}

        <Input
          label="Number of tickets"
          name="tickets"
          type="number"
          inputMode="numeric"
          min={1}
          max={event.seats_available}
          step={1}
          required
          value={quantity}
          helperText={`${event.seats_available} seats available`}
          error={fieldError || availabilityError}
          disabled={mutation.isPending || uncertainOutcome}
          onChange={(event) => {
            setQuantity(event.target.value)
            setFieldError('')
            setGeneralError('')
          }}
        />

        <dl className="flex flex-col gap-3 rounded-xl border border-line bg-canvas p-4">
          <div className="flex justify-between gap-3 text-sm">
            <dt className="text-muted">Price per ticket</dt>
            <dd className="font-medium">
              {formatBookingTotal(event.ticket_price)}
            </dd>
          </div>

          <div className="flex justify-between gap-3 border-t border-line pt-3">
            <dt className="font-semibold">Estimated total</dt>

            <dd
              aria-live="polite"
              className="text-xl font-bold text-foreground"
            >
              {total === null
                ? '—'
                : formatBookingTotal(total)}
            </dd>
          </div>
        </dl>

        <p className="text-xs text-muted">
          Final availability and price are confirmed by the server.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            disabled={mutation.isPending}
            onClick={onClose}
          >
            Cancel
          </Button>

          <Button
            type="submit"
            isLoading={mutation.isPending}
            disabled={
              Boolean(availabilityError) ||
              uncertainOutcome
            }
          >
            {mutation.isPending
              ? 'Booking...'
              : 'Confirm booking'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
