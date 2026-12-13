import { useRef, useState } from 'react'
import type { FormEvent } from 'react'

import { Dialog } from '../../components/ui/Dialog'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'

import { normalizeApiError } from '../../lib/api/errors'
import type { Event } from '../../types/api'

import { useAdminEvents } from './useAdminEvents'

import {
  categories,
  getInitialValues,
  validateEventForm,
  buildCreatePayload,
  buildUpdatePayload,
  MAX_SEATS,
} from './adminEventUtils'

import type {
  EventFormValues,
  EventFormErrors,
} from './adminEventUtils'

interface EventFormDialogProps {
  event?: Event
  onClose: () => void
  onSuccess: (message: string) => void
}

export function EventFormDialog({
  event,
  onClose,
  onSuccess,
}: EventFormDialogProps) {
  const isEditing = Boolean(event)

  const {
    createEvent,
    updateEvent,
  } = useAdminEvents()

  const [values, setValues] =
    useState(() => getInitialValues(event))

  const [errors, setErrors] =
    useState<EventFormErrors>({})

  const [generalError, setGeneralError] = useState('')
  const [uncertain, setUncertain] = useState(false)

  const submitting = useRef(false)

  const isPending =
    createEvent.isPending ||
    updateEvent.isPending

  function updateField<K extends keyof EventFormValues>(
    field: K,
    value: EventFormValues[K],
  ) {
    setValues((previous) => ({
      ...previous,
      [field]: value,
    }))

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }))

    setGeneralError('')
  }

  async function handleSubmit(
    submitEvent: FormEvent<HTMLFormElement>,
  ) {
    submitEvent.preventDefault()

    if (submitting.current || uncertain) {
      return
    }

    const validation = validateEventForm(
      values,
      isEditing,
      Date.now(),
    )

    setErrors(validation)
    setGeneralError('')

    if (Object.keys(validation).length > 0) {
      return
    }

    submitting.current = true

    try {
      if (event) {
        await updateEvent.mutateAsync({
          id: event.id,
          payload: buildUpdatePayload(values, event),
        })

        onSuccess('Event updated successfully.')
      } else {
        await createEvent.mutateAsync(
          buildCreatePayload(values),
        )

        onSuccess('Event created successfully.')
      }
    } catch (error) {
      const normalized = normalizeApiError(error)

      const fieldErrors: EventFormErrors = {}

      for (const field of Object.keys(values) as (
        keyof EventFormValues
      )[]) {
        const messages = normalized.fieldErrors[field]

        if (messages?.length) {
          fieldErrors[field] = messages.join(' ')
        }
      }

      setErrors(fieldErrors)

      const ambiguous = [
        'network',
        'timeout',
        'server',
        'unknown',
        'cancelled',
      ].includes(normalized.kind)

      setUncertain(ambiguous)

      setGeneralError(
        ambiguous
          ? 'The operation outcome could not be confirmed. Close this dialog and refresh events before trying again.'
          : normalized.message,
      )
    } finally {
      submitting.current = false
    }
  }

  const disabled = isPending || uncertain

  return (
    <Dialog
      title={isEditing ? 'Edit event' : 'Create event'}
      description={
        isEditing
          ? 'Update the event details. Seat inventory is managed separately.'
          : 'Enter the details for a new upcoming event.'
      }
      onClose={onClose}
      isBusy={isPending}
    >
      <form
        noValidate
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
      >
        {generalError && (
          <p
            role="alert"
            className="rounded-lg bg-danger-soft p-3 text-sm text-danger"
          >
            {generalError}
          </p>
        )}

        <Input
          label="Event code"
          required
          value={values.event_code}
          error={errors.event_code}
          disabled={disabled}
          placeholder="EVT-001"
          onChange={(e) =>
            updateField('event_code', e.target.value)
          }
        />

        <Input
          label="Event name"
          required
          value={values.name}
          error={errors.name}
          disabled={disabled}
          onChange={(e) =>
            updateField('name', e.target.value)
          }
        />

        <Input
          label="Venue"
          required
          value={values.venue}
          error={errors.venue}
          disabled={disabled}
          onChange={(e) =>
            updateField('venue', e.target.value)
          }
        />

        <Select
          label="Category"
          required
          placeholder="Select category"
          options={categories}
          value={values.category}
          error={errors.category}
          disabled={disabled}
          onChange={(e) =>
            updateField(
              'category',
              e.target.value as EventFormValues['category'],
            )
          }
        />

        <Input
          label="Event date and time"
          type="datetime-local"
          step="0.001"
          required
          helperText="Uses your browser's local timezone."
          value={values.starts_at}
          error={errors.starts_at}
          disabled={disabled}
          onChange={(e) =>
            updateField('starts_at', e.target.value)
          }
        />

        <Input
          label="Ticket price (INR)"
          type="number"
          min="0"
          step="0.01"
          required
          value={values.ticket_price}
          error={errors.ticket_price}
          disabled={disabled}
          onChange={(e) =>
            updateField('ticket_price', e.target.value)
          }
        />

        {!isEditing && (
          <Input
            label="Initial seats"
            type="number"
            min={0}
            max={MAX_SEATS}
            step={1}
            required
            value={values.seats_available}
            error={errors.seats_available}
            disabled={disabled}
            onChange={(e) =>
              updateField('seats_available', e.target.value)
            }
          />
        )}

        <div className="grid grid-cols-2 gap-3 border-t border-line pt-4">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={isPending}
          >
            Cancel
          </Button>

          <Button
            type="submit"
            isLoading={isPending}
            disabled={uncertain}
          >
            {isPending
              ? 'Saving...'
              : isEditing
                ? 'Save changes'
                : 'Create event'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
