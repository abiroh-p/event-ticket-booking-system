import { Link } from 'react-router-dom'

export function HomePage() {
  return (
    <section className="overflow-hidden rounded-2xl bg-brand-50 px-6 py-16 sm:px-12 sm:py-24">
      <div className="max-w-3xl">
        <p className="mb-4 text-xs font-semibold tracking-widest text-brand-700 uppercase">
          Experiences start here
        </p>

        <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
          Event Ticket Booking System
        </h1>

        <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
          Discover events, book tickets, and manage your bookings.
        </p>

        <Link
          to="/events"
          className="mt-8 inline-flex min-h-12 items-center justify-center rounded-lg bg-brand-600 px-6 py-3 font-medium text-white hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        >
          Explore events
        </Link>
      </div>
    </section>
  )
}

export function PlaceholderPage({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <section className="flex flex-col gap-3">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">
        {title}
      </h1>

      <p className="text-muted">
        {description}
      </p>
    </section>
  )
}

export function NotFoundPage() {
  return (
    <section className="flex min-h-96 flex-col items-center justify-center gap-4 text-center">
      <p className="text-6xl font-bold text-brand-600">
        404
      </p>

      <h1 className="text-3xl font-bold text-foreground">
        Page not found
      </h1>

      <p className="text-muted">
        The page you are looking for does not exist.
      </p>

      <Link
        to="/"
        className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
      >
        Return home
      </Link>
    </section>
  )
}

export function AccessDeniedPage() {
  return (
    <section className="flex min-h-96 flex-col items-center justify-center gap-4 text-center">
      <p className="text-6xl font-bold text-danger">
        403
      </p>

      <h1 className="text-3xl font-bold text-foreground">
        Access denied
      </h1>

      <p className="text-muted">
        You do not have permission to access this page.
      </p>

      <Link
        to="/events"
        className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
      >
        Return to events
      </Link>
    </section>
  )
}
