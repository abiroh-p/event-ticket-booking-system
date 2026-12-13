import { useQueryClient } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AppProviders } from './AppProviders'

import {
  createQueryClient,
  queryClient,
} from './queryClient'

function QueryConsumer() {
  const client = useQueryClient()

  return (
    <p>
      {client === queryClient
        ? 'Shared query client'
        : 'Custom query client'}
    </p>
  )
}

describe('AppProviders', () => {
  it('renders its children', () => {
    render(
      <AppProviders>
        <h1>Evently</h1>
      </AppProviders>,
    )

    expect(
      screen.getByRole('heading', { name: 'Evently' }),
    ).toBeInTheDocument()
  })

  it('provides the shared query client by default', () => {
    render(
      <AppProviders>
        <QueryConsumer />
      </AppProviders>,
    )

    expect(
      screen.getByText('Shared query client'),
    ).toBeInTheDocument()
  })

  it('supports an isolated custom query client', () => {
    const client = createQueryClient()

    const { unmount } = render(
      <AppProviders client={client}>
        <QueryConsumer />
      </AppProviders>,
    )

    expect(
      screen.getByText('Custom query client'),
    ).toBeInTheDocument()

    unmount()
    client.clear()
  })

  it('makes cached data available to children', () => {
    const client = createQueryClient()

    client.setQueryData(['example'], 'Cached value')

    function Consumer() {
      const currentClient = useQueryClient()

      return (
        <p>
          {currentClient.getQueryData<string>(['example'])}
        </p>
      )
    }

    const { unmount } = render(
      <AppProviders client={client}>
        <Consumer />
      </AppProviders>,
    )

    expect(
      screen.getByText('Cached value'),
    ).toBeInTheDocument()

    unmount()
    client.clear()
  })
})
