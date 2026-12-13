import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { Footer } from './Footer'

function renderFooter() {
  return render(
    <MemoryRouter>
      <Footer />
    </MemoryRouter>,
  )
}

describe('Footer', () => {
  it('renders a semantic footer landmark', () => {
    renderFooter()

    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
  })

  it('renders the Evently brand', () => {
    renderFooter()

    expect(
      screen.getByRole('link', { name: 'Evently home' }),
    ).toHaveAttribute('href', '/')
  })

  it('renders the brand tagline', () => {
    renderFooter()

    expect(
      screen.getByText('Discover. Book. Experience.'),
    ).toBeInTheDocument()
  })

  it('renders the current copyright year', () => {
    renderFooter()

    expect(
      screen.getByText(
        `© ${new Date().getFullYear()} Evently. All rights reserved.`,
      ),
    ).toBeInTheDocument()
  })

  it('provides an accessible footer navigation landmark', () => {
    renderFooter()

    expect(
      screen.getByRole('navigation', {
        name: 'Footer navigation',
      }),
    ).toBeInTheDocument()
  })

  it('provides an events navigation link', () => {
    renderFooter()

    const navigation = screen.getByRole('navigation', {
      name: 'Footer navigation',
    })

    expect(
      within(navigation).getByRole('link', {
        name: 'Explore events',
      }),
    ).toHaveAttribute('href', '/events')
  })

  it('navigates to the events page', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <Footer />

        <Routes>
          <Route path="/" element={<h1>Home</h1>} />
          <Route
            path="/events"
            element={<h1>Upcoming events</h1>}
          />
        </Routes>
      </MemoryRouter>,
    )

    await user.click(
      screen.getByRole('link', { name: 'Explore events' }),
    )

    expect(
      screen.getByRole('heading', {
        name: 'Upcoming events',
      }),
    ).toBeInTheDocument()
  })

  it('does not expose administrator navigation', () => {
    renderFooter()

    expect(
      screen.queryByRole('link', { name: 'Admin' }),
    ).not.toBeInTheDocument()
  })
})
