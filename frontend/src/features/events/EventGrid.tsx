import type { Event } from '../../types/api'
import { EventCard } from './EventCard'

interface EventGridProps {
  events: Event[]
  onBook: (event: Event) => void
  now: number
}

export function EventGrid({
  events,
  onBook,
  now,
}: EventGridProps) {
  return (
    <ul
      aria-label="Upcoming events"
      className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
    >
      {events.map((event) => (
        <li key={event.id} className="min-w-0">
          <EventCard
            event={event}
            onBook={onBook}
            now={now}
          />
        </li>
      ))}
    </ul>
  )
}
