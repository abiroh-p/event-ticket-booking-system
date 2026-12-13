import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Dialog } from './Dialog'

describe('Dialog', () => {
  it('opens a named modal dialog', () => {
    render(
      <Dialog title="Confirm action" onClose={vi.fn()}>
        Content
      </Dialog>,
    )

    const dialog = screen.getByRole('dialog', {
      name: 'Confirm action',
    })

    expect(dialog).toHaveAttribute('open')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
  })

  it('provides an accessible description', () => {
    render(
      <Dialog
        title="Confirm action"
        description="Review the information."
        onClose={vi.fn()}
      >
        Content
      </Dialog>,
    )

    expect(
      screen.getByRole('dialog'),
    ).toHaveAccessibleDescription(
      'Review the information.',
    )
  })

  it('renders its children', () => {
    render(
      <Dialog title="Dialog" onClose={vi.fn()}>
        Custom content
      </Dialog>,
    )

    expect(
      screen.getByText('Custom content'),
    ).toBeInTheDocument()
  })

  it('notifies the parent when closed', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()

    render(
      <Dialog title="Dialog" onClose={onClose}>
        Content
      </Dialog>,
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Close dialog',
      }),
    )

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('handles the native Escape cancellation event', () => {
    const onClose = vi.fn()

    render(
      <Dialog title="Dialog" onClose={onClose}>
        Content
      </Dialog>,
    )

    fireEvent(
      screen.getByRole('dialog'),
      new Event('cancel', {
        bubbles: true,
        cancelable: true,
      }),
    )

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('disables closing while busy', () => {
    render(
      <Dialog
        title="Dialog"
        onClose={vi.fn()}
        isBusy
      >
        Content
      </Dialog>,
    )

    expect(
      screen.getByRole('button', {
        name: 'Close dialog',
      }),
    ).toBeDisabled()
  })

  it('prevents Escape dismissal while busy', () => {
    const onClose = vi.fn()

    render(
      <Dialog
        title="Dialog"
        onClose={onClose}
        isBusy
      >
        Content
      </Dialog>,
    )

    fireEvent(
      screen.getByRole('dialog'),
      new Event('cancel', {
        bubbles: true,
        cancelable: true,
      }),
    )

    expect(onClose).not.toHaveBeenCalled()
  })

  it('restores focus after unmounting', () => {
    const trigger = document.createElement('button')

    document.body.appendChild(trigger)
    trigger.focus()

    try {
      const { unmount } = render(
        <Dialog title="Dialog" onClose={vi.fn()}>
          Content
        </Dialog>,
      )

      unmount()

      expect(trigger).toHaveFocus()
    } finally {
      trigger.remove()
    }
  })
})
