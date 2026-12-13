import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  MemoryRouter,
  Route,
  Routes,
} from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { Brand } from './Brand'

describe('Brand', () => {
  it('renders the Evently brand name', () => {
    render(
      <MemoryRouter>
        <Brand />
      </MemoryRouter>,
    )

    expect(
      screen.getByText('Evently'),
    ).toBeInTheDocument()
  })

  it('provides an accessible homepage link', () => {
    render(
      <MemoryRouter>
        <Brand />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('link', {
        name: 'Evently home',
      }),
    ).toBeInTheDocument()
  })

  it('links to the application homepage', () => {
    render(
      <MemoryRouter>
        <Brand />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('link'),
    ).toHaveAttribute('href', '/')
  })

  it('navigates to the homepage when activated', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <Brand />

        <Routes>
          <Route
            path="/"
            element={<h1>Homepage</h1>}
          />

          <Route
            path="/bookings"
            element={<h1>My bookings</h1>}
          />
        </Routes>
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', {
        name: 'My bookings',
      }),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('link', {
        name: 'Evently home',
      }),
    )

    expect(
      screen.getByRole('heading', {
        name: 'Homepage',
      }),
    ).toBeInTheDocument()
  })

  it('renders a decorative brand icon', () => {
    const { container } = render(
      <MemoryRouter>
        <Brand />
      </MemoryRouter>,
    )

    const icon = container.querySelector('svg')

    expect(icon).toBeInTheDocument()
    expect(icon).toHaveAttribute(
      'aria-hidden',
      'true',
    )
  })

  it('supports an icon-only presentation', () => {
    render(
      <MemoryRouter>
        <Brand iconOnly />
      </MemoryRouter>,
    )

    expect(
      screen.queryByText('Evently'),
    ).not.toBeInTheDocument()

    expect(
      screen.getByRole('link', {
        name: 'Evently home',
      }),
    ).toBeInTheDocument()
  })

  it('preserves the brand name for the small size', () => {
    render(
      <MemoryRouter>
        <Brand size="sm" />
      </MemoryRouter>,
    )

    expect(
      screen.getByText('Evently'),
    ).toBeInTheDocument()
  })

  it('preserves the brand name for the large size', () => {
    render(
      <MemoryRouter>
        <Brand size="lg" />
      </MemoryRouter>,
    )

    expect(
      screen.getByText('Evently'),
    ).toBeInTheDocument()
  })

  it('supports additional class names', () => {
    render(
      <MemoryRouter>
        <Brand className="custom-brand" />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('link'),
    ).toHaveClass('custom-brand')
  })

  it('supports keyboard navigation', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <Brand />
      </MemoryRouter>,
    )

    await user.tab()

    expect(
      screen.getByRole('link'),
    ).toHaveFocus()
  })
})
