import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppProviders } from '../../app/AppProviders'
import { createQueryClient } from '../../app/queryClient'

import { bookingsApi } from '../../lib/api/bookings'
import { tokenStorage } from '../../lib/auth/tokenStorage'

import { makeEvent } from '../../test/fixtures/events'

import type {
  Booking,
  Event,
} from '../../types/api'

import { BookingDialog } from './BookingDialog'

vi.mock('../../lib/api/bookings', () => ({
  bookingsApi: {
    book: vi.fn(),
  },
}))

const now = Date.parse('2030-01-01T00:00:00Z')

const booking: Booking = {
  id: 42,
  user: 5,
  event: 10,
  tickets: 2,
  unit_price: '499.99',
  total_price: '999.98',
  status: 'confirmed',
  booked_at: '2030-01-01T00:00:00Z',
  cancelled_at: null,
}

function setup(event: Event = makeEvent()) {
  const client = createQueryClient()
  const onClose = vi.fn()

  render(
    <AppProviders client={client}>
      <BookingDialog
        event={event}
        now={now}
        onClose={onClose}
      />
    </AppProviders>,
  )

  return {
    user: userEvent.setup(),
    onClose,
  }
}

function quantityField() {
  return screen.getByLabelText(
    /^Number of tickets\s*\*?$/i,
  )
}

function confirmButton() {
  return screen.getByRole('button', {
    name: 'Confirm booking',
  })
}

function setQuantity(value: string) {
  fireEvent.change(quantityField(), {
    target: { value },
  })
}

function httpError(status: number, data: unknown) {
  return new AxiosError(
    `HTTP ${status}`,
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      status,
      data,
      statusText: '',
      headers: new AxiosHeaders(),
      config: {
        headers: new AxiosHeaders(),
      },
    },
  )
}

