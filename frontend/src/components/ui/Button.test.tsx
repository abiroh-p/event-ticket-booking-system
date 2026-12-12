import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Button } from './Button'

describe('Button', () => {
  it('renders an accessible native button', () => {
    render(<Button>Book tickets</Button>)

    expect(
      screen.getByRole('button', { name: 'Book tickets' }),
    ).toBeInTheDocument()
  })

  it('calls the click handler when activated', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()

    render(
      <Button onClick={onClick}>
        Book tickets
      </Button>,
    )

    await user.click(
      screen.getByRole('button', { name: 'Book tickets' }),
    )

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('prevents interaction when disabled', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()

    render(
      <Button disabled onClick={onClick}>
        Sold out
      </Button>,
    )

    const button = screen.getByRole('button', {
      name: 'Sold out',
    })

    expect(button).toBeDisabled()

    await user.click(button)

    expect(onClick).not.toHaveBeenCalled()
  })

  it('prevents interaction while loading', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()

    render(
      <Button isLoading onClick={onClick}>
        Book tickets
      </Button>,
    )

    const button = screen.getByRole('button', {
      name: 'Book tickets',
    })

    expect(button).toBeDisabled()

    await user.click(button)

    expect(onClick).not.toHaveBeenCalled()
  })

  it('communicates its loading state to assistive technology', () => {
    render(
      <Button isLoading>
        Book tickets
      </Button>,
    )

    expect(
      screen.getByRole('button', { name: 'Book tickets' }),
    ).toHaveAttribute('aria-busy', 'true')
  })

  it('does not report a busy state when not loading', () => {
    render(<Button>Book tickets</Button>)

    expect(
      screen.getByRole('button'),
    ).not.toHaveAttribute('aria-busy', 'true')
  })

  it('defaults to type button instead of submit', () => {
    render(<Button>Cancel</Button>)

    expect(
      screen.getByRole('button'),
    ).toHaveAttribute('type', 'button')
  })

  it('supports an explicit submit type', () => {
    render(
      <Button type="submit">
        Create account
      </Button>,
    )

    expect(
      screen.getByRole('button'),
    ).toHaveAttribute('type', 'submit')
  })

  it('does not accidentally submit a parent form', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn((event: React.FormEvent) => {
      event.preventDefault()
    })

    render(
      <form onSubmit={onSubmit}>
        <Button>Cancel</Button>
      </form>,
    )

    await user.click(
      screen.getByRole('button', { name: 'Cancel' }),
    )

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits a parent form when configured as submit', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn((event: React.FormEvent) => {
      event.preventDefault()
    })

    render(
      <form onSubmit={onSubmit}>
        <Button type="submit">Register</Button>
      </form>,
    )

    await user.click(
      screen.getByRole('button', { name: 'Register' }),
    )

    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('forwards accessible native attributes', () => {
    render(
      <Button aria-label="Delete music festival">
        Delete
      </Button>,
    )

    expect(
      screen.getByRole('button', {
        name: 'Delete music festival',
      }),
    ).toBeInTheDocument()
  })

  it('supports additional class names', () => {
    render(
      <Button className="w-full">
        Continue
      </Button>,
    )

    expect(
      screen.getByRole('button'),
    ).toHaveClass('w-full')
  })

  it('supports keyboard activation', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()

    render(
      <Button onClick={onClick}>
        Continue
      </Button>,
    )

    await user.tab()

    expect(
      screen.getByRole('button'),
    ).toHaveFocus()

    await user.keyboard('{Enter}')

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('does not accept keyboard focus when disabled', async () => {
    const user = userEvent.setup()

    render(<Button disabled>Sold out</Button>)

    await user.tab()

    expect(
      screen.getByRole('button'),
    ).not.toHaveFocus()
  })
})
