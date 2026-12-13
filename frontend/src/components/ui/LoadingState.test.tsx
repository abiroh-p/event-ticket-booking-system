import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { LoadingState } from './LoadingState'

describe('LoadingState', () => {
  it('renders a default loading message', () => {
    render(<LoadingState />)

    expect(
      screen.getByText('Loading...'),
    ).toBeInTheDocument()
  })

  it('supports a contextual loading message', () => {
    render(
      <LoadingState message="Loading events..." />,
    )

    expect(
      screen.getByText('Loading events...'),
    ).toBeInTheDocument()
  })

  it('renders an optional description', () => {
    render(
      <LoadingState
        message="Loading events..."
        description="Retrieving available events."
      />,
    )

    expect(
      screen.getByText('Retrieving available events.'),
    ).toBeInTheDocument()
  })

  it('provides an accessible status region', () => {
    render(
      <LoadingState message="Loading bookings..." />,
    )

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent('Loading bookings...')
  })

  it('communicates that the region is busy', () => {
    render(<LoadingState />)

    expect(
      screen.getByRole('status'),
    ).toHaveAttribute('aria-busy', 'true')
  })

  it('includes the description inside the status region', () => {
    render(
      <LoadingState
        description="Retrieving your bookings."
      />,
    )

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent('Retrieving your bookings.')
  })

  it('supports additional class names', () => {
    render(
      <LoadingState className="min-h-64" />,
    )

    expect(
      screen.getByRole('status'),
    ).toHaveClass('min-h-64')
  })

  it('does not expose decorative loading graphics as images', () => {
    render(<LoadingState />)

    expect(
      screen.queryByRole('img'),
    ).not.toBeInTheDocument()
  })
})
