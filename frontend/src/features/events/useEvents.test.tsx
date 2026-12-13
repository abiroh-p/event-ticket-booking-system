import type { ReactNode } from 'react'

import {
  act,
  renderHook,
  waitFor,
} from '@testing-library/react'

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { AppProviders } from '../../app/AppProviders'
import { createQueryClient } from '../../app/queryClient'

import { AuthContext } from '../auth/AuthContext'
import type { AuthContextValue } from '../auth/AuthContext'

import { eventsApi } from '../../lib/api/events'
import { tokenStorage } from '../../lib/auth/tokenStorage'

import type {
  Event,
  EventSearchParams,
  UserProfile,
} from '../../types/api'

import { eventKeys } from './eventKeys'
import { useEvents, useEventSearch } from './useEvents'

vi.mock('../../lib/api/events', () => ({
  eventsApi: {
    list: vi.fn(),
    search: vi.fn(),
  },
}))

const tokens = {
  access: 'access-token',
  refresh: 'refresh-token',
}

const profile: UserProfile = {
  id: 1,
  email: 'customer@example.com',
  first_name: 'Test',
  last_name: 'Customer',
  is_staff: false,
}

const event: Event = {
  id: 10,
  event_code: 'EVT-001',
  name: 'Technology Conference',
  venue: 'Convention Centre',
  category: 'conference',
  starts_at: '2030-06-15T10:00:00Z',
  ticket_price: '499.99',
  seats_available: 100,
  created_at: '2026-12-13T00:00:00Z',
  updated_at: '2026-12-13T00:00:00Z',
}

const authenticated: AuthContextValue = {
  user: profile,
  isAuthenticated: true,
  isAdmin: false,
  isInitializing: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
}

function setupWrapper(
  overrides: Partial<AuthContextValue> = {},
) {
  const client = createQueryClient()

  const auth = {
    ...authenticated,
    ...overrides,
  }

  function Wrapper({
    children,
  }: {
    children: ReactNode
  }) {
    return (
      <AppProviders client={client}>
        <AuthContext.Provider value={auth}>
          {children}
        </AuthContext.Provider>
      </AppProviders>
    )
  }

  return {
    client,
    wrapper: Wrapper,
  }
}

