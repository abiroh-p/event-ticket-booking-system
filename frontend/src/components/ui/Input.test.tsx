import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Input } from './Input'

describe('Input', () => {
  it('renders a native input', () => {
    render(<Input label="Event name" />)

    expect(
      screen.getByRole('textbox'),
    ).toBeInTheDocument()
  })

  it('associates the label with the input', () => {
    render(<Input label="Event name" />)

    expect(
      screen.getByRole('textbox', {
        name: 'Event name',
      }),
    ).toBeInTheDocument()
  })

  it('supports an explicitly supplied identifier', () => {
    render(
      <Input
        id="event-name"
        label="Event name"
      />,
    )

    expect(
      screen.getByRole('textbox'),
    ).toHaveAttribute('id', 'event-name')
  })

  it('generates unique identifiers for multiple inputs', () => {
    render(
      <>
        <Input label="First name" />
        <Input label="Last name" />
      </>,
    )

    const inputs = screen.getAllByRole('textbox')

    expect(inputs[0].id).not.toBe('')
    expect(inputs[1].id).not.toBe('')
    expect(inputs[0].id).not.toBe(inputs[1].id)
  })

  it('forwards native input attributes', () => {
    render(
      <Input
        label="Email address"
        type="email"
        name="email"
        placeholder="you@example.com"
        autoComplete="email"
        required
      />,
    )

    const input = screen.getByRole('textbox')

    expect(input).toHaveAttribute('type', 'email')
    expect(input).toHaveAttribute('name', 'email')
    expect(input).toHaveAttribute(
      'placeholder',
      'you@example.com',
    )
    expect(input).toHaveAttribute(
      'autocomplete',
      'email',
    )
    expect(input).toBeRequired()
  })

  it('supports password inputs', () => {
    render(
      <Input
        label="Password"
        type="password"
      />,
    )

    expect(
      screen.getByLabelText('Password'),
    ).toHaveAttribute('type', 'password')
  })

  it('accepts user input', async () => {
    const user = userEvent.setup()

    render(<Input label="Event name" />)

    const input = screen.getByRole('textbox')

    await user.type(input, 'Music Festival')

    expect(input).toHaveValue('Music Festival')
  })

  it('calls the change handler', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    render(
      <Input
        label="Event name"
        onChange={onChange}
      />,
    )

    await user.type(
      screen.getByRole('textbox'),
      'Music',
    )

    expect(onChange).toHaveBeenCalledTimes(5)
  })

  it('supports controlled values', () => {
    const onChange = vi.fn()

    const { rerender } = render(
      <Input
        label="Event name"
        value="Music Festival"
        onChange={onChange}
      />,
    )

    expect(
      screen.getByRole('textbox'),
    ).toHaveValue('Music Festival')

    rerender(
      <Input
        label="Event name"
        value="Developer Summit"
        onChange={onChange}
      />,
    )

    expect(
      screen.getByRole('textbox'),
    ).toHaveValue('Developer Summit')
  })

  it('prevents editing when disabled', async () => {
    const user = userEvent.setup()

    render(
      <Input
        label="Event code"
        disabled
        defaultValue="CONCERT-001"
      />,
    )

    const input = screen.getByRole('textbox')

    expect(input).toBeDisabled()

    await user.type(input, 'modified')

    expect(input).toHaveValue('CONCERT-001')
  })

  it('renders accessible helper text', () => {
    render(
      <Input
        label="Email address"
        helperText="Use your registered email address."
      />,
    )

    expect(
      screen.getByRole('textbox'),
    ).toHaveAccessibleDescription(
      'Use your registered email address.',
    )
  })

  it('displays validation errors', () => {
    render(
      <Input
        label="Email address"
        error="Enter a valid email address."
      />,
    )

    expect(
      screen.getByText(
        'Enter a valid email address.',
      ),
    ).toBeInTheDocument()
  })

  it('communicates its invalid state accessibly', () => {
    render(
      <Input
        label="Email address"
        error="Enter a valid email address."
      />,
    )

    const input = screen.getByRole('textbox')

    expect(input).toHaveAttribute(
      'aria-invalid',
      'true',
    )

    expect(input).toHaveAccessibleDescription(
      'Enter a valid email address.',
    )
  })

  it('does not mark valid inputs as invalid', () => {
    render(<Input label="Email address" />)

    expect(
      screen.getByRole('textbox'),
    ).not.toHaveAttribute(
      'aria-invalid',
      'true',
    )
  })

  it('associates both helper text and error messages', () => {
    render(
      <Input
        label="Event code"
        helperText="Use a unique code."
        error="This code already exists."
      />,
    )

    expect(
      screen.getByRole('textbox'),
    ).toHaveAccessibleDescription(
      /Use a unique code.*This code already exists/,
    )
  })

  it('supports numeric constraints', () => {
    render(
      <Input
        label="Ticket quantity"
        type="number"
        min={1}
        max={10}
        step={1}
      />,
    )

    const input = screen.getByRole('spinbutton')

    expect(input).toHaveAttribute('min', '1')
    expect(input).toHaveAttribute('max', '10')
    expect(input).toHaveAttribute('step', '1')
  })

  it('supports additional class names', () => {
    render(
      <Input
        label="Event name"
        className="custom-input"
      />,
    )

    expect(
      screen.getByRole('textbox'),
    ).toHaveClass('custom-input')
  })
})
