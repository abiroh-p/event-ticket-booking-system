import type { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { AppProviders } from '../../app/AppProviders'
import { createQueryClient } from '../../app/queryClient'

import { eventsApi } from '../../lib/api/events'
import { tokenStorage } from '../../lib/auth/tokenStorage'

import { eventKeys } from '../events/eventKeys'
import { bookingKeys } from '../bookings/bookingKeys'

import { useAdminEvents } from './useAdminEvents'

vi.mock('../../lib/api/events', () => ({
  eventsApi: {
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    addSeats: vi.fn(),
  },
}))

describe('administrator session isolation', () => {
  it('does not invalidate caches after an expired-session mutation', async () => {
    tokenStorage.clearTokens()

    const client = createQueryClient()

    const eventKey = eventKeys.list(1)
    const bookingKey = bookingKeys.mine(1)

    client.setQueryData(eventKey, [])
    client.setQueryData(bookingKey, [])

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

    const { result, unmount } = renderHook(
      () => useAdminEvents(),
      { wrapper: Wrapper },
    )

    await act(async () => {
      await expect(
        result.current.addSeats.mutateAsync({
          id: 10,
          seats: 5,
        }),
      ).rejects.toThrow('Your session has expired.')
    })

    expect(eventsApi.addSeats).not.toHaveBeenCalled()

    expect(
      client.getQueryState(eventKey)?.isInvalidated,
    ).toBe(false)

    expect(
      client.getQueryState(bookingKey)?.isInvalidated,
    ).toBe(false)

    unmount()
    client.clear()
  })
})
