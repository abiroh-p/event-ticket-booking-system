import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { CustomerHeader } from './CustomerHeader'
import type { CustomerHeaderProps } from './CustomerHeader'

function renderHeader(props: CustomerHeaderProps = {}) {
  return render(
    <MemoryRouter>
      <CustomerHeader {...props} />
    </MemoryRouter>,
  )
}

describe('CustomerHeader mobile navigation', () => {
  it('renders an accessible menu toggle', () => {
    renderHeader()

    expect(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    ).toBeInTheDocument()
  })

  it('starts with the mobile menu collapsed', () => {
    renderHeader()

    expect(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  it('associates the toggle with the navigation', () => {
    renderHeader()

    const toggle = screen.getByRole('button', {
      name: 'Open navigation menu',
    })

    const navigation = screen.getByRole('navigation', {
      name: 'Main navigation',
    })

    expect(navigation.id).not.toBe('')
    expect(toggle).toHaveAttribute(
      'aria-controls',
      navigation.id,
    )
  })

  it('opens the mobile navigation', async () => {
    const user = userEvent.setup()

    renderHeader()

    await user.click(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    )

    expect(
      screen.getByRole('button', {
        name: 'Close navigation menu',
      }),
    ).toHaveAttribute('aria-expanded', 'true')
  })

  it('closes the menu when the toggle is activated again', async () => {
    const user = userEvent.setup()

    renderHeader()

    await user.click(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Close navigation menu',
      }),
    )

    expect(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes the menu after selecting a navigation link', async () => {
    const user = userEvent.setup()

    renderHeader()

    await user.click(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    )

    await user.click(
      screen.getByRole('link', {
        name: 'Explore events',
      }),
    )

    expect(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes the menu when Escape is pressed', async () => {
    const user = userEvent.setup()

    renderHeader()

    await user.click(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    )

    await user.keyboard('{Escape}')

    expect(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  it('returns focus to the toggle when Escape is pressed', async () => {
    const user = userEvent.setup()

    renderHeader()

    await user.click(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    )

    await user.tab()

    expect(
      screen.getByRole('link', {
        name: 'Explore events',
      }),
    ).toHaveFocus()

    await user.keyboard('{Escape}')

    expect(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    ).toHaveFocus()
  })

  it('supports keyboard activation of the menu toggle', async () => {
    const user = userEvent.setup()

    renderHeader()

    await user.tab()
    await user.tab()

    expect(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    ).toHaveFocus()

    await user.keyboard('{Enter}')

    expect(
      screen.getByRole('button', {
        name: 'Close navigation menu',
      }),
    ).toHaveAttribute('aria-expanded', 'true')
  })

  it('preserves authenticated navigation in the mobile menu', async () => {
    const user = userEvent.setup()

    renderHeader({
      isAuthenticated: true,
    })

    await user.click(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    )

    expect(
      screen.getByRole('link', {
        name: 'My bookings',
      }),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('link', {
        name: 'Sign in',
      }),
    ).not.toBeInTheDocument()
  })

  it('preserves administrator navigation in the mobile menu', async () => {
    const user = userEvent.setup()

    renderHeader({
      isAuthenticated: true,
      isAdmin: true,
    })

    await user.click(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    )

    expect(
      screen.getByRole('link', {
        name: 'Admin',
      }),
    ).toBeInTheDocument()
  })

  it('closes the mobile menu after signing out', async () => {
    const user = userEvent.setup()
    const onLogout = vi.fn()

    renderHeader({
      isAuthenticated: true,
      onLogout,
    })

    await user.click(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Sign out',
      }),
    )

    expect(onLogout).toHaveBeenCalledTimes(1)

    expect(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  it('hides collapsed navigation on mobile through responsive classes', () => {
    renderHeader()

    expect(
      screen.getByRole('navigation', {
        name: 'Main navigation',
      }),
    ).toHaveClass('hidden', 'md:flex')
  })

  it('displays expanded navigation through responsive classes', async () => {
    const user = userEvent.setup()

    renderHeader()

    await user.click(
      screen.getByRole('button', {
        name: 'Open navigation menu',
      }),
    )

    const navigation = screen.getByRole('navigation', {
      name: 'Main navigation',
    })

    expect(navigation).toHaveClass('flex')
    expect(navigation).not.toHaveClass('hidden')
  })
})
