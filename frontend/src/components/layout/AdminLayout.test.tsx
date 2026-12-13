import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { AdminLayout } from './AdminLayout'
import type { AdminLayoutProps } from './AdminLayout'

function renderLayout(
  props: Omit<AdminLayoutProps, 'children'> = {},
  path = '/admin',
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AdminLayout {...props}>
        <h1>Administration</h1>
        <p>Manage your events.</p>
      </AdminLayout>
    </MemoryRouter>,
  )
}

describe('AdminLayout', () => {
  it('renders an accessible header', () => {
    renderLayout()

    expect(screen.getByRole('banner')).toBeInTheDocument()
  })

  it('renders the Evently brand', () => {
    renderLayout()

    expect(
      screen.getByRole('link', { name: 'Evently home' }),
    ).toHaveAttribute('href', '/')
  })

  it('identifies the administration portal', () => {
    renderLayout()

    expect(
      screen.getByText('Administration portal'),
    ).toBeInTheDocument()
  })

  it('provides an accessible administrator navigation landmark', () => {
    renderLayout()

    expect(
      screen.getByRole('navigation', {
        name: 'Administration navigation',
      }),
    ).toBeInTheDocument()
  })

  it('provides exactly one main landmark', () => {
    renderLayout()

    expect(screen.getAllByRole('main')).toHaveLength(1)
  })

  it('renders page content within the main landmark', () => {
    renderLayout()

    const main = screen.getByRole('main')

    expect(
      within(main).getByRole('heading', {
        name: 'Administration',
      }),
    ).toBeInTheDocument()

    expect(
      within(main).getByText('Manage your events.'),
    ).toBeInTheDocument()
  })

  it('provides dashboard navigation', () => {
    renderLayout()

    expect(
      screen.getByRole('link', { name: 'Overview' }),
    ).toHaveAttribute('href', '/admin')
  })

  it('provides event management navigation', () => {
    renderLayout()

    expect(
      screen.getByRole('link', { name: 'Manage events' }),
    ).toHaveAttribute('href', '/admin/events')
  })

  it('provides navigation back to the customer portal', () => {
    renderLayout()

    expect(
      screen.getByRole('link', { name: 'Customer portal' }),
    ).toHaveAttribute('href', '/events')
  })

  it('marks the dashboard link as active', () => {
    renderLayout({}, '/admin')

    expect(
      screen.getByRole('link', { name: 'Overview' }),
    ).toHaveAttribute('aria-current', 'page')
  })

  it('marks event management as active without activating overview', () => {
    renderLayout({}, '/admin/events')

    expect(
      screen.getByRole('link', { name: 'Manage events' }),
    ).toHaveAttribute('aria-current', 'page')

    expect(
      screen.getByRole('link', { name: 'Overview' }),
    ).not.toHaveAttribute('aria-current', 'page')
  })

  it('keeps event management active on nested routes', () => {
    renderLayout({}, '/admin/events/create')

    expect(
      screen.getByRole('link', { name: 'Manage events' }),
    ).toHaveAttribute('aria-current', 'page')
  })

  it('navigates to the event management page', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AdminLayout>
          <Routes>
            <Route
              path="/admin"
              element={<h1>Dashboard</h1>}
            />
            <Route
              path="/admin/events"
              element={<h1>Event management</h1>}
            />
          </Routes>
        </AdminLayout>
      </MemoryRouter>,
    )

    await user.click(
      screen.getByRole('link', { name: 'Manage events' }),
    )

    expect(
      screen.getByRole('heading', {
        name: 'Event management',
      }),
    ).toBeInTheDocument()
  })

  it('renders sign out when a logout handler is supplied', () => {
    renderLayout({ onLogout: vi.fn() })

    expect(
      screen.getByRole('button', { name: 'Sign out' }),
    ).toBeInTheDocument()
  })

  it('calls the logout handler', async () => {
    const user = userEvent.setup()
    const onLogout = vi.fn()

    renderLayout({ onLogout })

    await user.click(
      screen.getByRole('button', { name: 'Sign out' }),
    )

    expect(onLogout).toHaveBeenCalledTimes(1)
  })

  it('does not render a non-functional logout button', () => {
    renderLayout()

    expect(
      screen.queryByRole('button', { name: 'Sign out' }),
    ).not.toBeInTheDocument()
  })

  it('provides an accessible skip link', () => {
    renderLayout()

    expect(
      screen.getByRole('link', {
        name: 'Skip to main content',
      }),
    ).toHaveAttribute('href', '#admin-main-content')

    expect(screen.getByRole('main')).toHaveAttribute(
      'id',
      'admin-main-content',
    )
  })

  it('moves focus to main content using the skip link', async () => {
    const user = userEvent.setup()

    renderLayout()

    await user.tab()
    await user.keyboard('{Enter}')

    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('provides a collapsed mobile sidebar toggle', () => {
    renderLayout()

    expect(
      screen.getByRole('button', {
        name: 'Open administration menu',
      }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  it('associates the toggle with the sidebar navigation', () => {
    renderLayout()

    const navigation = screen.getByRole('navigation', {
      name: 'Administration navigation',
    })

    expect(navigation.id).not.toBe('')

    expect(
      screen.getByRole('button', {
        name: 'Open administration menu',
      }),
    ).toHaveAttribute('aria-controls', navigation.id)
  })

  it('opens the mobile sidebar', async () => {
    const user = userEvent.setup()

    renderLayout()

    await user.click(
      screen.getByRole('button', {
        name: 'Open administration menu',
      }),
    )

    expect(
      screen.getByRole('button', {
        name: 'Close administration menu',
      }),
    ).toHaveAttribute('aria-expanded', 'true')
  })

  it('closes the mobile sidebar using the toggle', async () => {
    const user = userEvent.setup()

    renderLayout()

    await user.click(
      screen.getByRole('button', {
        name: 'Open administration menu',
      }),
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Close administration menu',
      }),
    )

    expect(
      screen.getByRole('button', {
        name: 'Open administration menu',
      }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes the sidebar when Escape is pressed', async () => {
    const user = userEvent.setup()

    renderLayout()

    await user.click(
      screen.getByRole('button', {
        name: 'Open administration menu',
      }),
    )

    await user.keyboard('{Escape}')

    expect(
      screen.getByRole('button', {
        name: 'Open administration menu',
      }),
    ).toHaveFocus()
  })

  it('closes the sidebar after navigation', async () => {
    const user = userEvent.setup()

    renderLayout()

    await user.click(
      screen.getByRole('button', {
        name: 'Open administration menu',
      }),
    )

    await user.click(
      screen.getByRole('link', { name: 'Manage events' }),
    )

    expect(
      screen.getByRole('button', {
        name: 'Open administration menu',
      }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes the sidebar after signing out', async () => {
    const user = userEvent.setup()
    const onLogout = vi.fn()

    renderLayout({ onLogout })

    await user.click(
      screen.getByRole('button', {
        name: 'Open administration menu',
      }),
    )

    await user.click(
      screen.getByRole('button', { name: 'Sign out' }),
    )

    expect(onLogout).toHaveBeenCalledTimes(1)

    expect(
      screen.getByRole('button', {
        name: 'Open administration menu',
      }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  it('hides the collapsed sidebar on mobile', () => {
    renderLayout()

    expect(
      screen.getByRole('navigation', {
        name: 'Administration navigation',
      }),
    ).toHaveClass('hidden', 'md:flex')
  })

  it('displays the expanded mobile sidebar', async () => {
    const user = userEvent.setup()

    renderLayout()

    await user.click(
      screen.getByRole('button', {
        name: 'Open administration menu',
      }),
    )

    const navigation = screen.getByRole('navigation', {
      name: 'Administration navigation',
    })

    expect(navigation).toHaveClass('flex')
    expect(navigation).not.toHaveClass('hidden')
  })
})
