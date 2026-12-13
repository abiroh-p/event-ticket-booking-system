import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  CalendarDays,
  Ticket,
  CheckCircle,
  CircleAlert,
} from 'lucide-react'

import { LoadingState } from '../../components/ui/LoadingState'
import { ErrorState } from '../../components/ui/ErrorState'

import { normalizeApiError } from '../../lib/api/errors'
import { useEvents } from '../events/useEvents'
import { getEventStatistics } from './adminEventUtils'

export function AdminDashboardPage() {
  const query = useEvents()
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now())
    }, 1000)

    return () => window.clearInterval(timer)
  }, [])

  const stats = getEventStatistics(
    query.data ?? [],
    now,
  )

  const cards = [
    {
      label: 'Upcoming events',
      value: stats.total,
      icon: CalendarDays,
      color: 'text-brand-600',
    },
    {
      label: 'Available seats',
      value: stats.availableSeats,
      icon: Ticket,
      color: 'text-brand-600',
    },
    {
      label: 'Bookable events',
      value: stats.bookable,
      icon: CheckCircle,
      color: 'text-success',
    },
    {
      label: 'Sold-out events',
      value: stats.soldOut,
      icon: CircleAlert,
      color: 'text-danger',
    },
  ]

  return (
    <section className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Administration overview
        </h1>

        <p className="mt-2 text-muted">
          Monitor upcoming events and ticket availability.
        </p>
      </div>

      {query.isPending ? (
        <LoadingState message="Loading dashboard..." />
      ) : query.isError && !query.data ? (
        <ErrorState
          title="Unable to load dashboard"
          description={normalizeApiError(query.error).message}
          onRetry={() => {
            void query.refetch()
          }}
        />
      ) : (
        <>
          {query.isError && (
            <p
              role="alert"
              className="rounded-lg bg-warning-soft p-3 text-sm text-warning"
            >
              Dashboard information may be outdated.
            </p>
          )}

          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map(({ label, value, icon: Icon, color }) => (
              <div
                key={label}
                className="rounded-2xl border border-line bg-surface p-5 shadow-card"
              >
                <Icon
                  className={`mb-4 size-6 ${color}`}
                  aria-hidden="true"
                />

                <dt className="text-sm text-muted">
                  {label}
                </dt>

                <dd className="mt-2 text-3xl font-bold">
                  {value.toLocaleString('en-IN')}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}

      <div className="rounded-2xl border border-line bg-surface p-6 shadow-card">
        <h2 className="text-lg font-semibold">
          Event management
        </h2>

        <p className="mt-2 text-sm text-muted">
          Create events, update event details, manage
          available seats and remove eligible events.
        </p>

        <Link
          to="/admin/events"
          className="mt-5 inline-flex rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          Manage events
        </Link>
      </div>
    </section>
  )
}
