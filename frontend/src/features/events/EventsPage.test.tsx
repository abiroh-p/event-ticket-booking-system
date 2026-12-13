import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppProviders } from '../../app/AppProviders'
import { createQueryClient } from '../../app/queryClient'

import { AuthContext } from '../auth/AuthContext'
import type { AuthContextValue } from '../auth/AuthContext'

import { eventsApi } from '../../lib/api/events'
import { bookingsApi } from '../../lib/api/bookings'
import { tokenStorage } from '../../lib/auth/tokenStorage'

import { makeEvent } from '../../test/fixtures/events'
import type { Event } from '../../types/api'

import { EventsPage } from './EventsPage'

vi.mock('../../lib/api/events', () => ({
  eventsApi: {
    list: vi.fn(),
    search: vi.fn(),
  },
}))

vi.mock('../../lib/api/bookings', () => ({
  bookingsApi: {
    book: vi.fn(),
  },
}))

const auth: AuthContextValue = {
  user: {
    id: 1,
    email: 'customer@example.com',
    first_name: 'Test',
    last_name: 'Customer',
    is_staff: false,
  },
  isAuthenticated: true,
  isAdmin: false,
  isInitializing: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
}

function renderPage() {
  const client = createQueryClient()

  return render(
    <AppProviders client={client}>
      <AuthContext.Provider value={auth}>
        <EventsPage />
      </AuthContext.Provider>
    </AppProviders>,
  )
}

describe('EventsPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    sessionStorage.clear()

    tokenStorage.setTokens({
      access: 'access-token',
      refresh: 'refresh-token',
    })

    vi.mocked(eventsApi.list).mockResolvedValue([
      makeEvent(),
    ])

    vi.mocked(eventsApi.search).mockResolvedValue([
      makeEvent(),
    ])
  })

  it('renders the catalogue heading', () => {
    renderPage()

    expect(
      screen.getByRole('heading', {
        name: 'Upcoming events',
      }),
    ).toBeInTheDocument()
  })

  it('displays the initial loading state', async () => {
    let resolveEvents!: (events: Event[]) => void

    vi.mocked(eventsApi.list).mockImplementation(
      () => new Promise<Event[]>((resolve) => {
        resolveEvents = resolve
      }),
    )

    renderPage()

    expect(
      screen.getByText('Loading events...'),
    ).toBeInTheDocument()

    await act(async () => {
      resolveEvents([makeEvent()])
    })

    expect(
      await screen.findByRole('article'),
    ).toBeInTheDocument()
  })

  it('retrieves and displays backend events', async () => {
    renderPage()

    expect(
      await screen.findByRole('heading', {
        name: 'Technology Conference',
      }),
    ).toBeInTheDocument()

    expect(eventsApi.list).toHaveBeenCalledExactlyOnceWith(
      'access-token',
    )
  })

  it('displays a singular event count', async () => {
    renderPage()

    expect(
      await screen.findByText('1 event found'),
    ).toBeInTheDocument()
  })

  it('displays multiple events and their count', async () => {
    vi.mocked(eventsApi.list).mockResolvedValue([
      makeEvent({ id: 1, name: 'First event' }),
      makeEvent({ id: 2, name: 'Second event' }),
    ])

    renderPage()

    expect(
      await screen.findByText('2 events found'),
    ).toBeInTheDocument()

    expect(screen.getAllByRole('article')).toHaveLength(2)
  })

  it('displays an empty state when no events exist', async () => {
    vi.mocked(eventsApi.list).mockResolvedValue([])

    renderPage()

    expect(
      await screen.findByRole('heading', {
        name: 'No upcoming events',
      }),
    ).toBeInTheDocument()

    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })

  it('displays normalized API errors', async () => {
    vi.mocked(eventsApi.list).mockRejectedValue(
      new AxiosError('Network error', 'ERR_NETWORK'),
    )

    renderPage()

    expect(
      await screen.findByRole('heading', {
        name: 'Unable to load events',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Unable to connect. Please check your internet connection.',
      ),
    ).toBeInTheDocument()
  })

  it('allows retry after initial retrieval fails', async () => {
    const user = userEvent.setup()

    vi.mocked(eventsApi.list)
      .mockRejectedValueOnce(new Error('Request failed'))
      .mockResolvedValueOnce([makeEvent()])

    renderPage()

    await user.click(
      await screen.findByRole('button', {
        name: 'Try again',
      }),
    )

    expect(
      await screen.findByRole('article'),
    ).toBeInTheDocument()

    expect(eventsApi.list).toHaveBeenCalledTimes(2)
  })

  it('refreshes the displayed inventory', async () => {
    const user = userEvent.setup()
    renderPage()

    await screen.findByText('100 seats available')

    vi.mocked(eventsApi.list).mockResolvedValue([
      makeEvent({ seats_available: 90 }),
    ])

    await user.click(
      screen.getByRole('button', {
        name: 'Refresh events',
      }),
    )

    expect(
      await screen.findByText('90 seats available'),
    ).toBeInTheDocument()

    expect(eventsApi.list).toHaveBeenCalledTimes(2)
  })

  it('preserves existing data if refreshing fails', async () => {
    const user = userEvent.setup()
    renderPage()

    await screen.findByRole('article')

    vi.mocked(eventsApi.list).mockRejectedValue(
      new Error('Refresh failed'),
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Refresh events',
      }),
    )

    expect(
      await screen.findByText(
        'Unable to refresh events. Displayed availability may be outdated.',
      ),
    ).toBeInTheDocument()

    expect(screen.getByRole('article')).toBeInTheDocument()
  })

  it('selects an available event', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(
      await screen.findByRole('button', {
        name: 'Book tickets for Technology Conference',
      }),
    )

    expect(
      screen.getByRole('dialog', { name: 'Book tickets' }),
    ).toBeInTheDocument()
  })

  it('allows the event selection to be dismissed', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(
      await screen.findByRole('button', {
        name: 'Book tickets for Technology Conference',
      }),
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Close dialog',
      }),
    )

    expect(
      screen.queryByRole('dialog', { name: 'Book tickets' }),
    ).not.toBeInTheDocument()
  })

  it('prevents selecting sold-out events', async () => {
    const user = userEvent.setup()

    vi.mocked(eventsApi.list).mockResolvedValue([
      makeEvent({ seats_available: 0 }),
    ])

    renderPage()

    const button = await screen.findByRole('button', {
      name: 'Book tickets for Technology Conference',
    })

    expect(button).toBeDisabled()

    await user.click(button)

    expect(
      screen.queryByRole('dialog', { name: 'Book tickets' }),
    ).not.toBeInTheDocument()
  })

  it('prevents selecting past events', async () => {
    vi.mocked(eventsApi.list).mockResolvedValue([
      makeEvent({
        starts_at: '2000-01-01T10:00:00Z',
      }),
    ])

    renderPage()

    expect(
      await screen.findByRole('button', {
        name: 'Book tickets for Technology Conference',
      }),
    ).toBeDisabled()
  })
})

