import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { EventFilters } from './EventFilters'

function setup() {
  const onApply = vi.fn()
  const onReset = vi.fn()

  render(
    <EventFilters
      onApply={onApply}
      onReset={onReset}
    />,
  )

  return {
    onApply,
    onReset,
    user: userEvent.setup(),
  }
}

function applyButton() {
  return screen.getByRole('button', {
    name: 'Apply filters',
  })
}

describe('EventFilters', () => {
  it('renders all seven filter fields', () => {
    setup()

    for (const label of [
      'Event name',
      'Venue',
      'Category',
      'Start date',
      'End date',
      'Minimum price',
      'Maximum price',
    ]) {
      expect(
        screen.getByLabelText(label),
      ).toBeInTheDocument()
    }
  })

  it('starts with an empty category selection', () => {
    setup()

    expect(
      screen.getByLabelText('Category'),
    ).toHaveValue('')
  })

  it('does not search automatically while typing', async () => {
    const { user, onApply } = setup()

    await user.type(
      screen.getByLabelText('Event name'),
      'Technology',
    )

    expect(onApply).not.toHaveBeenCalled()
  })

  it('submits combined name, venue and category filters', async () => {
    const { user, onApply } = setup()

    await user.type(
      screen.getByLabelText('Event name'),
      'Technology',
    )

    await user.type(
      screen.getByLabelText('Venue'),
      'City Hall',
    )

    await user.selectOptions(
      screen.getByLabelText('Category'),
      'conference',
    )

    await user.click(applyButton())

    expect(onApply).toHaveBeenCalledExactlyOnceWith({
      name: 'Technology',
      venue: 'City Hall',
      category: 'conference',
    })
  })

  it('submits decimal price ranges', async () => {
    const { user, onApply } = setup()

    await user.type(
      screen.getByLabelText('Minimum price'),
      '100.25',
    )

    await user.type(
      screen.getByLabelText('Maximum price'),
      '500.99',
    )

    await user.click(applyButton())

    expect(onApply).toHaveBeenCalledWith({
      min_price: '100.25',
      max_price: '500.99',
    })
  })

  it('submits inclusive date ranges', async () => {
    const { user, onApply } = setup()

    fireEvent.change(
      screen.getByLabelText('Start date'),
      { target: { value: '2030-06-15' } },
    )

    fireEvent.change(
      screen.getByLabelText('End date'),
      { target: { value: '2030-06-20' } },
    )

    await user.click(applyButton())

    expect(onApply).toHaveBeenCalledWith({
      date_from: new Date(
        2030, 5, 15, 0, 0, 0, 0,
      ).toISOString(),

      date_to: new Date(
        2030, 5, 20, 23, 59, 59, 999,
      ).toISOString(),
    })
  })

  it('rejects reversed price ranges', async () => {
    const { user, onApply } = setup()

    await user.type(
      screen.getByLabelText('Minimum price'),
      '500',
    )

    await user.type(
      screen.getByLabelText('Maximum price'),
      '100',
    )

    await user.click(applyButton())

    expect(
      screen.getByText(
        'Maximum price must be at least the minimum price.',
      ),
    ).toBeInTheDocument()

    expect(onApply).not.toHaveBeenCalled()
  })

  it('rejects negative price values', async () => {
    const { user, onApply } = setup()

    await user.type(
      screen.getByLabelText('Minimum price'),
      '-10',
    )

    await user.click(applyButton())

    expect(
      screen.getByText(
        'Enter a valid non-negative price.',
      ),
    ).toBeInTheDocument()

    expect(onApply).not.toHaveBeenCalled()
  })

  it('rejects reversed date ranges', async () => {
    const { user, onApply } = setup()

    fireEvent.change(
      screen.getByLabelText('Start date'),
      { target: { value: '2030-06-20' } },
    )

    fireEvent.change(
      screen.getByLabelText('End date'),
      { target: { value: '2030-06-10' } },
    )

    await user.click(applyButton())

    expect(
      screen.getByText(
        'End date must be on or after the start date.',
      ),
    ).toBeInTheDocument()

    expect(onApply).not.toHaveBeenCalled()
  })

  it('clears validation errors when filters are edited', async () => {
    const { user } = setup()

    const minimum = screen.getByLabelText('Minimum price')

    await user.type(minimum, '-10')
    await user.click(applyButton())

    expect(
      screen.getByRole('alert'),
    ).toBeInTheDocument()

    await user.clear(minimum)

    expect(
      screen.queryByRole('alert'),
    ).not.toBeInTheDocument()
  })

  it('resets filter fields and notifies the parent', async () => {
    const { user, onReset } = setup()

    await user.type(
      screen.getByLabelText('Event name'),
      'Music',
    )

    await user.selectOptions(
      screen.getByLabelText('Category'),
      'concert',
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Reset filters',
      }),
    )

    expect(
      screen.getByLabelText('Event name'),
    ).toHaveValue('')

    expect(
      screen.getByLabelText('Category'),
    ).toHaveValue('')

    expect(onReset).toHaveBeenCalledTimes(1)
  })

  it('submits empty parameters when no filters are selected', async () => {
    const { user, onApply } = setup()

    await user.click(applyButton())

    expect(onApply).toHaveBeenCalledExactlyOnceWith({})
  })
})