describe('event query hooks', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    sessionStorage.clear()

    tokenStorage.setTokens(tokens)

    vi.mocked(eventsApi.list).mockResolvedValue([event])
    vi.mocked(eventsApi.search).mockResolvedValue([event])
  })

  describe('useEvents', () => {
    it('does not execute disabled event listings', () => {
      const { wrapper } = setupWrapper()

      const { result } = renderHook(
        () => useEvents(false),
        { wrapper },
      )

      expect(result.current.fetchStatus).toBe('idle')
      expect(eventsApi.list).not.toHaveBeenCalled()
    })

    it('retrieves events using the authenticated access token', async () => {
      const { wrapper } = setupWrapper()

      const { result } = renderHook(
        () => useEvents(),
        { wrapper },
      )

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(eventsApi.list).toHaveBeenCalledExactlyOnceWith(
        tokens.access,
      )

      expect(result.current.data).toEqual([event])
    })

    it('exposes loading state while events are being retrieved', async () => {
      let resolveEvents!: (events: Event[]) => void

      vi.mocked(eventsApi.list).mockImplementation(
        () =>
          new Promise<Event[]>((resolve) => {
            resolveEvents = resolve
          }),
      )

      const { wrapper } = setupWrapper()

      const { result } = renderHook(
        () => useEvents(),
        { wrapper },
      )

      expect(result.current.isLoading).toBe(true)

      await act(async () => {
        resolveEvents([event])
      })

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })
    })

    it('supports empty event collections', async () => {
      vi.mocked(eventsApi.list).mockResolvedValue([])

      const { wrapper } = setupWrapper()

      const { result } = renderHook(
        () => useEvents(),
        { wrapper },
      )

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(result.current.data).toEqual([])
    })

    it('exposes request errors without retrying automatically', async () => {
      const error = new Error('Events unavailable')

      vi.mocked(eventsApi.list).mockRejectedValue(error)

      const { wrapper } = setupWrapper()

      const { result } = renderHook(
        () => useEvents(),
        { wrapper },
      )

      await waitFor(() => {
        expect(result.current.isError).toBe(true)
      })

      expect(result.current.error).toBe(error)
      expect(eventsApi.list).toHaveBeenCalledTimes(1)
    })

    it('does not fetch events for unauthenticated users', () => {
      const { wrapper } = setupWrapper({
        user: null,
        isAuthenticated: false,
      })

      const { result } = renderHook(
        () => useEvents(),
        { wrapper },
      )

      expect(result.current.fetchStatus).toBe('idle')
      expect(eventsApi.list).not.toHaveBeenCalled()
    })

    it('does not fetch events during authentication initialization', () => {
      const { wrapper } = setupWrapper({
        isInitializing: true,
      })

      const { result } = renderHook(
        () => useEvents(),
        { wrapper },
      )

      expect(result.current.fetchStatus).toBe('idle')
      expect(eventsApi.list).not.toHaveBeenCalled()
    })

    it('requires an authenticated user profile', () => {
      const { wrapper } = setupWrapper({
        user: null,
      })

      const { result } = renderHook(
        () => useEvents(),
        { wrapper },
      )

      expect(result.current.fetchStatus).toBe('idle')
      expect(eventsApi.list).not.toHaveBeenCalled()
    })

    it('stores fetched events under the user-specific query key', async () => {
      const { wrapper, client } = setupWrapper()

      const { result } = renderHook(
        () => useEvents(),
        { wrapper },
      )

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(
        client.getQueryData(eventKeys.list(profile.id)),
      ).toEqual([event])
    })

    it('reuses fresh cached events', async () => {
      const { wrapper, client } = setupWrapper()

      client.setQueryData(
        eventKeys.list(profile.id),
        [event],
      )

      const { result } = renderHook(
        () => useEvents(),
        { wrapper },
      )

      expect(result.current.data).toEqual([event])
      expect(result.current.isFetching).toBe(false)
      expect(eventsApi.list).not.toHaveBeenCalled()
    })

    it('does not expose another user cached events', async () => {
      const { wrapper, client } = setupWrapper()

      client.setQueryData(
        eventKeys.list(999),
        [{ ...event, id: 999 }],
      )

      const { result } = renderHook(
        () => useEvents(),
        { wrapper },
      )

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(result.current.data).toEqual([event])
    })

    it('supports manual refetching', async () => {
      const { wrapper, client } = setupWrapper()

      const { result } = renderHook(
        () => {
          const query = useEvents()

          return {
            data: query.data,
            isSuccess: query.isSuccess,
            refetch: query.refetch,
          }
        },
        { wrapper },
      )

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
        expect(result.current.data?.[0].seats_available)
          .toBe(100)
      })

      const updatedEvents = [
        { ...event, seats_available: 90 },
      ]

      vi.mocked(eventsApi.list).mockResolvedValue(
        updatedEvents,
      )

      await act(async () => {
        const response = await result.current.refetch()

        expect(response.data).toEqual(updatedEvents)
      })

      expect(eventsApi.list).toHaveBeenCalledTimes(2)

      expect(
        client.getQueryData(eventKeys.list(profile.id)),
      ).toEqual(updatedEvents)

      await waitFor(() => {
        expect(result.current.data?.[0].seats_available)
          .toBe(90)
      })
    })
  })

  describe('useEventSearch', () => {
    it('requests matching events with supplied filters', async () => {
      const params: EventSearchParams = {
        category: 'conference',
        max_price: '500.00',
      }

      const { wrapper } = setupWrapper()

      const { result } = renderHook(
        () => useEventSearch(params),
        { wrapper },
      )

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(eventsApi.search).toHaveBeenCalledExactlyOnceWith(
        params,
        tokens.access,
      )

      expect(result.current.data).toEqual([event])
    })

    it('supports empty search results', async () => {
      vi.mocked(eventsApi.search).mockResolvedValue([])

      const { wrapper } = setupWrapper()

      const { result } = renderHook(
        () => useEventSearch({ name: 'Unknown' }),
        { wrapper },
      )

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(result.current.data).toEqual([])
    })

    it('does not execute disabled searches', () => {
      const { wrapper } = setupWrapper()

      const { result } = renderHook(
        () => useEventSearch({}, false),
        { wrapper },
      )

      expect(result.current.fetchStatus).toBe('idle')
      expect(eventsApi.search).not.toHaveBeenCalled()
    })

    it('does not execute searches for guests', () => {
      const { wrapper } = setupWrapper({
        user: null,
        isAuthenticated: false,
      })

      const { result } = renderHook(
        () => useEventSearch({}),
        { wrapper },
      )

      expect(result.current.fetchStatus).toBe('idle')
      expect(eventsApi.search).not.toHaveBeenCalled()
    })

    it('does not execute searches during session restoration', () => {
      const { wrapper } = setupWrapper({
        isInitializing: true,
      })

      const { result } = renderHook(
        () => useEventSearch({}),
        { wrapper },
      )

      expect(result.current.fetchStatus).toBe('idle')
      expect(eventsApi.search).not.toHaveBeenCalled()
    })

    it('requires a user profile before searching', () => {
      const { wrapper } = setupWrapper({
        user: null,
      })

      const { result } = renderHook(
        () => useEventSearch({}),
        { wrapper },
      )

      expect(result.current.fetchStatus).toBe('idle')
      expect(eventsApi.search).not.toHaveBeenCalled()
    })

    it('exposes search failures', async () => {
      const error = new Error('Invalid search parameters')

      vi.mocked(eventsApi.search).mockRejectedValue(error)

      const { wrapper } = setupWrapper()

      const { result } = renderHook(
        () => useEventSearch({}),
        { wrapper },
      )

      await waitFor(() => {
        expect(result.current.isError).toBe(true)
      })

      expect(result.current.error).toBe(error)
    })

    it('caches search results separately from event listings', async () => {
      const params = { name: 'Technology' }

      const { wrapper, client } = setupWrapper()

      const { result } = renderHook(
        () => useEventSearch(params),
        { wrapper },
      )

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(
        client.getQueryData(
          eventKeys.search(profile.id, params),
        ),
      ).toEqual([event])

      expect(
        client.getQueryData(eventKeys.list(profile.id)),
      ).toBeUndefined()
    })

    it('fetches new results when search parameters change', async () => {
      const { wrapper } = setupWrapper()

      const { result, rerender } = renderHook(
        ({ params }: { params: EventSearchParams }) =>
          useEventSearch(params),
        {
          wrapper,
          initialProps: {
            params: { name: 'Technology' },
          },
        },
      )

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      vi.mocked(eventsApi.search).mockResolvedValue([])

      rerender({
        params: { name: 'Music' },
      })

      await waitFor(() => {
        expect(result.current.data).toEqual([])
      })

      expect(eventsApi.search).toHaveBeenCalledTimes(2)

      expect(eventsApi.search).toHaveBeenLastCalledWith(
        { name: 'Music' },
        tokens.access,
      )
    })
  })

  it('invalidates both listing and search queries together', async () => {
    const { client } = setupWrapper()

    const listKey = eventKeys.list(profile.id)

    const searchKey = eventKeys.search(profile.id, {
      name: 'Technology',
    })

    client.setQueryData(listKey, [event])
    client.setQueryData(searchKey, [event])

    await client.invalidateQueries({
      queryKey: eventKeys.all,
      refetchType: 'none',
    })

    expect(
      client.getQueryState(listKey)?.isInvalidated,
    ).toBe(true)

    expect(
      client.getQueryState(searchKey)?.isInvalidated,
    ).toBe(true)

    client.clear()
  })
})