describe('EventsPage search integration', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    sessionStorage.clear()

    tokenStorage.setTokens({
      access: 'access-token',
      refresh: 'refresh-token',
    })

    vi.mocked(eventsApi.list).mockResolvedValue([
      makeEvent(),
    ])

    vi.mocked(eventsApi.search).mockResolvedValue([
      makeEvent({
        id: 20,
        name: 'Live Music Festival',
        category: 'concert',
      }),
    ])
  })

  async function searchFor(name: string) {
    const user = userEvent.setup()

    await screen.findByRole('article')

    await user.type(
      screen.getByLabelText('Event name'),
      name,
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Apply filters',
      }),
    )

    return user
  }

  it('does not execute searches on initial page load', async () => {
    renderPage()

    await screen.findByRole('article')

    expect(eventsApi.search).not.toHaveBeenCalled()
  })

  it('retrieves matching events after filters are applied', async () => {
    renderPage()

    await searchFor('Music')

    expect(
      await screen.findByRole('heading', {
        name: 'Live Music Festival',
      }),
    ).toBeInTheDocument()

    expect(eventsApi.search).toHaveBeenCalledExactlyOnceWith(
      { name: 'Music' },
      'access-token',
    )

    expect(
      screen.queryByRole('heading', {
        name: 'Technology Conference',
      }),
    ).not.toBeInTheDocument()
  })

  it('displays a filtered-results indicator', async () => {
    renderPage()

    await searchFor('Music')

    expect(
      screen.getByText('Showing filtered events'),
    ).toBeInTheDocument()
  })

  it('displays an empty search result state', async () => {
    vi.mocked(eventsApi.search).mockResolvedValue([])

    renderPage()

    await searchFor('Unknown event')

    expect(
      await screen.findByRole('heading', {
        name: 'No matching events',
      }),
    ).toBeInTheDocument()
  })

  it('displays search request failures', async () => {
    vi.mocked(eventsApi.search).mockRejectedValue(
      new Error('Search failed'),
    )

    renderPage()

    await searchFor('Music')

    expect(
      await screen.findByRole('heading', {
        name: 'Unable to search events',
      }),
    ).toBeInTheDocument()
  })

  it('allows failed searches to be retried', async () => {
    vi.mocked(eventsApi.search)
      .mockRejectedValueOnce(new Error('Search failed'))

    renderPage()

    const user = await searchFor('Music')

    await user.click(
      await screen.findByRole('button', {
        name: 'Try again',
      }),
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Live Music Festival',
      }),
    ).toBeInTheDocument()

    expect(eventsApi.search).toHaveBeenCalledTimes(2)
  })

  it('restores the unfiltered catalogue after reset', async () => {
    renderPage()

    const user = await searchFor('Music')

    await screen.findByRole('heading', {
      name: 'Live Music Festival',
    })

    await user.click(
      screen.getByRole('button', {
        name: 'Reset filters',
      }),
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Technology Conference',
      }),
    ).toBeInTheDocument()

    expect(
      screen.queryByText('Showing filtered events'),
    ).not.toBeInTheDocument()
  })

  it('refreshes active search results instead of the full catalogue', async () => {
    renderPage()

    const user = await searchFor('Music')

    await screen.findByRole('heading', {
      name: 'Live Music Festival',
    })

    vi.mocked(eventsApi.search).mockResolvedValue([
      makeEvent({
        id: 20,
        name: 'Live Music Festival',
        seats_available: 25,
      }),
    ])

    await user.click(
      screen.getByRole('button', {
        name: 'Refresh events',
      }),
    )

    expect(
      await screen.findByText('25 seats available'),
    ).toBeInTheDocument()

    expect(eventsApi.search).toHaveBeenCalledTimes(2)
    expect(eventsApi.list).toHaveBeenCalledTimes(1)
  })

  it('does not execute a new search until edited filters are applied', async () => {
    renderPage()

    const user = await searchFor('Music')

    await screen.findByRole('heading', {
      name: 'Live Music Festival',
    })

    const input = screen.getByLabelText('Event name')

    await user.clear(input)
    await user.type(input, 'Sports')

    expect(eventsApi.search).toHaveBeenCalledTimes(1)

    await user.click(
      screen.getByRole('button', {
        name: 'Apply filters',
      }),
    )

    expect(eventsApi.search).toHaveBeenLastCalledWith(
      { name: 'Sports' },
      'access-token',
    )
  })

  it('returns to the full catalogue when empty filters are applied', async () => {
    renderPage()

    const user = await searchFor('Music')

    await screen.findByRole('heading', {
      name: 'Live Music Festival',
    })

    await user.clear(
      screen.getByLabelText('Event name'),
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Apply filters',
      }),
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Technology Conference',
      }),
    ).toBeInTheDocument()

    expect(eventsApi.search).toHaveBeenCalledTimes(1)
  })
})

