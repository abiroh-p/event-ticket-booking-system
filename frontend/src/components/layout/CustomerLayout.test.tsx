import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { CustomerLayout } from './CustomerLayout'
import type { CustomerLayoutProps } from './CustomerLayout'

function renderLayout(
  props: Omit<CustomerLayoutProps, 'children'> = {},
) {
  return render(
    <MemoryRouter>
      <CustomerLayout {...props}>
        <h1>Upcoming events</h1>
        <p>Discover your next experience.</p>
      </CustomerLayout>
    </MemoryRouter>,
  )
}

describe('CustomerLayout', () => {
  it('renders the customer header', () => {
    renderLayout()

    expect(screen.getByRole('banner')).toBeInTheDocument()
  })

  it('renders the footer', () => {
    renderLayout()

    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
  })

  it('provides exactly one main landmark', () => {
    renderLayout()

    expect(screen.getAllByRole('main')).toHaveLength(1)
  })

  it('renders page content inside the main landmark', () => {
    renderLayout()

    const main = screen.getByRole('main')

    expect(
      within(main).getByRole('heading', {
        name: 'Upcoming events',
      }),
    ).toBeInTheDocument()

    expect(
      within(main).getByText('Discover your next experience.'),
    ).toBeInTheDocument()
  })

  it('renders the header before the main content', () => {
    renderLayout()

    const header = screen.getByRole('banner')
    const main = screen.getByRole('main')

    expect(
      header.compareDocumentPosition(main) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('renders the footer after the main content', () => {
    renderLayout()

    const main = screen.getByRole('main')
    const footer = screen.getByRole('contentinfo')

    expect(
      main.compareDocumentPosition(footer) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('provides guest navigation by default', () => {
    renderLayout()

    const header = screen.getByRole('banner')

    expect(
      within(header).getByRole('link', { name: 'Sign in' }),
    ).toBeInTheDocument()
  })

  it('forwards authenticated state to the header', () => {
    renderLayout({
      isAuthenticated: true,
    })

    const header = screen.getByRole('banner')

    expect(
      within(header).getByRole('link', {
        name: 'My bookings',
      }),
    ).toBeInTheDocument()

    expect(
      within(header).queryByRole('link', {
        name: 'Sign in',
      }),
    ).not.toBeInTheDocument()
  })

  it('forwards administrator state to the header', () => {
    renderLayout({
      isAuthenticated: true,
      isAdmin: true,
    })

    expect(
      within(screen.getByRole('banner')).getByRole('link', {
        name: 'Admin',
      }),
    ).toBeInTheDocument()
  })

  it('forwards logout interactions', async () => {
    const user = userEvent.setup()
    const onLogout = vi.fn()

    renderLayout({
      isAuthenticated: true,
      onLogout,
    })

    await user.click(
      screen.getByRole('button', { name: 'Sign out' }),
    )

    expect(onLogout).toHaveBeenCalledTimes(1)
  })

  it('provides a skip-to-content link', () => {
    renderLayout()

    expect(
      screen.getByRole('link', {
        name: 'Skip to main content',
      }),
    ).toHaveAttribute('href', '#main-content')

    expect(screen.getByRole('main')).toHaveAttribute(
      'id',
      'main-content',
    )
  })

  it('makes the skip link the first keyboard focus target', async () => {
    const user = userEvent.setup()

    renderLayout()

    await user.tab()

    expect(
      screen.getByRole('link', {
        name: 'Skip to main content',
      }),
    ).toHaveFocus()
  })

  it('moves keyboard focus to main content using the skip link', async () => {
    const user = userEvent.setup()

    renderLayout()

    await user.tab()
    await user.keyboard('{Enter}')

    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('supports a narrow page container', () => {
    renderLayout({
      containerSize: 'narrow',
    })

    expect(
      screen.getByRole('main').firstElementChild,
    ).toHaveClass('max-w-3xl')
  })

  it('uses the standard page container by default', () => {
    renderLayout()

    expect(
      screen.getByRole('main').firstElementChild,
    ).toHaveClass('max-w-7xl')
  })

  it('supports full-width page content', () => {
    renderLayout({
      containerSize: 'full',
    })

    expect(
      screen.getByRole('main').firstElementChild,
    ).toHaveClass('max-w-none')
  })

  it('allows main content to fill the available vertical space', () => {
    renderLayout()

    expect(screen.getByRole('main')).toHaveClass('flex-1')
  })

  it('supports additional content styling', () => {
    renderLayout({
      contentClassName: 'custom-content',
    })

    expect(
      screen.getByRole('main').firstElementChild,
    ).toHaveClass('custom-content')
  })
})
