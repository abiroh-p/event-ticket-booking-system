import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from './AuthContext'
import type { AuthContextValue } from './AuthContext'
import { LoginPage } from './LoginPage'

import type { UserProfile } from '../../types/api'

const profile: UserProfile = {
  id: 1,
  email: 'customer@example.com',
  first_name: 'Test',
  last_name: 'Customer',
  is_staff: false,
}

const login = vi.fn<AuthContextValue['login']>()
const register = vi.fn<AuthContextValue['register']>()
const logout = vi.fn<AuthContextValue['logout']>()

const auth: AuthContextValue = {
  user: null,
  isAuthenticated: false,
  isAdmin: false,
  isInitializing: false,
  login,
  register,
  logout,
}

function renderPage() {
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={auth}>
        <Routes>
          <Route path="/" element={<LoginPage />} />

          <Route
            path="/register"
            element={<h1>Registration page</h1>}
          />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>,
  )
}

async function fillForm(
  user: ReturnType<typeof userEvent.setup>,
  email = profile.email,
  password = 'ExamplePassword123!',
) {
  await user.type(
    screen.getByLabelText(/^Email address\s*\*?$/i),
    email,
  )

  await user.type(
    screen.getByLabelText(/^Password\s*\*?$/i),
    password,
  )
}

function submitButton() {
  return screen.getByRole('button', {
    name: 'Sign in',
  })
}

