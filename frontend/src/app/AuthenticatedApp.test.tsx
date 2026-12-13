import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { AppProviders } from './AppProviders'
import { createQueryClient } from './queryClient'
import { AuthenticatedApp } from './AuthenticatedApp'

import { AuthProvider } from '../features/auth/AuthProvider'
import { authApi } from '../lib/api/auth'
import { eventsApi } from '../lib/api/events'
import { bookingsApi } from '../lib/api/bookings'
import { makeBooking } from '../test/fixtures/bookings'
import { makeEvent } from '../test/fixtures/events'
import { tokenStorage } from '../lib/auth/tokenStorage'
import { expireSession } from '../lib/auth/sessionRefresh'

import type { UserProfile } from '../types/api'

vi.mock('../lib/api/auth', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    refresh: vi.fn(),
    getProfile: vi.fn(),
  },
}))

vi.mock('../lib/api/events', () => ({
  eventsApi: {
    list: vi.fn(),
  },
}))

vi.mock('../lib/api/bookings', () => ({
  bookingsApi: {
    listMine: vi.fn(),
    cancel: vi.fn(),
  },
}))

const tokens = {
  access: 'access-token',
  refresh: 'refresh-token',
}

const profile: UserProfile = {
  id: 1,
  email: 'customer@example.com',
  first_name: 'Test',
  last_name: 'Customer',
  is_staff: false,
}

function renderApplication(path = '/') {
  const client = createQueryClient()

  const result = render(
    <AppProviders client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <AuthenticatedApp />
        </AuthProvider>
      </MemoryRouter>
    </AppProviders>,
  )

  return {
    ...result,
    client,
  }
}

