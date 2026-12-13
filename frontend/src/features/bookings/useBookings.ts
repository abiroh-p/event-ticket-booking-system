import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import { useAuth } from '../auth/AuthContext'
import { bookingsApi } from '../../lib/api/bookings'
import { authenticatedRequest } from '../../lib/auth/authenticatedRequest'
import { SessionExpiredError } from '../../lib/auth/sessionRefresh'
import { eventKeys } from '../events/eventKeys'
import { bookingKeys } from './bookingKeys'

export function useMyBookings() {
  const {
    user,
    isAuthenticated,
    isInitializing,
  } = useAuth()

  return useQuery({
    queryKey: bookingKeys.mine(user?.id ?? null),

    queryFn: () =>
      authenticatedRequest(
        (token) => bookingsApi.listMine(token),
      ),

    enabled:
      isAuthenticated &&
      !isInitializing &&
      user !== null,
  })
}

export function useCancelBooking() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (bookingId: number) =>
      authenticatedRequest(
        (token) => bookingsApi.cancel(bookingId, token),
      ),

    retry: false,

    onSettled: async (_data, error) => {
      if (error instanceof SessionExpiredError) {
        return
      }

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: bookingKeys.all,
        }),

        queryClient.invalidateQueries({
          queryKey: eventKeys.all,
        }),
      ])
    },
  })
}
