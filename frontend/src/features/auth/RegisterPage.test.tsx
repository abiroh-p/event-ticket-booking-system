import {
  act,
  render,
  screen,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'

import {
  MemoryRouter,
  Route,
  Routes,
} from 'react-router-dom'

import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from './AuthContext'
import type { AuthContextValue } from './AuthContext'

import { RegisterPage } from './RegisterPage'
import { LoginPage } from './LoginPage'

import type { RegisterResponse } from '../../types/api'

const registeredUser: RegisterResponse = {
  id: 1,
  email: 'customer@example.com',
  first_name: 'Test',
  last_name: 'Customer',
}

const password = 'ExamplePassword123!'

const register = vi.fn<AuthContextValue['register']>()
const login = vi.fn<AuthContextValue['login']>()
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
    <MemoryRouter initialEntries={['/register']}>
      <AuthContext.Provider value={auth}>
        <Routes>
          <Route
            path="/register"
            element={<RegisterPage />}
          />

          <Route
            path="/login"
            element={<LoginPage />}
          />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>,
  )
}

function emailField() {
  return screen.getByLabelText(/^Email address\s*\*?$/i)
}

function passwordField() {
  return screen.getByLabelText(/^Password\s*\*?$/i)
}

function confirmField() {
  return screen.getByLabelText(/^Confirm password\s*\*?$/i)
}

function submitButton() {
  return screen.getByRole('button', {
    name: 'Create account',
  })
}

