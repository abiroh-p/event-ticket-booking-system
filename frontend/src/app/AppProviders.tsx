import { QueryClientProvider } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'

import { queryClient } from './queryClient'

interface AppProvidersProps {
  children: ReactNode
  client?: QueryClient
}

export function AppProviders({
  children,
  client = queryClient,
}: AppProvidersProps) {
  return (
    <QueryClientProvider client={client}>
      {children}
    </QueryClientProvider>
  )
}
