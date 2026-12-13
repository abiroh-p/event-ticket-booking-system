import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppProviders } from '../../app/AppProviders'
import { createQueryClient } from '../../app/queryClient'
import { authApi } from '../../lib/api/auth'
import { tokenStorage } from '../../lib/auth/tokenStorage'

import type { UserProfile } from '../../types/api'

import { AuthProvider } from './AuthProvider'
import { useAuth } from './AuthContext'

vi.mock('../../lib/api/auth', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    getProfile: vi.fn(),
    refresh: vi.fn(),
  },
}))

const credentials = {
  email: 'customer@example.com',
  password: 'ExamplePassword123!',
}

const tokens = {
  access: 'access-token',
  refresh: 'refresh-token',
}

const profile: UserProfile = {
  id: 1,
  email: credentials.email,
  first_name: 'Test',
  last_name: 'Customer',
  is_staff: false,
}

function AuthConsumer() {
  const auth = useAuth()

  return (
    <>
      <p data-testid="initializing">
        {String(auth.isInitializing)}
      </p>

      <p data-testid="authenticated">
        {String(auth.isAuthenticated)}
      </p>

      <p data-testid="admin">
        {String(auth.isAdmin)}
      </p>

      <p data-testid="email">
        {auth.user?.email ?? 'Guest'}
      </p>

      <button
        onClick={() => {
          void auth.login(credentials).catch(() => undefined)
        }}
      >
        Login
      </button>

      <button
        onClick={() => {
          void auth.register(credentials).catch(() => undefined)
        }}
      >
        Register
      </button>

      <button onClick={auth.logout}>
        Logout
      </button>
    </>
  )
}

function renderAuth() {
  const client = createQueryClient()

  const result = render(
    <AppProviders client={client}>
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    </AppProviders>,
  )

  return {
    ...result,
    client,
  }
}

