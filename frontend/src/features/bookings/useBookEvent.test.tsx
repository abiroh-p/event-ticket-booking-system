import type { ReactNode } from 'react'

import {
  act,
  renderHook,
} from '@testing-library/react'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppProviders } from '../../app/AppProviders'
import { createQueryClient } from '../../app/queryClient'

import { bookingsApi } from '../../lib/api/bookings'
import { tokenStorage } from '../../lib/auth/tokenStorage'

import type { Booking } from '../../types/api'

import { eventKeys } from '../events/eventKeys'
import { bookingKeys } from './bookingKeys'
import { useBookEvent } from './useBookEvent'

vi.mock('../../lib/api/bookings', () => ({
  bookingsApi: {
    book: vi.fn(),
  },
}))

const booking: Booking = {
  id: 1,
  user: 5,
  event: 10,
  tickets: 2,
  unit_price: '499.99',
  total_price: '999.98',
  status: 'confirmed',
  booked_at: '2030-01-01T00:00:00Z',
  cancelled_at: null,
}

function setup() {
  const client = createQueryClient()

  function Wrapper({
    children,
  }: {
    children: ReactNode
  }) {
    return (
      <AppProviders client={client}>
        {children}
      </AppProviders>
    )
  }

  return {
    client,
    wrapper: Wrapper,
  }
}

describe('useBookEvent', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    sessionStorage.clear()

    tokenStorage.setTokens({
      access: 'access-token',
      refresh: 'refresh-token',
    })

    vi.mocked(bookingsApi.book).mockResolvedValue(booking)
  })

  it('submits authenticated booking requests', async () => {
    const { wrapper } = setup()

    const { result } = renderHook(
      () => useBookEvent(),
      { wrapper },
    )

    await act(async () => {
      expect(
        await result.current.mutateAsync({
          eventId: 10,
          tickets: 2,
        }),
      ).toEqual(booking)
    })

    expect(bookingsApi.book).toHaveBeenCalledExactlyOnceWith(
      10,
      { tickets: 2 },
      'access-token',
    )
  })

  it('invalidates event listings and searches', async () => {
    const { client, wrapper } = setup()

    const listKey = eventKeys.list(5)
    const searchKey = eventKeys.search(5, {
      name: 'Music',
    })

    client.setQueryData(listKey, [])
    client.setQueryData(searchKey, [])

    const { result } = renderHook(
      () => useBookEvent(),
      { wrapper },
    )

    await act(async () => {
      await result.current.mutateAsync({
        eventId: 10,
        tickets: 2,
      })
    })

    expect(
      client.getQueryState(listKey)?.isInvalidated,
    ).toBe(true)

    expect(
      client.getQueryState(searchKey)?.isInvalidated,
    ).toBe(true)
  })

  it('invalidates personal booking history', async () => {
    const { client, wrapper } = setup()

    const key = bookingKeys.mine(5)

    client.setQueryData(key, [])

    const { result } = renderHook(
      () => useBookEvent(),
      { wrapper },
    )

    await act(async () => {
      await result.current.mutateAsync({
        eventId: 10,
        tickets: 2,
      })
    })

    expect(
      client.getQueryState(key)?.isInvalidated,
    ).toBe(true)
  })

  it('does not retry failed booking mutations', async () => {
    const error = new Error('Booking failed')

    vi.mocked(bookingsApi.book).mockRejectedValue(error)

    const { wrapper } = setup()

    const { result } = renderHook(
      () => useBookEvent(),
      { wrapper },
    )

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          eventId: 10,
          tickets: 2,
        }),
      ).rejects.toBe(error)
    })

    expect(bookingsApi.book).toHaveBeenCalledTimes(1)
  })

  it('refreshes stale inventory after booking failure', async () => {
    vi.mocked(bookingsApi.book).mockRejectedValue(
      new Error('Insufficient inventory'),
    )

    const { wrapper, client } = setup()
    const key = eventKeys.list(5)

    client.setQueryData(key, [])

    const { result } = renderHook(
      () => useBookEvent(),
      { wrapper },
    )

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          eventId: 10,
          tickets: 2,
        }),
      ).rejects.toThrow('Insufficient inventory')
    })

    expect(
      client.getQueryState(key)?.isInvalidated,
    ).toBe(true)
  })

  it('rejects booking requests without a session', async () => {
    tokenStorage.clearTokens()

    const { wrapper } = setup()

    const { result } = renderHook(
      () => useBookEvent(),
      { wrapper },
    )

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          eventId: 10,
          tickets: 2,
        }),
      ).rejects.toThrow('Your session has expired.')
    })

    expect(bookingsApi.book).not.toHaveBeenCalled()
  })
})
