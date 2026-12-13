import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppProviders } from '../../app/AppProviders'
import { createQueryClient } from '../../app/queryClient'

import { AuthContext } from '../auth/AuthContext'
import type { AuthContextValue } from '../auth/AuthContext'

import { eventsApi } from '../../lib/api/events'
import { tokenStorage } from '../../lib/auth/tokenStorage'
import { makeEvent } from '../../test/fixtures/events'
import type { Event } from '../../types/api'

import { eventKeys } from '../events/eventKeys'
import { bookingKeys } from '../bookings/bookingKeys'

import { AdminEventsPage } from './AdminEventsPage'
import { AdminDashboardPage } from './AdminDashboardPage'

vi.mock('../../lib/api/events', () => ({
  eventsApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    addSeats: vi.fn(),
  },
}))

const auth: AuthContextValue = {
  user: {
    id: 1,
    email: 'admin@example.com',
    first_name: 'Test',
    last_name: 'Admin',
    is_staff: true,
  },
  isAuthenticated: true,
  isAdmin: true,
  isInitializing: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
}

const event = makeEvent()

function setup(dashboard = false) {
  const client = createQueryClient()

  render(
    <AppProviders client={client}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter>
          {dashboard
            ? <AdminDashboardPage />
            : <AdminEventsPage />}
        </MemoryRouter>
      </AuthContext.Provider>
    </AppProviders>,
  )

  return {
    client,
    user: userEvent.setup(),
  }
}

function field(label: string) {
  return screen.getByLabelText(
    new RegExp(`^${label}\\s*\\*?$`, 'i'),
  )
}

function httpError(status: number, data: unknown) {
  return new AxiosError(
    `HTTP ${status}`,
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      status,
      data,
      statusText: '',
      headers: new AxiosHeaders(),
      config: {
        headers: new AxiosHeaders(),
      },
    },
  )
}

async function openCreate(
  user: ReturnType<typeof userEvent.setup>,
) {
  await user.click(
    screen.getByRole('button', {
      name: 'Create event',
    }),
  )
}

async function completeCreateForm(
  user: ReturnType<typeof userEvent.setup>,
) {
  await user.type(field('Event code'), 'TEST-002')
  await user.type(field('Event name'), 'New conference')
  await user.type(field('Venue'), 'New venue')

  await user.selectOptions(
    field('Category'),
    'conference',
  )

  fireEvent.change(field('Event date and time'), {
    target: { value: '2099-07-01T10:00' },
  })

  fireEvent.change(
    screen.getByLabelText(/^Ticket price/i),
    { target: { value: '250.00' } },
  )

  fireEvent.change(field('Initial seats'), {
    target: { value: '50' },
  })
}

function dialogButton(name: string) {
  return within(
    screen.getByRole('dialog'),
  ).getByRole('button', { name })
}