describe('AuthProvider', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.resetAllMocks()

    vi.mocked(authApi.login).mockResolvedValue(tokens)
    vi.mocked(authApi.getProfile).mockResolvedValue(profile)
  })

  it('starts unauthenticated without stored tokens', async () => {
    renderAuth()

    await waitFor(() => {
      expect(
        screen.getByTestId('initializing'),
      ).toHaveTextContent('false')
    })

    expect(
      screen.getByTestId('authenticated'),
    ).toHaveTextContent('false')
  })

  it('does not request a profile without stored tokens', async () => {
    renderAuth()

    await waitFor(() => {
      expect(
        screen.getByTestId('initializing'),
      ).toHaveTextContent('false')
    })

    expect(authApi.getProfile).not.toHaveBeenCalled()
  })

  it('restores a stored authenticated session', async () => {
    tokenStorage.setTokens(tokens)

    renderAuth()

    await waitFor(() => {
      expect(
        screen.getByTestId('authenticated'),
      ).toHaveTextContent('true')
    })

    expect(authApi.getProfile).toHaveBeenCalledWith(
      tokens.access,
    )
  })

  it('restores the authenticated user profile', async () => {
    tokenStorage.setTokens(tokens)

    renderAuth()

    await waitFor(() => {
      expect(
        screen.getByTestId('email'),
      ).toHaveTextContent(profile.email)
    })
  })

  it('restores administrator status from the backend', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.getProfile).mockResolvedValue({
      ...profile,
      is_staff: true,
    })

    renderAuth()

    await waitFor(() => {
      expect(
        screen.getByTestId('admin'),
      ).toHaveTextContent('true')
    })
  })

  it('clears invalid stored sessions', async () => {
    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.getProfile).mockRejectedValue(
      new Error('Invalid session'),
    )

    renderAuth()

    await waitFor(() => {
      expect(
        screen.getByTestId('initializing'),
      ).toHaveTextContent('false')
    })

    expect(tokenStorage.getTokens()).toBeNull()

    expect(
      screen.getByTestId('authenticated'),
    ).toHaveTextContent('false')
  })

  it('reports initialization while restoring a session', async () => {
    tokenStorage.setTokens(tokens)

    let resolveProfile!: (value: UserProfile) => void

    vi.mocked(authApi.getProfile).mockImplementation(
      () =>
        new Promise<UserProfile>((resolve) => {
          resolveProfile = resolve
        }),
    )

    renderAuth()

    expect(
      screen.getByTestId('initializing'),
    ).toHaveTextContent('true')

    await act(async () => {
      resolveProfile(profile)
    })

    expect(
      screen.getByTestId('initializing'),
    ).toHaveTextContent('false')
  })

  it('authenticates users after successful login', async () => {
    const user = userEvent.setup()

    renderAuth()

    await user.click(
      screen.getByRole('button', { name: 'Login' }),
    )

    await waitFor(() => {
      expect(
        screen.getByTestId('authenticated'),
      ).toHaveTextContent('true')
    })

    expect(authApi.login).toHaveBeenCalledWith(credentials)
    expect(tokenStorage.getTokens()).toEqual(tokens)
  })

  it('retrieves the user profile after login', async () => {
    const user = userEvent.setup()

    renderAuth()

    await user.click(
      screen.getByRole('button', { name: 'Login' }),
    )

    await waitFor(() => {
      expect(
        screen.getByTestId('email'),
      ).toHaveTextContent(profile.email)
    })

    expect(authApi.getProfile).toHaveBeenCalledWith(
      tokens.access,
    )
  })

  it('does not grant administrator access to regular users', async () => {
    const user = userEvent.setup()

    renderAuth()

    await user.click(
      screen.getByRole('button', { name: 'Login' }),
    )

    await waitFor(() => {
      expect(
        screen.getByTestId('authenticated'),
      ).toHaveTextContent('true')
    })

    expect(
      screen.getByTestId('admin'),
    ).toHaveTextContent('false')
  })

  it('recognizes administrator login', async () => {
    const user = userEvent.setup()

    vi.mocked(authApi.getProfile).mockResolvedValue({
      ...profile,
      is_staff: true,
    })

    renderAuth()

    await user.click(
      screen.getByRole('button', { name: 'Login' }),
    )

    await waitFor(() => {
      expect(
        screen.getByTestId('admin'),
      ).toHaveTextContent('true')
    })
  })

  it('remains unauthenticated when login fails', async () => {
    const user = userEvent.setup()

    vi.mocked(authApi.login).mockRejectedValue(
      new Error('Invalid credentials'),
    )

    renderAuth()

    await user.click(
      screen.getByRole('button', { name: 'Login' }),
    )

    expect(
      screen.getByTestId('authenticated'),
    ).toHaveTextContent('false')

    expect(tokenStorage.getTokens()).toBeNull()
    expect(authApi.getProfile).not.toHaveBeenCalled()
  })

  it('clears tokens when profile retrieval after login fails', async () => {
    const user = userEvent.setup()

    vi.mocked(authApi.getProfile).mockRejectedValue(
      new Error('Profile unavailable'),
    )

    renderAuth()

    await user.click(
      screen.getByRole('button', { name: 'Login' }),
    )

    await waitFor(() => {
      expect(authApi.getProfile).toHaveBeenCalled()
      expect(tokenStorage.getTokens()).toBeNull()
    })

    expect(
      screen.getByTestId('authenticated'),
    ).toHaveTextContent('false')
  })

  it('registers users without automatically signing them in', async () => {
    const user = userEvent.setup()

    vi.mocked(authApi.register).mockResolvedValue({
      id: profile.id,
      email: profile.email,
      first_name: profile.first_name,
      last_name: profile.last_name,
    })

    renderAuth()

    await user.click(
      screen.getByRole('button', { name: 'Register' }),
    )

    expect(authApi.register).toHaveBeenCalledWith(credentials)
    expect(authApi.login).not.toHaveBeenCalled()
    expect(tokenStorage.getTokens()).toBeNull()
  })

  it('clears authenticated state during logout', async () => {
    const user = userEvent.setup()

    tokenStorage.setTokens(tokens)

    renderAuth()

    await waitFor(() => {
      expect(
        screen.getByTestId('authenticated'),
      ).toHaveTextContent('true')
    })

    await user.click(
      screen.getByRole('button', { name: 'Logout' }),
    )

    expect(
      screen.getByTestId('authenticated'),
    ).toHaveTextContent('false')

    expect(
      screen.getByTestId('email'),
    ).toHaveTextContent('Guest')

    expect(tokenStorage.getTokens()).toBeNull()
  })

  it('clears administrator privileges during logout', async () => {
    const user = userEvent.setup()

    tokenStorage.setTokens(tokens)

    vi.mocked(authApi.getProfile).mockResolvedValue({
      ...profile,
      is_staff: true,
    })

    renderAuth()

    await waitFor(() => {
      expect(
        screen.getByTestId('admin'),
      ).toHaveTextContent('true')
    })

    await user.click(
      screen.getByRole('button', { name: 'Logout' }),
    )

    expect(
      screen.getByTestId('admin'),
    ).toHaveTextContent('false')
  })

  it('clears cached user data during logout', async () => {
    const user = userEvent.setup()

    const { client } = renderAuth()

    client.setQueryData(
      ['bookings'],
      [{ id: 1, user: 5 }],
    )

    await user.click(
      screen.getByRole('button', { name: 'Logout' }),
    )

    expect(
      client.getQueryData(['bookings']),
    ).toBeUndefined()
  })

  it('clears previous cached data before login', async () => {
    const user = userEvent.setup()

    const { client } = renderAuth()

    client.setQueryData(
      ['bookings'],
      [{ id: 1, user: 5 }],
    )

    await user.click(
      screen.getByRole('button', { name: 'Login' }),
    )

    await waitFor(() => {
      expect(
        screen.getByTestId('authenticated'),
      ).toHaveTextContent('true')
    })

    expect(
      client.getQueryData(['bookings']),
    ).toBeUndefined()
  })

  it('does not restore a session after logout during initialization', async () => {
    const user = userEvent.setup()

    tokenStorage.setTokens(tokens)

    let resolveProfile!: (value: UserProfile) => void

    vi.mocked(authApi.getProfile).mockImplementation(
      () =>
        new Promise<UserProfile>((resolve) => {
          resolveProfile = resolve
        }),
    )

    renderAuth()

    await user.click(
      screen.getByRole('button', { name: 'Logout' }),
    )

    await act(async () => {
      resolveProfile(profile)
    })

    expect(
      screen.getByTestId('authenticated'),
    ).toHaveTextContent('false')

    expect(tokenStorage.getTokens()).toBeNull()
  })

  it('does not restore tokens after logout during login', async () => {
    const user = userEvent.setup()

    let resolveLogin!: (value: typeof tokens) => void

    vi.mocked(authApi.login).mockImplementation(
      () =>
        new Promise<typeof tokens>((resolve) => {
          resolveLogin = resolve
        }),
    )

    renderAuth()

    await user.click(
      screen.getByRole('button', { name: 'Login' }),
    )

    await user.click(
      screen.getByRole('button', { name: 'Logout' }),
    )

    await act(async () => {
      resolveLogin(tokens)
    })

    expect(tokenStorage.getTokens()).toBeNull()

    expect(
      screen.getByTestId('authenticated'),
    ).toHaveTextContent('false')

    expect(authApi.getProfile).not.toHaveBeenCalled()
  })

  it('rejects useAuth outside its provider', () => {
    expect(() => {
      render(<AuthConsumer />)
    }).toThrow(
      'useAuth must be used within an AuthProvider.',
    )
  })
})