async function fillForm(
  user: ReturnType<typeof userEvent.setup>,
  options: {
    email?: string
    password?: string
    confirmation?: string
  } = {},
) {
  await user.type(
    emailField(),
    options.email ?? registeredUser.email,
  )

  await user.type(
    passwordField(),
    options.password ?? password,
  )

  await user.type(
    confirmField(),
    options.confirmation ?? options.password ?? password,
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

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    register.mockResolvedValue(registeredUser)
  })

  it('renders the registration heading', () => {
    renderPage()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Create an account',
      }),
    ).toBeInTheDocument()
  })

  it('renders optional name fields', () => {
    renderPage()

    expect(
      screen.getByLabelText('First name'),
    ).not.toBeRequired()

    expect(
      screen.getByLabelText('Last name'),
    ).not.toBeRequired()
  })

  it('renders required authentication fields', () => {
    renderPage()

    expect(emailField()).toBeRequired()
    expect(passwordField()).toBeRequired()
    expect(confirmField()).toBeRequired()
  })

  it('uses appropriate autocomplete attributes', () => {
    renderPage()

    expect(emailField()).toHaveAttribute(
      'autocomplete',
      'email',
    )

    expect(passwordField()).toHaveAttribute(
      'autocomplete',
      'new-password',
    )

    expect(confirmField()).toHaveAttribute(
      'autocomplete',
      'new-password',
    )

    expect(
      screen.getByLabelText('First name'),
    ).toHaveAttribute('autocomplete', 'given-name')

    expect(
      screen.getByLabelText('Last name'),
    ).toHaveAttribute('autocomplete', 'family-name')
  })

  it('conceals both password fields', () => {
    renderPage()

    expect(passwordField()).toHaveAttribute(
      'type',
      'password',
    )

    expect(confirmField()).toHaveAttribute(
      'type',
      'password',
    )
  })

  it('validates required fields', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(submitButton())

    expect(
      screen.getByText('Email is required.'),
    ).toBeInTheDocument()

    expect(
      screen.getByText('Password is required.'),
    ).toBeInTheDocument()

    expect(
      screen.getByText('Please confirm your password.'),
    ).toBeInTheDocument()

    expect(register).not.toHaveBeenCalled()
  })

  it('rejects malformed email addresses', async () => {
    const user = userEvent.setup()
    renderPage()

    await fillForm(user, {
      email: 'invalid-email',
    })

    await user.click(submitButton())

    expect(
      screen.getByText('Enter a valid email address.'),
    ).toBeInTheDocument()

    expect(register).not.toHaveBeenCalled()
  })

  it('rejects passwords shorter than eight characters', async () => {
    const user = userEvent.setup()
    renderPage()

    await fillForm(user, {
      password: 'short',
    })

    await user.click(submitButton())

    expect(
      screen.getByText(
        'Password must contain at least 8 characters.',
      ),
    ).toBeInTheDocument()

    expect(register).not.toHaveBeenCalled()
  })

  it('rejects mismatched passwords', async () => {
    const user = userEvent.setup()
    renderPage()

    await fillForm(user, {
      confirmation: 'DifferentPassword123!',
    })

    await user.click(submitButton())

    expect(
      screen.getByText('Passwords do not match.'),
    ).toBeInTheDocument()

    expect(register).not.toHaveBeenCalled()
  })

  it('marks invalid fields accessibly', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(submitButton())

    expect(emailField()).toHaveAttribute(
      'aria-invalid',
      'true',
    )

    expect(passwordField()).toHaveAttribute(
      'aria-invalid',
      'true',
    )

    expect(confirmField()).toHaveAttribute(
      'aria-invalid',
      'true',
    )
  })

  it('submits valid registration data', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(
      screen.getByLabelText('First name'),
      'Test',
    )

    await user.type(
      screen.getByLabelText('Last name'),
      'Customer',
    )

    await fillForm(user)
    await user.click(submitButton())

    expect(register).toHaveBeenCalledExactlyOnceWith({
      email: registeredUser.email,
      password,
      first_name: 'Test',
      last_name: 'Customer',
    })
  })

  it('supports registration without names', async () => {
    const user = userEvent.setup()
    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(register).toHaveBeenCalledWith({
      email: registeredUser.email,
      password,
      first_name: '',
      last_name: '',
    })
  })

  it('trims email and name values', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.type(
      screen.getByLabelText('First name'),
      '  Test  ',
    )

    await user.type(
      screen.getByLabelText('Last name'),
      '  Customer  ',
    )

    await fillForm(user, {
      email: '  customer@example.com  ',
    })

    await user.click(submitButton())

    expect(register).toHaveBeenCalledWith({
      email: registeredUser.email,
      password,
      first_name: 'Test',
      last_name: 'Customer',
    })
  })

  it('preserves password whitespace', async () => {
    const user = userEvent.setup()
    renderPage()

    await fillForm(user, {
      password: ' example password ',
    })

    await user.click(submitButton())

    expect(register).toHaveBeenCalledWith({
      email: registeredUser.email,
      password: ' example password ',
      first_name: '',
      last_name: '',
    })
  })

  it('does not send password confirmation to the API', async () => {
    const user = userEvent.setup()
    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(
      register.mock.calls[0][0],
    ).not.toHaveProperty('confirmPassword')
  })

  it('redirects to login after successful registration', async () => {
    const user = userEvent.setup()
    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(
      await screen.findByRole('heading', {
        name: 'Sign in',
      }),
    ).toBeInTheDocument()
  })

  it('displays a successful registration message', async () => {
    const user = userEvent.setup()
    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(
      await screen.findByRole('status'),
    ).toHaveTextContent(
      'Account created successfully. You can now sign in.',
    )
  })

  it('does not automatically authenticate registered users', async () => {
    const user = userEvent.setup()
    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(login).not.toHaveBeenCalled()
  })

  it('displays a loading state and prevents duplicate submission', async () => {
    const user = userEvent.setup()

    let resolveRegistration!: (
      value: RegisterResponse,
    ) => void

    register.mockImplementation(
      () => new Promise<RegisterResponse>((resolve) => {
        resolveRegistration = resolve
      }),
    )

    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    const loadingButton = screen.getByRole('button', {
      name: 'Creating account...',
    })

    expect(loadingButton).toBeDisabled()
    expect(loadingButton).toHaveAttribute('aria-busy', 'true')

    expect(emailField()).toBeDisabled()
    expect(passwordField()).toBeDisabled()
    expect(confirmField()).toBeDisabled()

    await user.click(loadingButton)

    expect(register).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveRegistration(registeredUser)
    })
  })

  it('displays duplicate email validation errors', async () => {
    const user = userEvent.setup()

    register.mockRejectedValue(
      httpError(400, {
        email: ['An account with this email already exists.'],
      }),
    )

    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(
      await screen.findByText(
        'An account with this email already exists.',
      ),
    ).toBeInTheDocument()

    expect(emailField()).toHaveAttribute(
      'aria-invalid',
      'true',
    )

    expect(submitButton()).toBeEnabled()
  })

  it('displays backend password validation errors', async () => {
    const user = userEvent.setup()

    register.mockRejectedValue(
      httpError(400, {
        password: ['This password is too common.'],
      }),
    )

    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(
      await screen.findByText('This password is too common.'),
    ).toBeInTheDocument()
  })

  it('displays backend name validation errors', async () => {
    const user = userEvent.setup()

    register.mockRejectedValue(
      httpError(400, {
        first_name: ['Invalid first name.'],
        last_name: ['Invalid last name.'],
      }),
    )

    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(
      await screen.findByText('Invalid first name.'),
    ).toBeInTheDocument()

    expect(
      screen.getByText('Invalid last name.'),
    ).toBeInTheDocument()
  })

  it('handles network failures', async () => {
    const user = userEvent.setup()

    register.mockRejectedValue(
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

    register.mockRejectedValue(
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

    register.mockRejectedValue(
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

  it('clears field validation errors when edited', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(submitButton())
    await user.type(emailField(), registeredUser.email)

    expect(
      screen.queryByText('Email is required.'),
    ).not.toBeInTheDocument()

    expect(
      screen.getByText('Password is required.'),
    ).toBeInTheDocument()
  })

  it('allows retry after a registration failure', async () => {
    const user = userEvent.setup()

    register.mockRejectedValueOnce(
      httpError(400, {
        detail: 'Registration failed.',
      }),
    )

    renderPage()

    await fillForm(user)
    await user.click(submitButton())

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent('Registration failed.')

    await user.click(submitButton())

    expect(register).toHaveBeenCalledTimes(2)

    expect(
      await screen.findByRole('heading', {
        name: 'Sign in',
      }),
    ).toBeInTheDocument()
  })

  it('provides navigation to the login page', async () => {
    const user = userEvent.setup()
    renderPage()

    const link = screen.getByRole('link', {
      name: 'Sign in',
    })

    expect(link).toHaveAttribute('href', '/login')

    await user.click(link)

    expect(
      screen.getByRole('heading', {
        name: 'Sign in',
      }),
    ).toBeInTheDocument()

    expect(
      screen.queryByText(
        'Account created successfully. You can now sign in.',
      ),
    ).not.toBeInTheDocument()
  })
})
