import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

import {
  createQueryClient,
  queryClient,
} from './queryClient'

describe('createQueryClient', () => {
  it('creates a QueryClient instance', () => {
    expect(createQueryClient()).toBeInstanceOf(QueryClient)
  })

  it('creates independent client instances', () => {
    expect(createQueryClient()).not.toBe(
      createQueryClient(),
    )
  })

  it('configures query freshness', () => {
    expect(
      createQueryClient().getDefaultOptions().queries?.staleTime,
    ).toBe(30_000)
  })

  it('configures cache garbage collection', () => {
    expect(
      createQueryClient().getDefaultOptions().queries?.gcTime,
    ).toBe(300_000)
  })

  it('disables automatic query retries', () => {
    expect(
      createQueryClient().getDefaultOptions().queries?.retry,
    ).toBe(false)
  })

  it('disables automatic mutation retries', () => {
    expect(
      createQueryClient().getDefaultOptions().mutations?.retry,
    ).toBe(false)
  })

  it('disables automatic window-focus refetching', () => {
    expect(
      createQueryClient().getDefaultOptions()
        .queries?.refetchOnWindowFocus,
    ).toBe(false)
  })

  it('enables refetching after reconnection', () => {
    expect(
      createQueryClient().getDefaultOptions()
        .queries?.refetchOnReconnect,
    ).toBe(true)
  })

  it('exports the shared application query client', () => {
    expect(queryClient).toBeInstanceOf(QueryClient)
  })

  it('isolates cached data between instances', () => {
    const first = createQueryClient()
    const second = createQueryClient()

    first.setQueryData(['events'], [{ id: 1 }])

    expect(second.getQueryData(['events'])).toBeUndefined()

    first.clear()
    second.clear()
  })

  it('reuses fresh cached query data', async () => {
    const client = createQueryClient()
    const queryFn = vi.fn().mockResolvedValue([{ id: 1 }])

    try {
      await client.fetchQuery({
        queryKey: ['events'],
        queryFn,
      })

      await client.fetchQuery({
        queryKey: ['events'],
        queryFn,
      })

      expect(queryFn).toHaveBeenCalledTimes(1)
    } finally {
      client.clear()
    }
  })

  it('does not retry failed queries', async () => {
    const client = createQueryClient()
    const queryFn = vi.fn().mockRejectedValue(
      new Error('Request failed'),
    )

    try {
      await expect(
        client.fetchQuery({
          queryKey: ['events'],
          queryFn,
        }),
      ).rejects.toThrow('Request failed')

      expect(queryFn).toHaveBeenCalledTimes(1)
    } finally {
      client.clear()
    }
  })

  it('clears cached data when requested', () => {
    const client = createQueryClient()

    client.setQueryData(['bookings'], [{ id: 1 }])
    client.clear()

    expect(
      client.getQueryData(['bookings']),
    ).toBeUndefined()
  })
})
