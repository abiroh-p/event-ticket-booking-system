import type {
  Event,
  EventCategory,
  CreateEventRequest,
  UpdateEventRequest,
} from '../../types/api'

export const MAX_SEATS = 2147483647

export const categories: {
  value: EventCategory
  label: string
}[] = [
  { value: 'concert', label: 'Concert' },
  { value: 'conference', label: 'Conference' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Theatre' },
  { value: 'other', label: 'Other' },
]

export interface EventFormValues {
  event_code: string
  name: string
  venue: string
  category: EventCategory | ''
  starts_at: string
  ticket_price: string
  seats_available: string
}

export type EventFormErrors = Partial<
  Record<keyof EventFormValues, string>
>

export function toLocalDateTime(value: string): string {
  const date = new Date(value)

  const pad = (number: number) =>
    String(number).padStart(2, '0')

  return (
    `${date.getFullYear()}-` +
    `${pad(date.getMonth() + 1)}-` +
    `${pad(date.getDate())}T` +
    `${pad(date.getHours())}:` +
    `${pad(date.getMinutes())}:` +
    `${pad(date.getSeconds())}.` +
    String(date.getMilliseconds()).padStart(3, '0')
  )
}

export function getInitialValues(
  event?: Event,
): EventFormValues {
  return {
    event_code: event?.event_code ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? '',
    starts_at: event
      ? toLocalDateTime(event.starts_at)
      : '',
    ticket_price: event?.ticket_price ?? '',
    seats_available: event
      ? String(event.seats_available)
      : '0',
  }
}

export function isValidSeatCount(
  value: string,
  minimum = 0,
): boolean {
  return (
    /^\d+$/.test(value) &&
    Number.isSafeInteger(Number(value)) &&
    Number(value) >= minimum &&
    Number(value) <= MAX_SEATS
  )
}

export function validateEventForm(
  values: EventFormValues,
  isEditing: boolean,
  now: number,
): EventFormErrors {
  const errors: EventFormErrors = {}

  if (!values.event_code.trim()) {
    errors.event_code = 'Event code is required.'
  }

  if (!values.name.trim()) {
    errors.name = 'Event name is required.'
  }

  if (!values.venue.trim()) {
    errors.venue = 'Venue is required.'
  }

  if (!categories.some(
    (category) => category.value === values.category,
  )) {
    errors.category = 'Select an event category.'
  }

  const start = new Date(values.starts_at).getTime()

  if (!values.starts_at || !Number.isFinite(start)) {
    errors.starts_at = 'Enter a valid event date and time.'
  } else if (start <= now) {
    errors.starts_at = 'The event must start in the future.'
  }

  if (
    !/^\d+(\.\d{1,2})?$/.test(values.ticket_price) ||
    Number(values.ticket_price) > 99999999.99
  ) {
    errors.ticket_price =
      'Enter a valid non-negative ticket price.'
  }

  if (
    !isEditing &&
    !isValidSeatCount(values.seats_available)
  ) {
    errors.seats_available =
      `Enter a whole number between 0 and ${MAX_SEATS}.`
  }

  return errors
}

export function buildUpdatePayload(
  values: EventFormValues,
  original?: Event,
): UpdateEventRequest {
  return {
    event_code: values.event_code.trim(),
    name: values.name.trim(),
    venue: values.venue.trim(),
    category: values.category as EventCategory,
    starts_at:
      original &&
      values.starts_at === toLocalDateTime(original.starts_at)
        ? original.starts_at
        : new Date(values.starts_at).toISOString(),
    ticket_price: values.ticket_price,
  }
}

export function buildCreatePayload(
  values: EventFormValues,
): CreateEventRequest {
  return {
    ...buildUpdatePayload(values),
    seats_available: Number(values.seats_available),
  }
}

export function getEventStatistics(
  events: Event[],
  now: number,
) {
  const upcoming = events.filter(
    (event) =>
      new Date(event.starts_at).getTime() > now,
  )

  return {
    total: upcoming.length,

    availableSeats: upcoming.reduce(
      (total, event) =>
        total + event.seats_available,
      0,
    ),

    bookable: upcoming.filter(
      (event) => event.seats_available > 0,
    ).length,

    soldOut: upcoming.filter(
      (event) => event.seats_available === 0,
    ).length,
  }
}