describe('administrator portal', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    sessionStorage.clear()

    tokenStorage.setTokens({
      access: 'access-token',
      refresh: 'refresh-token',
    })

    vi.mocked(eventsApi.list).mockResolvedValue([event])
    vi.mocked(eventsApi.create).mockResolvedValue(event)
    vi.mocked(eventsApi.update).mockResolvedValue(event)
    vi.mocked(eventsApi.remove).mockResolvedValue(undefined)
    vi.mocked(eventsApi.addSeats).mockResolvedValue(event)
  })

  it('loads events using the authenticated API', async () => {
    setup()

    expect(
      await screen.findByText(event.name),
    ).toBeInTheDocument()

    expect(eventsApi.list).toHaveBeenCalledExactlyOnceWith(
      'access-token',
    )
  })

  it('renders the empty event management state', async () => {
    vi.mocked(eventsApi.list).mockResolvedValue([])

    setup()

    expect(
      await screen.findByRole('heading', {
        name: 'No upcoming events',
      }),
    ).toBeInTheDocument()
  })

  it('handles event retrieval failure', async () => {
    vi.mocked(eventsApi.list).mockRejectedValue(
      new Error('Request failed'),
    )

    setup()

    expect(
      await screen.findByRole('heading', {
        name: 'Unable to load events',
      }),
    ).toBeInTheDocument()
  })

  it('opens the create event dialog', async () => {
    const { user } = setup()

    await openCreate(user)

    expect(
      screen.getByRole('dialog', {
        name: 'Create event',
      }),
    ).toBeInTheDocument()
  })

  it('validates required creation fields', async () => {
    const { user } = setup()

    await openCreate(user)
    await user.click(dialogButton('Create event'))

    expect(
      screen.getByText('Event code is required.'),
    ).toBeInTheDocument()

    expect(eventsApi.create).not.toHaveBeenCalled()
  })

  it('creates an event and refreshes the catalogue', async () => {
    const { user } = setup()

    await screen.findByText(event.name)
    await openCreate(user)
    await completeCreateForm(user)

    const created = makeEvent({
      id: 20,
      name: 'New conference',
      event_code: 'TEST-002',
      seats_available: 50,
    })

    vi.mocked(eventsApi.create).mockResolvedValue(created)
    vi.mocked(eventsApi.list).mockResolvedValue([
      event,
      created,
    ])

    await user.click(dialogButton('Create event'))

    expect(
      await screen.findByText('Event created successfully.'),
    ).toBeInTheDocument()

    expect(eventsApi.create).toHaveBeenCalledExactlyOnceWith(
      {
        event_code: 'TEST-002',
        name: 'New conference',
        venue: 'New venue',
        category: 'conference',
        starts_at: new Date(
          '2099-07-01T10:00',
        ).toISOString(),
        ticket_price: '250.00',
        seats_available: 50,
      },
      'access-token',
    )

    expect(
      screen.getByText('New conference'),
    ).toBeInTheDocument()
  })

  it('displays duplicate event code validation errors', async () => {
    vi.mocked(eventsApi.create).mockRejectedValue(
      httpError(400, {
        event_code: ['Event code already exists.'],
      }),
    )

    const { user } = setup()

    await openCreate(user)
    await completeCreateForm(user)
    await user.click(dialogButton('Create event'))

    expect(
      await screen.findByText('Event code already exists.'),
    ).toBeInTheDocument()
  })

  it('populates edit fields and excludes inventory editing', async () => {
    const { user } = setup()

    await user.click(
      await screen.findByRole('button', {
        name: `Edit ${event.name}`,
      }),
    )

    expect(field('Event name')).toHaveValue(event.name)

    expect(
      screen.queryByLabelText(/^Initial seats/i),
    ).not.toBeInTheDocument()
  })

  it('updates event details without changing inventory', async () => {
    const { user } = setup()

    await user.click(
      await screen.findByRole('button', {
        name: `Edit ${event.name}`,
      }),
    )

    await user.clear(field('Event name'))

    await user.type(
      field('Event name'),
      'Updated conference',
    )

    vi.mocked(eventsApi.list).mockResolvedValue([
      { ...event, name: 'Updated conference' },
    ])

    await user.click(dialogButton('Save changes'))

    expect(
      await screen.findByText('Event updated successfully.'),
    ).toBeInTheDocument()

    expect(eventsApi.update).toHaveBeenCalledExactlyOnceWith(
      event.id,
      {
        event_code: event.event_code,
        name: 'Updated conference',
        venue: event.venue,
        category: event.category,
        starts_at: event.starts_at,
        ticket_price: event.ticket_price,
      },
      'access-token',
    )
  })

  it('opens the delete confirmation dialog', async () => {
    const { user } = setup()

    await user.click(
      await screen.findByRole('button', {
        name: `Delete ${event.name}`,
      }),
    )

    expect(
      screen.getByRole('dialog', {
        name: 'Delete event?',
      }),
    ).toBeInTheDocument()

    expect(eventsApi.remove).not.toHaveBeenCalled()
  })

  it('dismisses deletion without modifying the event', async () => {
    const { user } = setup()

    await user.click(
      await screen.findByRole('button', {
        name: `Delete ${event.name}`,
      }),
    )

    await user.click(dialogButton('Cancel'))

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument()

    expect(eventsApi.remove).not.toHaveBeenCalled()
  })

  it('deletes an eligible event', async () => {
    const { user } = setup()

    await user.click(
      await screen.findByRole('button', {
        name: `Delete ${event.name}`,
      }),
    )

    vi.mocked(eventsApi.list).mockResolvedValue([])

    await user.click(dialogButton('Confirm deletion'))

    expect(
      await screen.findByText('Event deleted successfully.'),
    ).toBeInTheDocument()

    expect(eventsApi.remove).toHaveBeenCalledExactlyOnceWith(
      event.id,
      'access-token',
    )
  })

  it('displays deletion conflicts for booked events', async () => {
    vi.mocked(eventsApi.remove).mockRejectedValue(
      httpError(409, {
        detail: 'Events with booking history cannot be deleted.',
      }),
    )

    const { user } = setup()

    await user.click(
      await screen.findByRole('button', {
        name: `Delete ${event.name}`,
      }),
    )

    await user.click(dialogButton('Confirm deletion'))

    expect(
      await screen.findByText(
        'Events with booking history cannot be deleted.',
      ),
    ).toBeInTheDocument()
  })

  it('rejects invalid additional seat quantities', async () => {
    const { user } = setup()

    await user.click(
      await screen.findByRole('button', {
        name: `Add seats to ${event.name}`,
      }),
    )

    fireEvent.change(field('Additional seats'), {
      target: { value: '0' },
    })

    expect(
      dialogButton('Confirm add seats'),
    ).toBeDisabled()

    expect(eventsApi.addSeats).not.toHaveBeenCalled()
  })

  it('adds seats and refreshes available inventory', async () => {
    const { user } = setup()

    await user.click(
      await screen.findByRole('button', {
        name: `Add seats to ${event.name}`,
      }),
    )

    fireEvent.change(field('Additional seats'), {
      target: { value: '25' },
    })

    expect(
      screen.getByText('Estimated new availability: 125'),
    ).toBeInTheDocument()

    vi.mocked(eventsApi.list).mockResolvedValue([
      { ...event, seats_available: 125 },
    ])

    await user.click(dialogButton('Confirm add seats'))

    expect(
      await screen.findByText('Seats added successfully.'),
    ).toBeInTheDocument()

    expect(eventsApi.addSeats).toHaveBeenCalledExactlyOnceWith(
      event.id,
      { seats: 25 },
      'access-token',
    )

    expect(
      screen.getByText('125'),
    ).toBeInTheDocument()
  })

  it('invalidates search and booking caches after an update', async () => {
    const { user, client } = setup()

    const searchKey = eventKeys.search(1, {
      name: 'Conference',
    })

    const historyKey = bookingKeys.mine(1)

    client.setQueryData(searchKey, [])
    client.setQueryData(historyKey, [])

    await user.click(
      await screen.findByRole('button', {
        name: `Edit ${event.name}`,
      }),
    )

    await user.click(dialogButton('Save changes'))

    await screen.findByText('Event updated successfully.')

    expect(
      client.getQueryState(searchKey)?.isInvalidated,
    ).toBe(true)

    expect(
      client.getQueryState(historyKey)?.isInvalidated,
    ).toBe(true)
  })

  it('prevents duplicate seat additions during submission', async () => {
    let resolve!: (event: Event) => void

    vi.mocked(eventsApi.addSeats).mockImplementation(
      () => new Promise((callback) => {
        resolve = callback
      }),
    )

    const { user } = setup()

    await user.click(
      await screen.findByRole('button', {
        name: `Add seats to ${event.name}`,
      }),
    )

    await user.click(dialogButton('Confirm add seats'))

    const pending = await screen.findByRole('button', {
      name: 'Processing...',
    })

    expect(pending).toBeDisabled()

    await user.click(pending)

    expect(eventsApi.addSeats).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolve(event)
    })

    expect(
      await screen.findByText('Seats added successfully.'),
    ).toBeInTheDocument()
  })

  it('blocks repeated submission after an ambiguous failure', async () => {
    vi.mocked(eventsApi.addSeats).mockRejectedValue(
      new AxiosError('Network error', 'ERR_NETWORK'),
    )

    const { user } = setup()

    await user.click(
      await screen.findByRole('button', {
        name: `Add seats to ${event.name}`,
      }),
    )

    await user.click(dialogButton('Confirm add seats'))

    expect(
      await screen.findByText(
        /The operation outcome could not be confirmed/,
      ),
    ).toBeInTheDocument()

    expect(
      dialogButton('Confirm add seats'),
    ).toBeDisabled()
  })

  it('displays server-side permission denial', async () => {
    vi.mocked(eventsApi.remove).mockRejectedValue(
      httpError(403, {
        detail: 'Permission denied.',
      }),
    )

    const { user } = setup()

    await user.click(
      await screen.findByRole('button', {
        name: `Delete ${event.name}`,
      }),
    )

    await user.click(dialogButton('Confirm deletion'))

    expect(
      await screen.findByRole('alert'),
    ).toBeInTheDocument()
  })

  it('renders the administrator overview', async () => {
    setup(true)

    expect(
      screen.getByRole('heading', {
        name: 'Administration overview',
      }),
    ).toBeInTheDocument()

    expect(
      await screen.findByText('Available seats'),
    ).toBeInTheDocument()

    expect(screen.getByText('100')).toBeInTheDocument()
  })

  it('links the dashboard to event management', () => {
    setup(true)

    expect(
      screen.getByRole('link', {
        name: 'Manage events',
      }),
    ).toHaveAttribute('href', '/admin/events')
  })
})
