import { useEffect, useState } from 'react'
import { CalendarDays, RefreshCw, Search } from 'lucide-react'

import { Button } from '../../components/ui/Button'
import { LoadingState } from '../../components/ui/LoadingState'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'

import { normalizeApiError } from '../../lib/api/errors'

import type {
  Event,
  EventSearchParams,
} from '../../types/api'

import { useEvents, useEventSearch } from './useEvents'
import { EventGrid } from './EventGrid'
import { EventFilters } from './EventFilters'
import { canBookEvent } from './eventUtils'
import { hasActiveFilters } from './eventFilters'

export function EventsPage() {
  const [filters, setFilters] =
    useState<EventSearchParams>({})

  const isSearching = hasActiveFilters(filters)

  const listQuery = useEvents(!isSearching)
  const searchQuery = useEventSearch(filters, isSearching)

  const query = isSearching ? searchQuery : listQuery

  const [selectedEvent, setSelectedEvent] =
    useState<Event | null>(null)

  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now())
    }, 1000)

    return () => window.clearInterval(timer)
  }, [])

  function handleBook(event: Event) {
    if (canBookEvent(event)) {
      setSelectedEvent(event)
    }
  }

  function refreshEvents() {
    setSelectedEvent(null)
    void query.refetch()
  }

  function applyFilters(params: EventSearchParams) {
    setSelectedEvent(null)
    setFilters(params)
  }

  function resetFilters() {
    setSelectedEvent(null)
    setFilters({})
  }

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Upcoming events
          </h1>

          <p className="mt-2 text-muted">
            Discover exciting experiences and book your next event.
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={refreshEvents}
          isLoading={query.isFetching}
        >
          {!query.isFetching && (
            <RefreshCw
              className="size-4"
              aria-hidden="true"
            />
          )}

          Refresh events
        </Button>
      </div>

      <EventFilters
        onApply={applyFilters}
        onReset={resetFilters}
      />

      {isSearching && (
        <p
          role="status"
          className="rounded-lg bg-brand-50 p-3 text-sm text-brand-700"
        >
          Showing filtered events
        </p>
      )}

      {selectedEvent && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4"
        >
          <div>
            <p className="font-semibold text-brand-800">
              Selected event: {selectedEvent.name}
            </p>

            <p className="mt-1 text-sm text-brand-700">
              Ticket checkout is not yet available.
            </p>
          </div>

          <Button
            variant="ghost"
            onClick={() => setSelectedEvent(null)}
          >
            Dismiss selection
          </Button>
        </div>
      )}

      {query.isPending ? (
        <LoadingState
          message={
            isSearching
              ? 'Searching events...'
              : 'Loading events...'
          }
          description="Finding upcoming experiences for you."
        />
      ) : query.isError && !query.data ? (
        <ErrorState
          title={
            isSearching
              ? 'Unable to search events'
              : 'Unable to load events'
          }
          description={normalizeApiError(query.error).message}
          onRetry={refreshEvents}
          isRetrying={query.isFetching}
        />
      ) : (
        <>
          {query.isError && (
            <div
              role="alert"
              className="rounded-lg bg-warning-soft p-3 text-sm text-warning"
            >
              Unable to refresh events. Displayed availability may be outdated.
            </div>
          )}

          {query.data?.length ? (
            <>
              <p
                aria-live="polite"
                className="text-sm text-muted"
              >
                {query.data.length}{' '}
                {query.data.length === 1 ? 'event' : 'events'} found
              </p>

              <EventGrid
                events={query.data}
                onBook={handleBook}
                now={now}
              />
            </>
          ) : isSearching ? (
            <EmptyState
              icon={Search}
              title="No matching events"
              description="Try different search terms or adjust your filters."
            />
          ) : (
            <EmptyState
              icon={CalendarDays}
              title="No upcoming events"
              description="There are no upcoming events available right now. Check back later."
              actionLabel="Refresh events"
              onAction={refreshEvents}
            />
          )}
        </>
      )}
    </section>
  )
}
