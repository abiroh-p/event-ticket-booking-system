import {
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import { eventsApi } from '../../lib/api/events'
import { authenticatedRequest } from '../../lib/auth/authenticatedRequest'
import { SessionExpiredError } from '../../lib/auth/sessionRefresh'
import { eventKeys } from '../events/eventKeys'
import { bookingKeys } from '../bookings/bookingKeys'

import type {
  CreateEventRequest,
  UpdateEventRequest,
} from '../../types/api'

export function useAdminEvents() {
  const client = useQueryClient()

  async function synchronize(
    _data: unknown,
    error: unknown,
  ) {
    if (error instanceof SessionExpiredError) {
      return
    }

    await Promise.all([
      client.invalidateQueries({
        queryKey: eventKeys.all,
      }),
      client.invalidateQueries({
        queryKey: bookingKeys.all,
      }),
    ])
  }

  const createEvent = useMutation({
    mutationFn: (payload: CreateEventRequest) =>
      authenticatedRequest(
        (token) => eventsApi.create(payload, token),
      ),
    retry: false,
    onSettled: synchronize,
  })

  const updateEvent = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number
      payload: UpdateEventRequest
    }) =>
      authenticatedRequest(
        (token) => eventsApi.update(id, payload, token),
      ),
    retry: false,
    onSettled: synchronize,
  })

  const deleteEvent = useMutation({
    mutationFn: (id: number) =>
      authenticatedRequest(
        (token) => eventsApi.remove(id, token),
      ),
    retry: false,
    onSettled: synchronize,
  })

  const addSeats = useMutation({
    mutationFn: ({
      id,
      seats,
    }: {
      id: number
      seats: number
    }) =>
      authenticatedRequest(
        (token) => eventsApi.addSeats(id, { seats }, token),
      ),
    retry: false,
    onSettled: synchronize,
  })

  return {
    createEvent,
    updateEvent,
    deleteEvent,
    addSeats,
  }
}
