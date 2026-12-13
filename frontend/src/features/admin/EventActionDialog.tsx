import { useRef, useState } from 'react'
import type { FormEvent } from 'react'

import { Dialog } from '../../components/ui/Dialog'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'

import { normalizeApiError } from '../../lib/api/errors'
import type { Event } from '../../types/api'

import { useAdminEvents } from './useAdminEvents'
import {
  isValidSeatCount,
  MAX_SEATS,
} from './adminEventUtils'

interface EventActionDialogProps {
  action: 'delete' | 'add-seats'
  event: Event
  onClose: () => void
  onSuccess: (message: string) => void
}

export function EventActionDialog({
  action,
  event,
  onClose,
  onSuccess,
}: EventActionDialogProps) {
  const deleting = action === 'delete'

  const {
    deleteEvent,
    addSeats,
  } = useAdminEvents()

  const [seats, setSeats] = useState('1')
  const [error, setError] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [uncertain, setUncertain] = useState(false)

  const submitting = useRef(false)

  const pending =
    deleteEvent.isPending ||
    addSeats.isPending

  function validateSeats(): string {
    if (!isValidSeatCount(seats, 1)) {
      return 'Enter a positive whole number of seats.'
    }

    if (
      event.seats_available + Number(seats) > MAX_SEATS
    ) {
      return 'Seat inventory exceeds the supported limit.'
    }

    return ''
  }

  const seatValidation = deleting
    ? ''
    : validateSeats()

  async function handleSubmit(
    submitEvent: FormEvent<HTMLFormElement>,
  ) {
    submitEvent.preventDefault()

    if (submitting.current || uncertain) {
      return
    }

    setError('')
    setFieldError(seatValidation)

    if (seatValidation) {
      return
    }

    submitting.current = true

    try {
      if (deleting) {
        await deleteEvent.mutateAsync(event.id)

        onSuccess('Event deleted successfully.')
      } else {
        await addSeats.mutateAsync({
          id: event.id,
          seats: Number(seats),
        })

        onSuccess('Seats added successfully.')
      }
    } catch (error) {
      const normalized = normalizeApiError(error)

      setFieldError(
        normalized.fieldErrors.seats?.join(' ') ?? '',
      )

      const ambiguous = [
        'network',
        'timeout',
        'server',
        'unknown',
        'cancelled',
      ].includes(normalized.kind)

      setUncertain(ambiguous)

      setError(
        ambiguous
          ? 'The operation outcome could not be confirmed. Refresh events before attempting it again.'
          : normalized.message,
      )
    } finally {
      submitting.current = false
    }
  }

  return (
    <Dialog
      title={deleting ? 'Delete event?' : 'Add seats'}
      onClose={onClose}
      isBusy={pending}
    >
      <form
        noValidate
        onSubmit={handleSubmit}
        className="flex flex-col gap-5"
      >
        <div className="rounded-xl border border-line p-4">
          <p className="text-xs text-muted">
            {event.event_code}
          </p>

          <p className="mt-1 font-semibold">
            {event.name}
          </p>

          <p className="mt-2 text-sm text-muted">
            Current available seats: {event.seats_available}
          </p>
        </div>

        {deleting ? (
          <p className="rounded-lg bg-danger-soft p-4 text-sm text-danger">
            This action cannot be undone. Events with
            existing booking history cannot be deleted.
          </p>
        ) : (
          <>
            <Input
              label="Additional seats"
              type="number"
              min={1}
              max={MAX_SEATS}
              step={1}
              required
              value={seats}
              disabled={pending || uncertain}
              error={fieldError || seatValidation}
              onChange={(e) => {
                setSeats(e.target.value)
                setFieldError('')
                setError('')
              }}
            />

            {!seatValidation && (
              <p
                aria-live="polite"
                className="rounded-lg bg-brand-50 p-3 text-sm text-brand-700"
              >
                Estimated new availability:{' '}
                {event.seats_available + Number(seats)}
              </p>
            )}
          </>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-danger-soft p-3 text-sm text-danger"
          >
            {error}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={pending}
          >
            Cancel
          </Button>

          <Button
            type="submit"
            variant={deleting ? 'danger' : 'primary'}
            isLoading={pending}
            disabled={uncertain || Boolean(seatValidation)}
          >
            {pending
              ? 'Processing...'
              : deleting
                ? 'Confirm deletion'
                : 'Confirm add seats'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
