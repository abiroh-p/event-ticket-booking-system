import {
  CalendarDays,
  Clock,
  MapPin,
  Ticket,
  Users,
} from 'lucide-react'

import { Button } from '../../components/ui/Button'
import type { Event } from '../../types/api'

import {
  formatCategory,
  formatPrice,
  formatEventDate,
  formatEventTime,
  getEventAvailability,
  getAvailabilityLabel,
  canBookEvent,
} from './eventUtils'

import type { EventAvailability } from './eventUtils'

interface EventCardProps {
  event: Event
  onBook: (event: Event) => void
  now: number
}

const categoryStyles = {
  concert: 'bg-purple-100 text-purple-700',
  conference: 'bg-blue-100 text-blue-700',
  sports: 'bg-emerald-100 text-emerald-700',
  theatre: 'bg-pink-100 text-pink-700',
  other: 'bg-zinc-100 text-zinc-700',
}

const availabilityStyles: Record<EventAvailability, string> = {
  available: 'bg-success-soft text-success',
  limited: 'bg-warning-soft text-warning',
  sold_out: 'bg-danger-soft text-danger',
  past: 'bg-zinc-100 text-zinc-600',
}

export function EventCard({
  event,
  onBook,
  now,
}: EventCardProps) {
  const availability = getEventAvailability(event, now)
  const bookable = canBookEvent(event, now)

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card transition-shadow hover:shadow-md">
      <div className="flex h-28 items-center justify-center bg-gradient-to-br from-brand-50 to-brand-200">
        <Ticket
          className="size-12 text-brand-500"
          aria-hidden="true"
        />
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${categoryStyles[event.category]}`}
          >
            {formatCategory(event.category)}
          </span>

          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${availabilityStyles[availability]}`}
          >
            {getAvailabilityLabel(availability)}
          </span>
        </div>

        <h2 className="break-words text-xl font-semibold tracking-tight text-foreground">
          {event.name}
        </h2>

        <div className="flex flex-col gap-3 text-sm text-muted">
          <div className="flex items-start gap-2">
            <MapPin
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />

            <span className="break-words">
              {event.venue}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <CalendarDays
              className="size-4 shrink-0"
              aria-hidden="true"
            />

            <time dateTime={event.starts_at}>
              {formatEventDate(event.starts_at)}
            </time>
          </div>

          <div className="flex items-center gap-2">
            <Clock
              className="size-4 shrink-0"
              aria-hidden="true"
            />

            <span>
              {formatEventTime(event.starts_at)} (local time)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Users
              className="size-4 shrink-0"
              aria-hidden="true"
            />

            <span>
              {event.seats_available} {event.seats_available === 1 ? 'seat' : 'seats'} available
            </span>
          </div>
        </div>

        <div className="mt-auto border-t border-line pt-4">
          <p className="text-xs text-muted">
            Price per ticket
          </p>

          <p className="mt-1 text-2xl font-bold text-foreground">
            {formatPrice(event.ticket_price)}
          </p>

          <Button
            className="mt-4 w-full"
            disabled={!bookable}
            aria-label={`${availability === 'sold_out' ? 'Sold out' : availability === 'past' ? 'Event started' : 'Book tickets'} for ${event.name}`}
            onClick={() => {
              if (canBookEvent(event)) {
                onBook(event)
              }
            }}
          >
            {availability === 'sold_out'
              ? 'Sold out'
              : availability === 'past'
                ? 'Event started'
                : 'Book tickets'}
          </Button>
        </div>
      </div>
    </article>
  )
}
