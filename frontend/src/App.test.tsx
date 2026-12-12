import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import App from './App'

describe('Application foundation', () => {
  it('renders the application heading', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Event Ticket Booking System',
      }),
    ).toBeInTheDocument()
  })

  it('provides an accessible main content landmark', () => {
    render(<App />)

    expect(screen.getByRole('main')).toBeInTheDocument()
  })

  it('describes the application purpose', () => {
    render(<App />)

    expect(
      screen.getByText(
        'Discover events, book tickets, and manage your bookings.',
      ),
    ).toBeInTheDocument()
  })

  it('does not render the default Vite counter', () => {
    render(<App />)

    expect(
      screen.queryByRole('button', {
        name: /count is/i,
      }),
    ).not.toBeInTheDocument()
  })
})
