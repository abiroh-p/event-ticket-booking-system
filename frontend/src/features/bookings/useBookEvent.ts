import {
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import { bookingsApi } from '../../lib/api/bookings'
import { authenticatedRequest } from '../../lib/auth/authenticatedRequest'
import { SessionExpiredError } from '../../lib/auth/sessionRefresh'

import { eventKeys } from '../events/eventKeys'
import { bookingKeys } from './bookingKeys'

interface BookEventVariables {
  eventId: number
  tickets: number
}

export function useBookEvent() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      eventId,
      tickets,
    }: BookEventVariables) =>
      authenticatedRequest(
        (accessToken) =>
          bookingsApi.book(
            eventId,
            { tickets },
            accessToken,
          ),
      ),

    retry: false,

    onSettled: async (_data, error) => {
      if (error instanceof SessionExpiredError) {
        return
      }

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: eventKeys.all,
        }),

        queryClient.invalidateQueries({
          queryKey: bookingKeys.all,
        }),
      ])
    },
  })
}
