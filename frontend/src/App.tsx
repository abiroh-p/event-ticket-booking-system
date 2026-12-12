import { Ticket } from 'lucide-react'

function App() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-6">
      <div className="max-w-2xl text-center">
        <div className="mb-8 inline-flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-xl bg-brand-600 text-white">
            <Ticket className="size-7" aria-hidden="true" />
          </span>

          <span className="text-3xl font-bold tracking-tight text-foreground">
            Evently
          </span>
        </div>

        <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
          Event Ticket Booking System
        </h1>

        <p className="mt-4 text-lg text-muted">
          Discover events, book tickets, and manage your bookings.
        </p>
      </div>
    </main>
  )
}

export default App
