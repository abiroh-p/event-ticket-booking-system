import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Select } from './Select'

const categories = [
  { value: 'concert', label: 'Concert' },
  { value: 'conference', label: 'Conference' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Theatre' },
  { value: 'other', label: 'Other' },
]

describe('Select', () => {
  it('renders a native select element', () => {
    render(
      <Select label="Category" options={categories} />,
    )

    expect(
      screen.getByRole('combobox'),
    ).toBeInTheDocument()
  })

  it('associates its label with the select', () => {
    render(
      <Select label="Category" options={categories} />,
    )

    expect(
      screen.getByRole('combobox', {
        name: 'Category',
      }),
    ).toBeInTheDocument()
  })

  it('renders all provided options', () => {
    render(
      <Select label="Category" options={categories} />,
    )

    expect(screen.getAllByRole('option')).toHaveLength(5)

    for (const category of categories) {
      expect(
        screen.getByRole('option', {
          name: category.label,
        }),
      ).toHaveValue(category.value)
    }
  })

  it('supports an explicit identifier', () => {
    render(
      <Select
        id="event-category"
        label="Category"
        options={categories}
      />,
    )

    expect(
      screen.getByRole('combobox'),
    ).toHaveAttribute('id', 'event-category')
  })

  it('generates unique identifiers for multiple selects', () => {
    render(
      <>
        <Select label="Category" options={categories} />
        <Select label="Filter" options={categories} />
      </>,
    )

    const selects = screen.getAllByRole('combobox')

    expect(selects[0].id).not.toBe('')
    expect(selects[1].id).not.toBe('')
    expect(selects[0].id).not.toBe(selects[1].id)
  })

  it('renders an empty placeholder selection', () => {
    render(
      <Select
        label="Category"
        options={categories}
        placeholder="Select a category"
      />,
    )

    expect(
      screen.getByRole('option', {
        name: 'Select a category',
      }),
    ).toHaveValue('')

    expect(
      screen.getByRole('combobox'),
    ).toHaveValue('')
  })

  it('allows users to select an option', async () => {
    const user = userEvent.setup()

    render(
      <Select label="Category" options={categories} />,
    )

    const select = screen.getByRole('combobox')

    await user.selectOptions(select, 'sports')

    expect(select).toHaveValue('sports')
  })

  it('calls the change handler after selection', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    render(
      <Select
        label="Category"
        options={categories}
        onChange={onChange}
      />,
    )

    await user.selectOptions(
      screen.getByRole('combobox'),
      'sports',
    )

    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('supports a controlled value', () => {
    const onChange = vi.fn()

    const { rerender } = render(
      <Select
        label="Category"
        options={categories}
        value="sports"
        onChange={onChange}
      />,
    )

    expect(
      screen.getByRole('combobox'),
    ).toHaveValue('sports')

    rerender(
      <Select
        label="Category"
        options={categories}
        value="theatre"
        onChange={onChange}
      />,
    )

    expect(
      screen.getByRole('combobox'),
    ).toHaveValue('theatre')
  })

  it('supports an uncontrolled default value', () => {
    render(
      <Select
        label="Category"
        options={categories}
        defaultValue="conference"
      />,
    )

    expect(
      screen.getByRole('combobox'),
    ).toHaveValue('conference')
  })

  it('supports required selection', () => {
    render(
      <Select
        label="Category"
        options={categories}
        required
      />,
    )

    expect(
      screen.getByRole('combobox'),
    ).toBeRequired()
  })

  it('prevents interaction when disabled', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    render(
      <Select
        label="Category"
        options={categories}
        disabled
        onChange={onChange}
      />,
    )

    const select = screen.getByRole('combobox')

    expect(select).toBeDisabled()

    await user.selectOptions(select, 'sports')

    expect(select).toHaveValue('concert')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('supports disabled options', async () => {
    const user = userEvent.setup()

    render(
      <Select
        label="Category"
        options={[
          { value: 'concert', label: 'Concert' },
          {
            value: 'sports',
            label: 'Sports',
            disabled: true,
          },
        ]}
      />,
    )

    expect(
      screen.getByRole('option', { name: 'Sports' }),
    ).toBeDisabled()

    const select = screen.getByRole('combobox')

    await user.selectOptions(select, 'sports')

    expect(select).toHaveValue('concert')
  })

  it('provides accessible helper text', () => {
    render(
      <Select
        label="Category"
        options={categories}
        helperText="Choose an event category."
      />,
    )

    expect(
      screen.getByRole('combobox'),
    ).toHaveAccessibleDescription(
      'Choose an event category.',
    )
  })

  it('displays accessible validation errors', () => {
    render(
      <Select
        label="Category"
        options={categories}
        error="Please select a category."
      />,
    )

    const select = screen.getByRole('combobox')

    expect(select).toHaveAttribute(
      'aria-invalid',
      'true',
    )

    expect(select).toHaveAccessibleDescription(
      'Please select a category.',
    )

    expect(
      screen.getByText('Please select a category.'),
    ).toBeInTheDocument()
  })

  it('does not mark valid selections as invalid', () => {
    render(
      <Select label="Category" options={categories} />,
    )

    expect(
      screen.getByRole('combobox'),
    ).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('associates helper text and errors together', () => {
    render(
      <Select
        label="Category"
        options={categories}
        helperText="Choose a category."
        error="Category is required."
      />,
    )

    expect(
      screen.getByRole('combobox'),
    ).toHaveAccessibleDescription(
      /Choose a category.*Category is required/,
    )
  })

  it('forwards native attributes and custom classes', () => {
    render(
      <Select
        label="Category"
        options={categories}
        name="category"
        className="custom-select"
        aria-label="Event category"
      />,
    )

    const select = screen.getByRole('combobox', {
      name: 'Event category',
    })

    expect(select).toHaveAttribute('name', 'category')
    expect(select).toHaveClass('custom-select')
  })
})
