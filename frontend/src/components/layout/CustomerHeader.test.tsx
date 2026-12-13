import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  MemoryRouter,
  Route,
  Routes,
} from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { CustomerHeader } from './CustomerHeader'
import type {
  CustomerHeaderProps,
} from './CustomerHeader'

function renderHeader(
  props: CustomerHeaderProps = {},
  path = '/',
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <CustomerHeader {...props} />
    </MemoryRouter>,
  )
}

describe('CustomerHeader', () => {
  it('renders a semantic header landmark', () => {
    renderHeader()

    expect(
      screen.getByRole('banner'),
    ).toBeInTheDocument()
  })

  it('renders the Evently homepage link', () => {
    renderHeader()

    expect(
      screen.getByRole('link', {
        name: 'Evently home',
      }),
    ).toHaveAttribute('href', '/')
  })

  it('provides an accessible navigation landmark', () => {
    renderHeader()

    expect(
      screen.getByRole('navigation', {
        name: 'Main navigation',
      }),
    ).toBeInTheDocument()
  })

  it('provides an explore events link', () => {
    renderHeader()

    expect(
      screen.getByRole('link', {
        name: 'Explore events',
      }),
    ).toHaveAttribute('href', '/events')
  })

  it('provides sign-in navigation for guests', () => {
    renderHeader()

    expect(
      screen.getByRole('link', {
        name: 'Sign in',
      }),
    ).toHaveAttribute('href', '/login')
  })

  it('provides registration navigation for guests', () => {
    renderHeader()

    expect(
      screen.getByRole('link', {
        name: 'Register',
      }),
    ).toHaveAttribute('href', '/register')
  })

  it('does not show bookings navigation to guests', () => {
    renderHeader()

    expect(
      screen.queryByRole('link', {
        name: 'My bookings',
      }),
    ).not.toBeInTheDocument()
  })

  it('does not show administrator navigation to guests', () => {
    renderHeader()

    expect(
      screen.queryByRole('link', {
        name: 'Admin',
      }),
    ).not.toBeInTheDocument()
  })

  it('does not show sign out to guests', () => {
    renderHeader()

    expect(
      screen.queryByRole('button', {
        name: 'Sign out',
      }),
    ).not.toBeInTheDocument()
  })

  it('provides bookings navigation to authenticated customers', () => {
    renderHeader({
      isAuthenticated: true,
    })

    expect(
      screen.getByRole('link', {
        name: 'My bookings',
      }),
    ).toHaveAttribute('href', '/bookings')
  })

  it('hides sign-in navigation for authenticated customers', () => {
    renderHeader({
      isAuthenticated: true,
    })

    expect(
      screen.queryByRole('link', {
        name: 'Sign in',
      }),
    ).not.toBeInTheDocument()
  })

  it('hides registration navigation for authenticated customers', () => {
    renderHeader({
      isAuthenticated: true,
    })

    expect(
      screen.queryByRole('link', {
        name: 'Register',
      }),
    ).not.toBeInTheDocument()
  })

  it('provides a sign-out button when a logout handler is available', () => {
    renderHeader({
      isAuthenticated: true,
      onLogout: vi.fn(),
    })

    expect(
      screen.getByRole('button', {
        name: 'Sign out',
      }),
    ).toBeInTheDocument()
  })

  it('calls the logout handler when sign out is activated', async () => {
    const user = userEvent.setup()
    const onLogout = vi.fn()

    renderHeader({
      isAuthenticated: true,
      onLogout,
    })

    await user.click(
      screen.getByRole('button', {
        name: 'Sign out',
      }),
    )

    expect(onLogout).toHaveBeenCalledTimes(1)
  })

  it('does not render a non-functional sign-out button', () => {
    renderHeader({
      isAuthenticated: true,
    })

    expect(
      screen.queryByRole('button', {
        name: 'Sign out',
      }),
    ).not.toBeInTheDocument()
  })

  it('hides administrator navigation from regular customers', () => {
    renderHeader({
      isAuthenticated: true,
      isAdmin: false,
    })

    expect(
      screen.queryByRole('link', {
        name: 'Admin',
      }),
    ).not.toBeInTheDocument()
  })

  it('provides administrator navigation to authenticated admins', () => {
    renderHeader({
      isAuthenticated: true,
      isAdmin: true,
    })

    expect(
      screen.getByRole('link', {
        name: 'Admin',
      }),
    ).toHaveAttribute('href', '/admin')
  })

  it('requires authentication before showing administrator navigation', () => {
    renderHeader({
      isAuthenticated: false,
      isAdmin: true,
    })

    expect(
      screen.queryByRole('link', {
        name: 'Admin',
      }),
    ).not.toBeInTheDocument()
  })

  it('marks the current navigation link as active', () => {
    renderHeader({}, '/events')

    expect(
      screen.getByRole('link', {
        name: 'Explore events',
      }),
    ).toHaveAttribute('aria-current', 'page')
  })

  it('does not mark unrelated navigation links as active', () => {
    renderHeader({
      isAuthenticated: true,
    }, '/bookings')

    expect(
      screen.getByRole('link', {
        name: 'My bookings',
      }),
    ).toHaveAttribute('aria-current', 'page')

    expect(
      screen.getByRole('link', {
        name: 'Explore events',
      }),
    ).not.toHaveAttribute('aria-current', 'page')
  })

  it('navigates to the events page when activated', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter initialEntries={['/']}>
        <CustomerHeader />

        <Routes>
          <Route
            path="/"
            element={<h1>Homepage</h1>}
          />

          <Route
            path="/events"
            element={<h1>Upcoming events</h1>}
          />
        </Routes>
      </MemoryRouter>,
    )

    await user.click(
      screen.getByRole('link', {
        name: 'Explore events',
      }),
    )

    expect(
      screen.getByRole('heading', {
        name: 'Upcoming events',
      }),
    ).toBeInTheDocument()
  })
})
