import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CalendarX } from 'lucide-react'
import { describe, expect, it, vi } from 'vitest'

import { EmptyState } from './EmptyState'

describe('EmptyState', () => {
  it('renders the provided title', () => {
    render(
      <EmptyState title="No events found" />,
    )

    expect(
      screen.getByText('No events found'),
    ).toBeInTheDocument()
  })

  it('renders an accessible heading', () => {
    render(
      <EmptyState title="No events found" />,
    )

    expect(
      screen.getByRole('heading', {
        name: 'No events found',
        level: 2,
      }),
    ).toBeInTheDocument()
  })

  it('renders an optional description', () => {
    render(
      <EmptyState
        title="No events found"
        description="Try adjusting your filters."
      />,
    )

    expect(
      screen.getByText(
        'Try adjusting your filters.',
      ),
    ).toBeInTheDocument()
  })

  it('provides an accessible named region', () => {
    render(
      <EmptyState title="No bookings yet" />,
    )

    expect(
      screen.getByRole('region', {
        name: 'No bookings yet',
      }),
    ).toBeInTheDocument()
  })

  it('renders an action when label and handler are provided', () => {
    render(
      <EmptyState
        title="No events found"
        actionLabel="Clear filters"
        onAction={vi.fn()}
      />,
    )

    expect(
      screen.getByRole('button', {
        name: 'Clear filters',
      }),
    ).toBeInTheDocument()
  })

  it('calls the action handler when activated', async () => {
    const user = userEvent.setup()
    const onAction = vi.fn()

    render(
      <EmptyState
        title="No events found"
        actionLabel="Clear filters"
        onAction={onAction}
      />,
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Clear filters',
      }),
    )

    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('does not render an action by default', () => {
    render(
      <EmptyState title="No bookings yet" />,
    )

    expect(
      screen.queryByRole('button'),
    ).not.toBeInTheDocument()
  })

  it('does not render an action without a handler', () => {
    render(
      <EmptyState
        title="No events found"
        actionLabel="Clear filters"
      />,
    )

    expect(
      screen.queryByRole('button'),
    ).not.toBeInTheDocument()
  })

  it('does not render an action without a label', () => {
    render(
      <EmptyState
        title="No events found"
        onAction={vi.fn()}
      />,
    )

    expect(
      screen.queryByRole('button'),
    ).not.toBeInTheDocument()
  })

  it('renders a decorative default icon', () => {
    const { container } = render(
      <EmptyState title="No events found" />,
    )

    const icon = container.querySelector('svg')

    expect(icon).toBeInTheDocument()
    expect(icon).toHaveAttribute(
      'aria-hidden',
      'true',
    )
  })

  it('supports a custom decorative icon', () => {
    const { container } = render(
      <EmptyState
        title="No events found"
        icon={CalendarX}
      />,
    )

    const icon = container.querySelector(
      'svg.lucide-calendar-x',
    )

    expect(icon).toBeInTheDocument()
    expect(icon).toHaveAttribute(
      'aria-hidden',
      'true',
    )
  })

  it('supports additional class names', () => {
    render(
      <EmptyState
        title="No events found"
        className="min-h-96"
      />,
    )

    expect(
      screen.getByRole('region', {
        name: 'No events found',
      }),
    ).toHaveClass('min-h-96')
  })

  it('supports multiple independently named empty states', () => {
    render(
      <>
        <EmptyState title="No events found" />
        <EmptyState title="No bookings yet" />
      </>,
    )

    expect(
      screen.getByRole('region', {
        name: 'No events found',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('region', {
        name: 'No bookings yet',
      }),
    ).toBeInTheDocument()
  })
})
