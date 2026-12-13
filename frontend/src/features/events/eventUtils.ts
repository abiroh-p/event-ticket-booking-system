import type { Event, EventCategory } from '../../types/api'

const categoryLabels: Record<EventCategory, string> = {
  concert: 'Concert',
  conference: 'Conference',
  sports: 'Sports',
  theatre: 'Theatre',
  other: 'Other',
}

export type EventAvailability =
  | 'available'
  | 'limited'
  | 'sold_out'
  | 'past'

export function formatCategory(
  category: EventCategory,
): string {
  return categoryLabels[category]
}

export function formatPrice(
  price: string,
  currency = 'INR',
  locale = 'en-IN',
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(price))
}

export function formatEventDate(
  startsAt: string,
  timeZone?: string,
): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    weekday: 'short',
    timeZone,
  }).format(new Date(startsAt))
}

export function formatEventTime(
  startsAt: string,
  timeZone?: string,
): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone,
  }).format(new Date(startsAt))
}

export function hasEventStarted(
  startsAt: string,
  now = Date.now(),
): boolean {
  return new Date(startsAt).getTime() <= now
}

export function getEventAvailability(
  event: Pick<Event, 'starts_at' | 'seats_available'>,
  now = Date.now(),
): EventAvailability {
  if (hasEventStarted(event.starts_at, now)) {
    return 'past'
  }

  if (event.seats_available <= 0) {
    return 'sold_out'
  }

  if (event.seats_available <= 10) {
    return 'limited'
  }

  return 'available'
}

export function canBookEvent(
  event: Pick<Event, 'starts_at' | 'seats_available'>,
  now = Date.now(),
): boolean {
  const availability = getEventAvailability(event, now)

  return (
    availability === 'available' ||
    availability === 'limited'
  )
}

export function getAvailabilityLabel(
  availability: EventAvailability,
): string {
  switch (availability) {
    case 'available':
      return 'Available'

    case 'limited':
      return 'Limited seats'

    case 'sold_out':
      return 'Sold out'

    case 'past':
      return 'Event started'
  }
}