describe('AuthenticatedApp', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.resetAllMocks()
    vi.mocked(bookingsApi.listMine).mockResolvedValue([makeBooking()])
    vi.mocked(eventsApi.list).mockResolvedValue([makeEvent()])

    vi.mocked(authApi.getProfile).mockResolvedValue(profile)
  })

  it('renders the public homepage without a session', async () => {
    renderApplication()

    expect(
      await screen.findByRole('heading', {
        name: 'Event Ticket Booking System',
      }),
    ).toBeInTheDocument()
  })

  it('redirects unauthenticated users from protected routes', async () => {
    renderApplication('/events')

    expect(
      await screen.findByRole('heading', {
        name: 'Sign in',
      }),
    ).toBeInTheDocument()
  })

  it('waits for session restoration before rendering protected routes', async () => {
    tokenStorage.setTokens(tokens)

    let resolveProfile!: (value: UserProfile) => void

    vi.mocked(authApi.getProfile).mockImplementation(
      () =>
        new Promise<UserProfile>((resolve) => {
          resolveProfile = resolve
        }),
    )

    renderApplication('/events')

    expect(
      screen.getByText('Restoring your session...'),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('heading', {
        name: 'Sign in',
      }),
    ).not.toBeInTheDocument()

    expect(
      screen.queryByRole('heading', {
        name: 'Upcoming events',
      }),
    ).not.toBeInTheDocument()

    await act(async () => {
      resolveProfile(profile)
    })

    expect(
      await screen.findByRole('heading', {
        name: 'Upcoming events',
      }),
    ).toBeInTheDocument()
  })

  it('restores access to personal booking history', async () => {
    tokenStorage.setTokens(tokens)

    renderApplication('/bookings')

    expect(
      await screen.findByRole('heading', {
        name: 'My bookings',
      }),
    ).toBeInTheDocument()
  })

  it('denies administrator routes to regular customers', async () => {
    tokenStorage.setTokens(tokens)

    renderApplication('/admin')

    expect(
      await screen.findByRole('heading', {
        name: 'Access denied',
      }),
    ).toBeInTheDocument()
  })

  it('restores administrator access from the backend profile', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.getProfile).mockResolvedValue({
      ...profile,
      is_staff: true,
    })

    renderApplication('/admin')

    expect(
      await screen.findByRole('heading', {
        name: 'Administration overview',
      }),
    ).toBeInTheDocument()
  })

  it('redirects authenticated users away from login', async () => {
    tokenStorage.setTokens(tokens)

    renderApplication('/login')

    expect(
      await screen.findByRole('heading', {
        name: 'Upcoming events',
      }),
    ).toBeInTheDocument()
  })

  it('redirects users after signing out', async () => {
    const user = userEvent.setup()

    tokenStorage.setTokens(tokens)

    renderApplication('/events')

    await screen.findByRole('heading', {
      name: 'Upcoming events',
    })

    await user.click(
      screen.getByRole('button', {
        name: 'Sign out',
      }),
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Sign in',
      }),
    ).toBeInTheDocument()

    expect(tokenStorage.getTokens()).toBeNull()
  })

  it('redirects protected pages when the session expires', async () => {
    tokenStorage.setTokens(tokens)

    renderApplication('/bookings')

    await screen.findByRole('heading', {
      name: 'My bookings',
    })

    act(() => {
      expireSession(tokens.refresh)
    })

    expect(
      await screen.findByRole('heading', {
        name: 'Sign in',
      }),
    ).toBeInTheDocument()
  })

  it('removes cached private data when a session expires', async () => {
    tokenStorage.setTokens(tokens)

    const { client } = renderApplication('/bookings')

    await screen.findByRole('heading', {
      name: 'My bookings',
    })

    client.setQueryData(
      ['bookings', profile.id],
      [{ id: 1 }],
    )

    act(() => {
      expireSession(tokens.refresh)
    })

    await waitFor(() => {
      expect(
        client.getQueryData(['bookings', profile.id]),
      ).toBeUndefined()
    })
  })

  it('redirects users when session restoration fails', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.getProfile).mockRejectedValue(
      new Error('Invalid session'),
    )

    renderApplication('/events')

    expect(
      await screen.findByRole('heading', {
        name: 'Sign in',
      }),
    ).toBeInTheDocument()

    expect(tokenStorage.getTokens()).toBeNull()
  })

  it('removes administrator access when the session expires', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.getProfile).mockResolvedValue({
      ...profile,
      is_staff: true,
    })

    renderApplication('/admin')

    await screen.findByRole('heading', {
      name: 'Administration overview',
    })

    act(() => {
      expireSession(tokens.refresh)
    })

    expect(
      await screen.findByRole('heading', {
        name: 'Sign in',
      }),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('navigation', {
        name: 'Administration navigation',
      }),
    ).not.toBeInTheDocument()
  })
})

describe('AuthenticatedApp login integration', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.resetAllMocks()
    vi.mocked(bookingsApi.listMine).mockResolvedValue([makeBooking()])
    vi.mocked(eventsApi.list).mockResolvedValue([makeEvent()])
  })

  it('authenticates and redirects after successful login', async () => {
    const user = userEvent.setup()

    vi.mocked(authApi.login).mockResolvedValue(tokens)
    vi.mocked(authApi.getProfile).mockResolvedValue(profile)

    renderApplication('/login')

    await screen.findByRole('heading', {
      name: 'Sign in',
    })

    await user.type(
      screen.getByLabelText(/^Email address\s*\*?$/i),
      profile.email,
    )

    await user.type(
      screen.getByLabelText(/^Password\s*\*?$/i),
      'ExamplePassword123!',
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Sign in',
      }),
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Upcoming events',
      }),
    ).toBeInTheDocument()

    expect(tokenStorage.getTokens()).toEqual(tokens)

    expect(
      screen.getByRole('button', {
        name: 'Sign out',
      }),
    ).toBeInTheDocument()
  })
})

