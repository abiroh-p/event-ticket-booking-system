import { useState } from 'react'
import {
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  CalendarDays,
} from 'lucide-react'

import { Button } from '../../components/ui/Button'
import { LoadingState } from '../../components/ui/LoadingState'
import { ErrorState } from '../../components/ui/ErrorState'
import { EmptyState } from '../../components/ui/EmptyState'

import { normalizeApiError } from '../../lib/api/errors'
import type { Event } from '../../types/api'

import { useEvents } from '../events/useEvents'

import {
  formatCategory,
  formatPrice,
  formatEventDate,
  formatEventTime,
} from '../events/eventUtils'

import { EventFormDialog } from './EventFormDialog'
import { EventActionDialog } from './EventActionDialog'

type ActiveDialog =
  | { type: 'create' }
  | { type: 'edit'; event: Event }
  | { type: 'delete'; event: Event }
  | { type: 'add-seats'; event: Event }

export function AdminEventsPage() {
  const query = useEvents()

  const [dialog, setDialog] =
    useState<ActiveDialog | null>(null)

  const [message, setMessage] = useState('')

  function openDialog(value: ActiveDialog) {
    setMessage('')
    setDialog(value)
  }

  function handleSuccess(value: string) {
    setDialog(null)
    setMessage(value)
  }

  const events = query.data ?? []

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Manage events
          </h1>

          <p className="mt-2 text-muted">
            Create, update and manage upcoming events.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            isLoading={query.isFetching}
            onClick={() => {
              setMessage('')
              void query.refetch()
            }}
          >
            <RefreshCw
              className="size-4"
              aria-hidden="true"
            />
            Refresh events
          </Button>

          <Button
            onClick={() =>
              openDialog({ type: 'create' })
            }
          >
            <Plus className="size-4" aria-hidden="true" />
            Create event
          </Button>
        </div>
      </div>

      {message && (
        <p
          role="status"
          className="rounded-xl bg-success-soft p-4 text-sm text-success"
        >
          {message}
        </p>
      )}

      {query.isPending ? (
        <LoadingState message="Loading events..." />
      ) : query.isError && !query.data ? (
        <ErrorState
          title="Unable to load events"
          description={normalizeApiError(query.error).message}
          onRetry={() => {
            void query.refetch()
          }}
          isRetrying={query.isFetching}
        />
      ) : (
        <>
          {query.isError && (
            <p
              role="alert"
              className="rounded-lg bg-warning-soft p-3 text-sm text-warning"
            >
              Unable to refresh events. Displayed inventory
              may be outdated.
            </p>
          )}

          {events.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No upcoming events"
              description="Create an event to make tickets available to customers."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-line bg-surface shadow-card">
              <table className="w-full min-w-[850px] text-left text-sm">
                <caption className="sr-only">
                  Upcoming event management
                </caption>

                <thead className="border-b border-line bg-canvas text-muted">
                  <tr>
                    {[
                      'Event',
                      'Category',
                      'Date and time',
                      'Price',
                      'Seats',
                      'Actions',
                    ].map((heading) => (
                      <th
                        key={heading}
                        scope="col"
                        className="px-4 py-4 font-medium"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-line">
                  {events.map((event) => (
                    <tr
                      key={event.id}
                      className="hover:bg-canvas"
                    >
                      <td className="px-4 py-4">
                        <p className="font-semibold">
                          {event.name}
                        </p>

                        <p className="mt-1 text-xs text-muted">
                          {event.event_code}
                          {' · '}
                          {event.venue}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        {formatCategory(event.category)}
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <p>
                          {formatEventDate(event.starts_at)}
                        </p>

                        <p className="mt-1 text-xs text-muted">
                          {formatEventTime(event.starts_at)}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        {formatPrice(event.ticket_price)}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={
                            event.seats_available === 0
                              ? 'font-semibold text-danger'
                              : 'font-semibold text-success'
                          }
                        >
                          {event.seats_available}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label={`Edit ${event.name}`}
                            onClick={() =>
                              openDialog({
                                type: 'edit',
                                event,
                              })
                            }
                          >
                            <Pencil
                              className="size-4"
                              aria-hidden="true"
                            />
                            Edit
                          </Button>

                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label={`Add seats to ${event.name}`}
                            onClick={() =>
                              openDialog({
                                type: 'add-seats',
                                event,
                              })
                            }
                          >
                            <Plus
                              className="size-4"
                              aria-hidden="true"
                            />
                            Seats
                          </Button>

                          <Button
                            size="sm"
                            variant="danger"
                            aria-label={`Delete ${event.name}`}
                            onClick={() =>
                              openDialog({
                                type: 'delete',
                                event,
                              })
                            }
                          >
                            <Trash2
                              className="size-4"
                              aria-hidden="true"
                            />
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {dialog?.type === 'create' && (
        <EventFormDialog
          onClose={() => setDialog(null)}
          onSuccess={handleSuccess}
        />
      )}

      {dialog?.type === 'edit' && (
        <EventFormDialog
          key={dialog.event.id}
          event={dialog.event}
          onClose={() => setDialog(null)}
          onSuccess={handleSuccess}
        />
      )}

      {dialog &&
        (dialog.type === 'delete' ||
          dialog.type === 'add-seats') && (
          <EventActionDialog
            key={`${dialog.type}-${dialog.event.id}`}
            action={dialog.type}
            event={dialog.event}
            onClose={() => setDialog(null)}
            onSuccess={handleSuccess}
          />
        )}
    </section>
  )
}
