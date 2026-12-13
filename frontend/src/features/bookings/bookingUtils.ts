import type { Event } from '../../types/api'

import {
  hasEventStarted,
} from '../events/eventUtils'

export function calculateBookingTotal(
  unitPrice: string,
  tickets: number,
): string {
  if (
    !Number.isSafeInteger(tickets) ||
    tickets < 0
  ) {
    throw new Error('Invalid ticket quantity.')
  }

  if (!/^\d+(\.\d{1,2})?$/.test(unitPrice)) {
    throw new Error('Invalid ticket price.')
  }

  const [whole, fraction = ''] = unitPrice.split('.')

  const unitMinor =
    BigInt(whole) * 100n +
    BigInt(fraction.padEnd(2, '0'))

  const totalMinor = unitMinor * BigInt(tickets)

  const major = totalMinor / 100n
  const minor = totalMinor % 100n

  return `${major}.${minor.toString().padStart(2, '0')}`
}

export function formatBookingTotal(
  total: string,
): string {
  const [whole, fraction = '00'] = total.split('.')

  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(BigInt(whole))

  return `₹${formatted}.${fraction.padEnd(2, '0')}`
}

export function validateTicketQuantity(
  quantity: string,
  event: Pick<Event, 'starts_at' | 'seats_available'>,
  now: number,
): string | undefined {
  if (hasEventStarted(event.starts_at, now)) {
    return 'This event has already started.'
  }

  if (event.seats_available <= 0) {
    return 'This event is sold out.'
  }

  if (
    !/^\d+$/.test(quantity) ||
    !Number.isSafeInteger(Number(quantity)) ||
    Number(quantity) < 1
  ) {
    return 'Enter a whole number of tickets, at least 1.'
  }

  if (Number(quantity) > event.seats_available) {
    return `Only ${event.seats_available} seats are available.`
  }

  return undefined
}

export function canCancelBooking(
  booking: {
    status: 'confirmed' | 'cancelled'
    event_details: {
      starts_at: string
    }
  },
  now: number,
): boolean {
  return (
    booking.status === 'confirmed' &&
    !hasEventStarted(
      booking.event_details.starts_at,
      now,
    )
  )
}