describe('AuthenticatedApp registration integration', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.resetAllMocks()
    vi.mocked(bookingsApi.listMine).mockResolvedValue([makeBooking()])
    vi.mocked(eventsApi.list).mockResolvedValue([makeEvent()])
  })

  it('registers a customer and redirects to login', async () => {
    const user = userEvent.setup()

    vi.mocked(authApi.register).mockResolvedValue({
      id: profile.id,
      email: profile.email,
      first_name: '',
      last_name: '',
    })

    renderApplication('/register')

    await screen.findByRole('heading', {
      name: 'Create an account',
    })

    await user.type(
      screen.getByLabelText(/^Email address\s*\*?$/i),
      profile.email,
    )

    await user.type(
      screen.getByLabelText(/^Password\s*\*?$/i),
      'ExamplePassword123!',
    )

    await user.type(
      screen.getByLabelText(/^Confirm password\s*\*?$/i),
      'ExamplePassword123!',
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Create account',
      }),
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Sign in',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Account created successfully. You can now sign in.',
      ),
    ).toBeInTheDocument()

    expect(authApi.register).toHaveBeenCalledTimes(1)
    expect(authApi.login).not.toHaveBeenCalled()
    expect(tokenStorage.getTokens()).toBeNull()
  })
})

describe('AuthenticatedApp event catalogue integration', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.resetAllMocks()
    vi.mocked(bookingsApi.listMine).mockResolvedValue([makeBooking()])

    vi.mocked(authApi.getProfile).mockResolvedValue(profile)
    vi.mocked(eventsApi.list).mockResolvedValue([makeEvent()])
  })

  it('renders the functional catalogue after session restoration', async () => {
    tokenStorage.setTokens(tokens)

    renderApplication('/events')

    expect(
      await screen.findByRole('heading', {
        name: 'Technology Conference',
      }),
    ).toBeInTheDocument()

    expect(eventsApi.list).toHaveBeenCalledWith(tokens.access)

    expect(
      screen.getByRole('button', {
        name: 'Book tickets for Technology Conference',
      }),
    ).toBeEnabled()
  })
})

describe('AuthenticatedApp booking history integration', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.resetAllMocks()

    vi.mocked(authApi.getProfile).mockResolvedValue(profile)
    vi.mocked(bookingsApi.listMine).mockResolvedValue([
      makeBooking(),
    ])
  })

  it('loads personal booking history after session restoration', async () => {
    tokenStorage.setTokens(tokens)

    renderApplication('/bookings')

    expect(
      await screen.findByText('Booking #42'),
    ).toBeInTheDocument()

    expect(
      bookingsApi.listMine,
    ).toHaveBeenCalledWith(tokens.access)

    expect(
      screen.getByRole('button', {
        name: 'Cancel booking 42',
      }),
    ).toBeEnabled()
  })
})

describe('AuthenticatedApp administrator integration', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.resetAllMocks()

    vi.mocked(eventsApi.list).mockResolvedValue([
      makeEvent(),
    ])
  })

  it('loads the real administrator event management page', async () => {
    vi.mocked(authApi.getProfile).mockResolvedValue({
      ...profile,
      is_staff: true,
    })

    tokenStorage.setTokens(tokens)

    renderApplication('/admin/events')

    expect(
      await screen.findByRole('button', {
        name: 'Create event',
      }),
    ).toBeInTheDocument()

    expect(
      await screen.findByRole('button', {
        name: 'Edit Technology Conference',
      }),
    ).toBeInTheDocument()
  })

  it('loads the functional administrator dashboard', async () => {
    vi.mocked(authApi.getProfile).mockResolvedValue({
      ...profile,
      is_staff: true,
    })

    tokenStorage.setTokens(tokens)

    renderApplication('/admin')

    expect(
      await screen.findByText('Available seats'),
    ).toBeInTheDocument()
  })

  it('does not expose event management to customers', async () => {
    vi.mocked(authApi.getProfile).mockResolvedValue({
      ...profile,
      is_staff: false,
    })

    tokenStorage.setTokens(tokens)

    renderApplication('/admin/events')

    expect(
      await screen.findByRole('heading', {
        name: /access denied/i,
      }),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('button', {
        name: 'Create event',
      }),
    ).not.toBeInTheDocument()

    expect(eventsApi.list).not.toHaveBeenCalled()
  })
})
