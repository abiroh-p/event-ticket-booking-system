import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { AppRoutes } from './AppRoutes'
import type { AppRoutesProps } from './AppRoutes'

function renderRoute(
  path = '/',
  props: AppRoutesProps = {},
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes {...props} />
    </MemoryRouter>,
  )
}

describe('AppRoutes', () => {
  it('renders the homepage', () => {
    renderRoute()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Event Ticket Booking System',
      }),
    ).toBeInTheDocument()
  })

  it('renders the customer layout on the homepage', () => {
    renderRoute()

    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
  })

  it('provides exactly one main landmark', () => {
    renderRoute()

    expect(screen.getAllByRole('main')).toHaveLength(1)
  })

  it('renders the login page', () => {
    renderRoute('/login')

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Sign in',
      }),
    ).toBeInTheDocument()
  })

  it('renders the registration page', () => {
    renderRoute('/register')

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Create an account',
      }),
    ).toBeInTheDocument()
  })

  it('redirects unauthenticated users from events to login', () => {
    renderRoute('/events')

    expect(
      screen.getByRole('heading', {
        name: 'Sign in',
      }),
    ).toBeInTheDocument()
  })

  it('renders events for authenticated users', () => {
    renderRoute('/events', {
      isAuthenticated: true,
    })

    expect(
      screen.getByRole('heading', {
        name: 'Upcoming events',
      }),
    ).toBeInTheDocument()
  })

  it('redirects unauthenticated users from bookings to login', () => {
    renderRoute('/bookings')

    expect(
      screen.getByRole('heading', {
        name: 'Sign in',
      }),
    ).toBeInTheDocument()
  })

  it('renders bookings for authenticated users', () => {
    renderRoute('/bookings', {
      isAuthenticated: true,
    })

    expect(
      screen.getByRole('heading', {
        name: 'My bookings',
      }),
    ).toBeInTheDocument()
  })

  it('redirects unauthenticated administrators to login', () => {
    renderRoute('/admin', {
      isAdmin: true,
    })

    expect(
      screen.getByRole('heading', {
        name: 'Sign in',
      }),
    ).toBeInTheDocument()
  })

  it('denies administrator access to regular customers', () => {
    renderRoute('/admin', {
      isAuthenticated: true,
      isAdmin: false,
    })

    expect(
      screen.getByRole('heading', {
        name: 'Access denied',
      }),
    ).toBeInTheDocument()
  })

  it('renders the administrator dashboard for administrators', () => {
    renderRoute('/admin', {
      isAuthenticated: true,
      isAdmin: true,
    })

    expect(
      screen.getByRole('heading', {
        name: 'Administration overview',
      }),
    ).toBeInTheDocument()
  })

  it('uses the administrator layout for administration pages', () => {
    renderRoute('/admin', {
      isAuthenticated: true,
      isAdmin: true,
    })

    expect(
      screen.getByRole('navigation', {
        name: 'Administration navigation',
      }),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('contentinfo'),
    ).not.toBeInTheDocument()
  })

  it('renders administrator event management', () => {
    renderRoute('/admin/events', {
      isAuthenticated: true,
      isAdmin: true,
    })

    expect(
      screen.getByRole('heading', {
        name: 'Manage events',
      }),
    ).toBeInTheDocument()
  })

  it('protects the administrator event management route', () => {
    renderRoute('/admin/events', {
      isAuthenticated: true,
    })

    expect(
      screen.getByRole('heading', {
        name: 'Access denied',
      }),
    ).toBeInTheDocument()
  })

  it('renders a not-found page for unknown routes', () => {
    renderRoute('/unknown-page')

    expect(
      screen.getByRole('heading', {
        name: 'Page not found',
      }),
    ).toBeInTheDocument()
  })

  it('allows navigation from the not-found page to home', async () => {
    const user = userEvent.setup()

    renderRoute('/unknown-page')

    await user.click(
      within(screen.getByRole('main')).getByRole('link', {
        name: 'Return home',
      }),
    )

    expect(
      screen.getByRole('heading', {
        name: 'Event Ticket Booking System',
      }),
    ).toBeInTheDocument()
  })

  it('redirects authenticated users away from login', () => {
    renderRoute('/login', {
      isAuthenticated: true,
    })

    expect(
      screen.getByRole('heading', {
        name: 'Upcoming events',
      }),
    ).toBeInTheDocument()
  })

  it('redirects authenticated users away from registration', () => {
    renderRoute('/register', {
      isAuthenticated: true,
    })

    expect(
      screen.getByRole('heading', {
        name: 'Upcoming events',
      }),
    ).toBeInTheDocument()
  })

  it('forwards logout interactions through customer routes', async () => {
    const user = userEvent.setup()
    const onLogout = vi.fn()

    renderRoute('/events', {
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

  it('forwards logout interactions through administrator routes', async () => {
    const user = userEvent.setup()
    const onLogout = vi.fn()

    renderRoute('/admin', {
      isAuthenticated: true,
      isAdmin: true,
      onLogout,
    })

    await user.click(
      screen.getByRole('button', {
        name: 'Sign out',
      }),
    )

    expect(onLogout).toHaveBeenCalledTimes(1)
  })
})