describe('EventsPage booking integration', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    sessionStorage.clear()

    tokenStorage.setTokens({
      access: 'access-token',
      refresh: 'refresh-token',
    })

    vi.mocked(eventsApi.list)
      .mockResolvedValueOnce([makeEvent()])
      .mockResolvedValue([
        makeEvent({ seats_available: 99 }),
      ])

    vi.mocked(bookingsApi.book).mockResolvedValue({
      id: 42,
      user: 1,
      event: 10,
      tickets: 1,
      unit_price: '499.99',
      total_price: '499.99',
      status: 'confirmed',
      booked_at: '2030-01-01T00:00:00Z',
      cancelled_at: null,
    })
  })

  it('books tickets and refreshes catalogue inventory', async () => {
    const user = userEvent.setup()

    renderPage()

    await user.click(
      await screen.findByRole('button', {
        name: 'Book tickets for Technology Conference',
      }),
    )

    expect(
      screen.getByRole('dialog', {
        name: 'Book tickets',
      }),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: 'Confirm booking',
      }),
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Booking confirmed',
      }),
    ).toBeInTheDocument()

    expect(bookingsApi.book).toHaveBeenCalledExactlyOnceWith(
      10,
      { tickets: 1 },
      'access-token',
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Done',
      }),
    )

    expect(
      await screen.findByText('99 seats available'),
    ).toBeInTheDocument()

    expect(eventsApi.list).toHaveBeenCalledTimes(2)
  })
})
