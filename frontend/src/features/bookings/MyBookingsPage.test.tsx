import {
  act,
  render,
  screen,
  within,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppProviders } from '../../app/AppProviders'
import { createQueryClient } from '../../app/queryClient'
import { AuthContext } from '../auth/AuthContext'
import type { AuthContextValue } from '../auth/AuthContext'

import { bookingsApi } from '../../lib/api/bookings'
import { tokenStorage } from '../../lib/auth/tokenStorage'

import { makeBooking } from '../../test/fixtures/bookings'
import type { Booking, BookingHistory } from '../../types/api'

import { eventKeys } from '../events/eventKeys'
import { bookingKeys } from './bookingKeys'
import { MyBookingsPage } from './MyBookingsPage'

vi.mock('../../lib/api/bookings', () => ({
  bookingsApi: {
    listMine: vi.fn(),
    cancel: vi.fn(),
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

const cancelledBooking = makeBooking({
  status: 'cancelled',
  cancelled_at: '2026-12-13T01:00:00Z',
})

function setup() {
  const client = createQueryClient()

  render(
    <AppProviders client={client}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={['/bookings']}>
          <Routes>
            <Route
              path="/bookings"
              element={<MyBookingsPage />}
            />

            <Route
              path="/events"
              element={<h1>Events page</h1>}
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </AppProviders>,
  )

  return {
    client,
    user: userEvent.setup(),
  }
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

async function openCancellation(
  user: ReturnType<typeof userEvent.setup>,
) {
  await user.click(
    await screen.findByRole('button', {
      name: 'Cancel booking 42',
    }),
  )
}

function confirmButton() {
  return screen.getByRole('button', {
    name: 'Confirm cancellation',
  })
}

describe('MyBookingsPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    sessionStorage.clear()

    tokenStorage.setTokens({
      access: 'access-token',
      refresh: 'refresh-token',
    })

    vi.mocked(bookingsApi.listMine).mockResolvedValue([
      makeBooking(),
    ])

    vi.mocked(bookingsApi.cancel).mockResolvedValue(
      cancelledBooking,
    )
  })

  it('renders the personal booking history heading', () => {
    setup()

    expect(
      screen.getByRole('heading', {
        name: 'My bookings',
      }),
    ).toBeInTheDocument()
  })

  it('shows the initial loading state', async () => {
    let resolve!: (data: BookingHistory[]) => void

    vi.mocked(bookingsApi.listMine).mockImplementation(
      () => new Promise((callback) => {
        resolve = callback
      }),
    )

    setup()

    expect(
      screen.getByText('Loading your bookings...'),
    ).toBeInTheDocument()

    await act(async () => {
      resolve([makeBooking()])
    })

    expect(
      await screen.findByRole('article'),
    ).toBeInTheDocument()
  })

  it('retrieves personal bookings with the access token', async () => {
    setup()

    expect(
      await screen.findByText('Booking #42'),
    ).toBeInTheDocument()

    expect(
      bookingsApi.listMine,
    ).toHaveBeenCalledExactlyOnceWith(
      'access-token',
    )
  })

  it('stores booking history in the user-scoped cache', async () => {
    const { client } = setup()

    await screen.findByRole('article')

    expect(
      client.getQueryData(bookingKeys.mine(1)),
    ).toEqual([makeBooking()])
  })

  it('displays confirmed and cancelled bookings', async () => {
    vi.mocked(bookingsApi.listMine).mockResolvedValue([
      makeBooking(),
      {
        ...cancelledBooking,
        id: 43,
      },
    ])

    setup()

    expect(
      await screen.findAllByRole('article'),
    ).toHaveLength(2)

    expect(
      screen.getByText('Confirmed'),
    ).toBeInTheDocument()

    expect(
      screen.getByText('Cancelled'),
    ).toBeInTheDocument()
  })

  it('displays the empty booking state', async () => {
    vi.mocked(bookingsApi.listMine).mockResolvedValue([])

    setup()

    expect(
      await screen.findByRole('heading', {
        name: 'No bookings yet',
      }),
    ).toBeInTheDocument()
  })

  it('allows navigation to events from the empty state', async () => {
    vi.mocked(bookingsApi.listMine).mockResolvedValue([])

    const { user } = setup()

    await user.click(
      await screen.findByRole('button', {
        name: 'Explore events',
      }),
    )

    expect(
      screen.getByRole('heading', {
        name: 'Events page',
      }),
    ).toBeInTheDocument()
  })

  it('displays history retrieval errors', async () => {
    vi.mocked(bookingsApi.listMine).mockRejectedValue(
      new Error('Request failed'),
    )

    setup()

    expect(
      await screen.findByRole('heading', {
        name: 'Unable to load bookings',
      }),
    ).toBeInTheDocument()
  })

  it('retries failed history retrieval', async () => {
    vi.mocked(bookingsApi.listMine)
      .mockRejectedValueOnce(new Error('Request failed'))

    const { user } = setup()

    await user.click(
      await screen.findByRole('button', {
        name: 'Try again',
      }),
    )

    expect(
      await screen.findByRole('article'),
    ).toBeInTheDocument()

    expect(bookingsApi.listMine).toHaveBeenCalledTimes(2)
  })

  it('refreshes booking history manually', async () => {
    const { user } = setup()

    await screen.findByRole('article')

    vi.mocked(bookingsApi.listMine).mockResolvedValue([
      cancelledBooking,
    ])

    await user.click(
      screen.getByRole('button', {
        name: 'Refresh bookings',
      }),
    )

    expect(
      await screen.findByText('Cancelled'),
    ).toBeInTheDocument()
  })

  it('opens a cancellation confirmation dialog', async () => {
    const { user } = setup()

    await openCancellation(user)

    const dialog = screen.getByRole('dialog', {
      name: 'Cancel booking?',
    })

    expect(
      within(dialog).getByText(
        'Technology Conference',
      ),
    ).toBeInTheDocument()

    expect(bookingsApi.cancel).not.toHaveBeenCalled()
  })

  it('dismisses cancellation without modifying the booking', async () => {
    const { user } = setup()

    await openCancellation(user)

    await user.click(
      screen.getByRole('button', {
        name: 'Keep booking',
      }),
    )

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument()

    expect(bookingsApi.cancel).not.toHaveBeenCalled()
  })

  it('submits authenticated cancellation requests', async () => {
    const { user } = setup()

    await openCancellation(user)
    await user.click(confirmButton())

    await screen.findByText(
      'Booking cancelled successfully. Your tickets have been released.',
    )

    expect(
      bookingsApi.cancel,
    ).toHaveBeenCalledExactlyOnceWith(
      42,
      'access-token',
    )
  })

  it('refreshes history after successful cancellation', async () => {
    const { user } = setup()

    await openCancellation(user)

    vi.mocked(bookingsApi.listMine).mockResolvedValue([
      cancelledBooking,
    ])

    await user.click(confirmButton())

    expect(
      await screen.findByText('Cancelled'),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('button', {
        name: 'Cancel booking 42',
      }),
    ).not.toBeInTheDocument()

    expect(bookingsApi.listMine).toHaveBeenCalledTimes(2)
  })

  it('invalidates event inventory caches after cancellation', async () => {
    const { user, client } = setup()

    const key = eventKeys.list(1)

    client.setQueryData(key, [])

    await openCancellation(user)
    await user.click(confirmButton())

    await screen.findByText(
      'Booking cancelled successfully. Your tickets have been released.',
    )

    expect(
      client.getQueryState(key)?.isInvalidated,
    ).toBe(true)
  })

  it('prevents duplicate cancellation submissions', async () => {
    let resolve!: (booking: Booking) => void

    vi.mocked(bookingsApi.cancel).mockImplementation(
      () => new Promise((callback) => {
        resolve = callback
      }),
    )

    const { user } = setup()

    await openCancellation(user)
    await user.click(confirmButton())

    const pending = await screen.findByRole('button', {
      name: 'Cancelling...',
    })

    expect(pending).toBeDisabled()

    expect(
      screen.getByRole('button', {
        name: 'Keep booking',
      }),
    ).toBeDisabled()

    await user.click(pending)

    expect(bookingsApi.cancel).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolve(cancelledBooking)
    })

    expect(
      await screen.findByText(
        'Booking cancelled successfully. Your tickets have been released.',
      ),
    ).toBeInTheDocument()
  })

  it('displays backend cancellation validation errors', async () => {
    vi.mocked(bookingsApi.cancel).mockRejectedValue(
      httpError(400, {
        detail: 'This booking cannot be cancelled.',
      }),
    )

    const { user } = setup()

    await openCancellation(user)
    await user.click(confirmButton())

    expect(
      await screen.findByText(
        'This booking cannot be cancelled.',
      ),
    ).toBeInTheDocument()
  })

  it('blocks another attempt after an ambiguous network failure', async () => {
    vi.mocked(bookingsApi.cancel).mockRejectedValue(
      new AxiosError('Network error', 'ERR_NETWORK'),
    )

    const { user } = setup()

    await openCancellation(user)
    await user.click(confirmButton())

    expect(
      await screen.findByText(
        /The cancellation outcome could not be confirmed/,
      ),
    ).toBeInTheDocument()

    expect(confirmButton()).toBeDisabled()
    expect(bookingsApi.cancel).toHaveBeenCalledTimes(1)
  })

  it('does not expose internal server error information', async () => {
    vi.mocked(bookingsApi.cancel).mockRejectedValue(
      httpError(500, {
        detail: 'Internal database information',
      }),
    )

    const { user } = setup()

    await openCancellation(user)
    await user.click(confirmButton())

    await screen.findByText(
      /The cancellation outcome could not be confirmed/,
    )

    expect(
      screen.queryByText('Internal database information'),
    ).not.toBeInTheDocument()
  })
})
