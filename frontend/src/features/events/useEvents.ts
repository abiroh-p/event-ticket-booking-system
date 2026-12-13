import { useQuery } from '@tanstack/react-query'

import { useAuth } from '../auth/AuthContext'
import { eventsApi } from '../../lib/api/events'
import { authenticatedRequest } from '../../lib/auth/authenticatedRequest'

import type { EventSearchParams } from '../../types/api'

import { eventKeys } from './eventKeys'

export function useEvents(enabled = true) {
  const {
    user,
    isAuthenticated,
    isInitializing,
  } = useAuth()

  return useQuery({
    queryKey: eventKeys.list(user?.id ?? null),

    queryFn: () =>
      authenticatedRequest(
        (accessToken) => eventsApi.list(accessToken),
      ),

    enabled:
      enabled &&
      isAuthenticated &&
      !isInitializing &&
      user !== null,
  })
}

export function useEventSearch(
  params: EventSearchParams,
  enabled = true,
) {
  const {
    user,
    isAuthenticated,
    isInitializing,
  } = useAuth()

  return useQuery({
    queryKey: eventKeys.search(
      user?.id ?? null,
      params,
    ),

    queryFn: () =>
      authenticatedRequest(
        (accessToken) =>
          eventsApi.search(params, accessToken),
      ),

    enabled:
      enabled &&
      isAuthenticated &&
      !isInitializing &&
      user !== null,
  })
}
