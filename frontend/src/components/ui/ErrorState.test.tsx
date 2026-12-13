import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ErrorState } from './ErrorState'

describe('ErrorState', () => {
  it('renders a default error title', () => {
    render(<ErrorState />)

    expect(
      screen.getByText('Something went wrong'),
    ).toBeInTheDocument()
  })

  it('supports a custom error title', () => {
    render(
      <ErrorState title="Unable to load events" />,
    )

    expect(
      screen.getByText('Unable to load events'),
    ).toBeInTheDocument()
  })

  it('renders an accessible error heading', () => {
    render(<ErrorState />)

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Something went wrong',
      }),
    ).toBeInTheDocument()
  })

  it('renders a default error description', () => {
    render(<ErrorState />)

    expect(
      screen.getByText('Please try again later.'),
    ).toBeInTheDocument()
  })

  it('supports a contextual error description', () => {
    render(
      <ErrorState
        description="Unable to connect to the server."
      />,
    )

    expect(
      screen.getByText(
        'Unable to connect to the server.',
      ),
    ).toBeInTheDocument()
  })

  it('communicates error messages through an alert region', () => {
    render(
      <ErrorState
        title="Unable to load events"
        description="Please check your connection."
      />,
    )

    const alert = screen.getByRole('alert')

    expect(alert).toHaveTextContent(
      'Unable to load events',
    )

    expect(alert).toHaveTextContent(
      'Please check your connection.',
    )
  })

  it('does not render retry when no handler is supplied', () => {
    render(<ErrorState />)

    expect(
      screen.queryByRole('button'),
    ).not.toBeInTheDocument()
  })

  it('renders a retry button when a handler is provided', () => {
    render(
      <ErrorState onRetry={vi.fn()} />,
    )

    expect(
      screen.getByRole('button', {
        name: 'Try again',
      }),
    ).toBeInTheDocument()
  })

  it('supports a custom retry label', () => {
    render(
      <ErrorState
        onRetry={vi.fn()}
        retryLabel="Reload events"
      />,
    )

    expect(
      screen.getByRole('button', {
        name: 'Reload events',
      }),
    ).toBeInTheDocument()
  })

  it('calls the retry handler when activated', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()

    render(
      <ErrorState onRetry={onRetry} />,
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Try again',
      }),
    )

    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('prevents repeated retries while retrying', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()

    render(
      <ErrorState
        onRetry={onRetry}
        isRetrying
      />,
    )

    const button = screen.getByRole('button', {
      name: 'Try again',
    })

    expect(button).toBeDisabled()

    await user.click(button)

    expect(onRetry).not.toHaveBeenCalled()
  })

  it('communicates the retry loading state', () => {
    render(
      <ErrorState
        onRetry={vi.fn()}
        isRetrying
      />,
    )

    expect(
      screen.getByRole('button', {
        name: 'Try again',
      }),
    ).toHaveAttribute('aria-busy', 'true')
  })

  it('enables retry again after loading completes', () => {
    const onRetry = vi.fn()

    const { rerender } = render(
      <ErrorState
        onRetry={onRetry}
        isRetrying
      />,
    )

    expect(
      screen.getByRole('button'),
    ).toBeDisabled()

    rerender(
      <ErrorState
        onRetry={onRetry}
        isRetrying={false}
      />,
    )

    expect(
      screen.getByRole('button'),
    ).toBeEnabled()
  })

  it('renders a decorative error icon', () => {
    const { container } = render(<ErrorState />)

    const icon = container.querySelector('svg')

    expect(icon).toBeInTheDocument()
    expect(icon).toHaveAttribute(
      'aria-hidden',
      'true',
    )
  })

  it('supports additional class names', () => {
    const { container } = render(
      <ErrorState className="min-h-96" />,
    )

    expect(
      container.firstElementChild,
    ).toHaveClass('min-h-96')
  })

  it('does not place interactive retry controls inside the alert', () => {
    render(
      <ErrorState onRetry={vi.fn()} />,
    )

    const alert = screen.getByRole('alert')
    const retry = screen.getByRole('button')

    expect(alert).not.toContainElement(retry)
  })
})