describe('BookingDialog', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    sessionStorage.clear()

    tokenStorage.setTokens({
      access: 'access-token',
      refresh: 'refresh-token',
    })

    vi.mocked(bookingsApi.book).mockResolvedValue(booking)
  })

  it('displays selected event information', () => {
    setup()

    const dialog = screen.getByRole('dialog', {
      name: 'Book tickets',
    })

    expect(
      within(dialog).getByText('Technology Conference'),
    ).toBeInTheDocument()

    expect(
      within(dialog).getByText('Convention Centre'),
    ).toBeInTheDocument()
  })

  it('starts with one ticket', () => {
    setup()

    expect(quantityField()).toHaveValue(1)
  })

  it('displays available inventory', () => {
    setup()

    expect(
      screen.getByText('100 seats available'),
    ).toBeInTheDocument()
  })

  it('updates the estimated total when quantity changes', () => {
    setup()

    setQuantity('3')

    expect(
      screen.getByText('₹1,499.97'),
    ).toBeInTheDocument()
  })

  it.each(['0', '-1', '1.5', ''])(
    'prevents invalid quantity %s',
    (quantity) => {
      setup()
      setQuantity(quantity)

      expect(confirmButton()).toBeDisabled()
      expect(bookingsApi.book).not.toHaveBeenCalled()
    },
  )

  it('prevents quantities exceeding available seats', () => {
    setup(makeEvent({ seats_available: 5 }))

    setQuantity('6')

    expect(
      screen.getByText('Only 5 seats are available.'),
    ).toBeInTheDocument()

    expect(confirmButton()).toBeDisabled()
  })

  it('prevents booking sold-out events', () => {
    setup(makeEvent({ seats_available: 0 }))

    expect(
      screen.getByText('This event is sold out.'),
    ).toBeInTheDocument()

    expect(confirmButton()).toBeDisabled()
  })

  it('prevents booking past events', () => {
    setup(makeEvent({
      starts_at: '2000-01-01T00:00:00Z',
    }))

    expect(confirmButton()).toBeDisabled()
  })

  it('submits the selected ticket quantity', async () => {
    const { user } = setup()

    setQuantity('2')
    await user.click(confirmButton())

    expect(
      await screen.findByRole('heading', {
        name: 'Booking confirmed',
      }),
    ).toBeInTheDocument()

    expect(bookingsApi.book).toHaveBeenCalledExactlyOnceWith(
      10,
      { tickets: 2 },
      'access-token',
    )
  })

  it('displays the booking reference', async () => {
    const { user } = setup()

    setQuantity('2')
    await user.click(confirmButton())

    expect(
      await screen.findByText('#42'),
    ).toBeInTheDocument()
  })

  it('uses the server total in confirmation', async () => {
    vi.mocked(bookingsApi.book).mockResolvedValue({
      ...booking,
      total_price: '899.98',
    })

    const { user } = setup()

    setQuantity('2')
    await user.click(confirmButton())

    expect(
      await screen.findByText('₹899.98'),
    ).toBeInTheDocument()
  })

  it('closes without submitting when cancelled', async () => {
    const { user, onClose } = setup()

    await user.click(
      screen.getByRole('button', { name: 'Cancel' }),
    )

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(bookingsApi.book).not.toHaveBeenCalled()
  })

  it('closes the successful confirmation', async () => {
    const { user, onClose } = setup()

    await user.click(confirmButton())

    await user.click(
      await screen.findByRole('button', { name: 'Done' }),
    )

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('prevents duplicate submissions while booking', async () => {
    let resolveBooking!: (value: Booking) => void

    vi.mocked(bookingsApi.book).mockImplementation(
      () => new Promise<Booking>((resolve) => {
        resolveBooking = resolve
      }),
    )

    const { user } = setup()

    setQuantity('2')
    await user.click(confirmButton())

    const pendingButton = await screen.findByRole(
      'button',
      { name: 'Booking...' },
    )

    expect(pendingButton).toBeDisabled()
    expect(quantityField()).toBeDisabled()

    expect(
      screen.getByRole('button', { name: 'Cancel' }),
    ).toBeDisabled()

    await user.click(pendingButton)

    expect(bookingsApi.book).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveBooking(booking)
    })

    expect(
      await screen.findByRole('heading', {
        name: 'Booking confirmed',
      }),
    ).toBeInTheDocument()
  })

  it('displays backend ticket validation errors', async () => {
    vi.mocked(bookingsApi.book).mockRejectedValue(
      httpError(400, {
        tickets: ['Not enough tickets available.'],
      }),
    )

    const { user } = setup()

    await user.click(confirmButton())

    expect(
      await screen.findByText(
        'Not enough tickets available.',
      ),
    ).toBeInTheDocument()
  })

  it('displays backend business rule errors', async () => {
    vi.mocked(bookingsApi.book).mockRejectedValue(
      httpError(400, {
        detail: 'This event is no longer bookable.',
      }),
    )

    const { user } = setup()

    await user.click(confirmButton())

    expect(
      await screen.findByText(
        'This event is no longer bookable.',
      ),
    ).toBeInTheDocument()
  })

  it('allows retry after a definitive validation failure', async () => {
    vi.mocked(bookingsApi.book).mockRejectedValueOnce(
      httpError(400, {
        tickets: ['Choose fewer tickets.'],
      }),
    )

    const { user } = setup()

    setQuantity('3')
    await user.click(confirmButton())

    await screen.findByText('Choose fewer tickets.')

    setQuantity('2')
    await user.click(confirmButton())

    expect(
      await screen.findByRole('heading', {
        name: 'Booking confirmed',
      }),
    ).toBeInTheDocument()

    expect(bookingsApi.book).toHaveBeenCalledTimes(2)
  })

  it('does not encourage retry after an ambiguous network failure', async () => {
    vi.mocked(bookingsApi.book).mockRejectedValue(
      new AxiosError('Network error', 'ERR_NETWORK'),
    )

    const { user } = setup()

    await user.click(confirmButton())

    expect(
      await screen.findByText(
        /The booking outcome could not be confirmed/,
      ),
    ).toBeInTheDocument()

    expect(confirmButton()).toBeDisabled()
    expect(bookingsApi.book).toHaveBeenCalledTimes(1)
  })

  it('does not expose internal server error details', async () => {
    vi.mocked(bookingsApi.book).mockRejectedValue(
      httpError(500, {
        detail: 'Internal database information',
      }),
    )

    const { user } = setup()

    await user.click(confirmButton())

    expect(
      await screen.findByText(
        /The booking outcome could not be confirmed/,
      ),
    ).toBeInTheDocument()

    expect(
      screen.queryByText('Internal database information'),
    ).not.toBeInTheDocument()
  })
})