function httpError(
  status: number,
  data: unknown,
  headers: Record<string, string> = {},
) {
  return new AxiosError(
    `HTTP ${status}`,
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      status,
      data,
      statusText: '',
      headers: new AxiosHeaders(headers),
      config: {
        headers: new AxiosHeaders(),
      },
    },
  )
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    login.mockResolvedValue(profile)
  })

  it('renders the sign-in heading', () => {
    renderPage()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Sign in',
      }),
    ).toBeInTheDocument()
  })

  it('renders accessible email and password fields', () => {
    renderPage()

    expect(
      screen.getByLabelText(/^Email address\s*\*?$/i),
    ).toBeRequired()

    expect(
      screen.getByLabelText(/^Password\s*\*?$/i),
    ).toBeRequired()
  })

  it('uses the correct email input type', () => {
    renderPage()

    expect(
      screen.getByLabelText(/^Email address\s*\*?$/i),
    ).toHaveAttribute('type', 'email')
  })

  it('conceals the password by default', () => {
    renderPage()

    expect(
      screen.getByLabelText(/^Password\s*\*?$/i),
    ).toHaveAttribute('type', 'password')
  })

  it('supports password managers through autocomplete', () => {
    renderPage()

    expect(
      screen.getByLabelText(/^Email address\s*\*?$/i),
    ).toHaveAttribute('autocomplete', 'email')

    expect(
      screen.getByLabelText(/^Password\s*\*?$/i),
    ).toHaveAttribute('autocomplete', 'current-password')
  })

  it('validates required fields before submission', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(submitButton())

    expect(
      screen.getByText('Email is required.'),
    ).toBeInTheDocument()

    expect(
      screen.getByText('Password is required.'),
    ).toBeInTheDocument()

    expect(login).not.toHaveBeenCalled()
  })

  it('rejects malformed email addresses', async () => {
    const user = userEvent.setup()
    renderPage()

    await fillForm(user, 'invalid-email')
    await user.click(submitButton())

    expect(
      screen.getByText('Enter a valid email address.'),
    ).toBeInTheDocument()

    expect(login).not.toHaveBeenCalled()
  })

  it('marks invalid fields for assistive technology', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(submitButton())

    expect(
      screen.getByLabelText(/^Email address\s*\*?$/i),
    ).toHaveAttribute('aria-invalid', 'true')

    expect(
      screen.getByLabelText(/^Password\s*\*?$/i),
    ).toHaveAttribute('aria-invalid', 'true')
  })

  it('submits valid login credentials', async () => {
    const user = userEvent.setup()
    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(login).toHaveBeenCalledExactlyOnceWith({
      email: profile.email,
      password: 'ExamplePassword123!',
    })
  })

  it('trims surrounding email whitespace', async () => {
    const user = userEvent.setup()
    renderPage()

    await fillForm(
      user,
      '  customer@example.com  ',
    )

    await user.click(submitButton())

    expect(login).toHaveBeenCalledWith({
      email: profile.email,
      password: 'ExamplePassword123!',
    })
  })

  it('preserves password whitespace', async () => {
    const user = userEvent.setup()
    renderPage()

    await fillForm(
      user,
      profile.email,
      ' password with spaces ',
    )

    await user.click(submitButton())

    expect(login).toHaveBeenCalledWith({
      email: profile.email,
      password: ' password with spaces ',
    })
  })

  it('supports keyboard submission', async () => {
    const user = userEvent.setup()
    renderPage()

    await fillForm(user)
    await user.keyboard('{Enter}')

    expect(login).toHaveBeenCalledTimes(1)
  })

  it('displays a loading state during authentication', async () => {
    const user = userEvent.setup()

    let resolveLogin!: (value: UserProfile) => void

    login.mockImplementation(
      () => new Promise<UserProfile>((resolve) => {
        resolveLogin = resolve
      }),
    )

    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    const loadingButton = screen.getByRole('button', {
      name: 'Signing in...',
    })

    expect(loadingButton).toBeDisabled()
    expect(loadingButton).toHaveAttribute('aria-busy', 'true')

    expect(
      screen.getByLabelText(/^Email address\s*\*?$/i),
    ).toBeDisabled()

    expect(
      screen.getByLabelText(/^Password\s*\*?$/i),
    ).toBeDisabled()

    await act(async () => {
      resolveLogin(profile)
    })

    expect(submitButton()).toBeEnabled()
  })

  it('prevents duplicate submissions while authentication is pending', async () => {
    const user = userEvent.setup()

    let resolveLogin!: (value: UserProfile) => void

    login.mockImplementation(
      () => new Promise<UserProfile>((resolve) => {
        resolveLogin = resolve
      }),
    )

    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    await user.click(
      screen.getByRole('button', {
        name: 'Signing in...',
      }),
    )

    expect(login).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveLogin(profile)
    })
  })

  it('displays invalid credential errors', async () => {
    const user = userEvent.setup()

    login.mockRejectedValue(
      httpError(401, {
        detail: 'No active account found with the given credentials',
      }),
    )

    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'No active account found with the given credentials',
    )
  })

  it('displays backend field validation errors', async () => {
    const user = userEvent.setup()

    login.mockRejectedValue(
      httpError(400, {
        email: ['Enter a valid email address.'],
        password: ['Invalid password.'],
      }),
    )

    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(
      await screen.findByText('Invalid password.'),
    ).toBeInTheDocument()

    expect(
      screen.getByLabelText(/^Email address\s*\*?$/i),
    ).toHaveAccessibleDescription(
      'Enter a valid email address.',
    )
  })

  it('handles network failures', async () => {
    const user = userEvent.setup()

    login.mockRejectedValue(
      new AxiosError('Network error', 'ERR_NETWORK'),
    )

    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Unable to connect. Please check your internet connection.',
    )
  })

  it('handles rate limiting', async () => {
    const user = userEvent.setup()

    login.mockRejectedValue(
      httpError(429, {
        detail: 'Request was throttled.',
      }),
    )

    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent('Request was throttled.')
  })

  it('does not expose internal server error details', async () => {
    const user = userEvent.setup()

    login.mockRejectedValue(
      httpError(500, {
        detail: 'Internal database information',
      }),
    )

    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Something went wrong on the server. Please try again.',
    )

    expect(
      screen.queryByText('Internal database information'),
    ).not.toBeInTheDocument()
  })

  it('clears field errors when users edit the field', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(submitButton())

    await user.type(
      screen.getByLabelText(/^Email address\s*\*?$/i),
      profile.email,
    )

    expect(
      screen.queryByText('Email is required.'),
    ).not.toBeInTheDocument()

    expect(
      screen.getByText('Password is required.'),
    ).toBeInTheDocument()
  })

  it('allows another attempt after login failure', async () => {
    const user = userEvent.setup()

    login.mockRejectedValueOnce(
      httpError(401, {
        detail: 'Invalid credentials.',
      }),
    )

    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent('Invalid credentials.')

    expect(submitButton()).toBeEnabled()

    await user.click(submitButton())

    expect(login).toHaveBeenCalledTimes(2)
  })

  it('provides navigation to registration', async () => {
    const user = userEvent.setup()
    renderPage()

    const link = within(
      screen.getByRole('link', {
        name: 'Create an account',
      }).parentElement!,
    ).getByRole('link')

    expect(link).toHaveAttribute('href', '/register')

    await user.click(link)

    expect(
      screen.getByRole('heading', {
        name: 'Registration page',
      }),
    ).toBeInTheDocument()
  })
})
