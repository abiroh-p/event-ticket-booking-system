import { apiClient } from './client'

import type {
  Event,
  EventSearchParams,
  CreateEventRequest,
  UpdateEventRequest,
  AddSeatsRequest,
} from '../../types/api'

function authorization(accessToken: string) {
  return {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  }
}

export const eventsApi = {
  async list(accessToken: string): Promise<Event[]> {
    const response = await apiClient.get<Event[]>(
      '/events',
      authorization(accessToken),
    )

    return response.data
  },

  async search(
    params: EventSearchParams,
    accessToken: string,
  ): Promise<Event[]> {
    const response = await apiClient.get<Event[]>(
      '/events/search',
      {
        ...authorization(accessToken),
        params,
      },
    )

    return response.data
  },

  async create(
    payload: CreateEventRequest,
    accessToken: string,
  ): Promise<Event> {
    const response = await apiClient.post<Event>(
      '/events',
      payload,
      authorization(accessToken),
    )

    return response.data
  },

  async update(
    eventId: number,
    payload: UpdateEventRequest,
    accessToken: string,
  ): Promise<Event> {
    const response = await apiClient.put<Event>(
      `/events/${eventId}`,
      payload,
      authorization(accessToken),
    )

    return response.data
  },

  async remove(
    eventId: number,
    accessToken: string,
  ): Promise<void> {
    await apiClient.delete(
      `/events/${eventId}`,
      authorization(accessToken),
    )
  },

  async addSeats(
    eventId: number,
    payload: AddSeatsRequest,
    accessToken: string,
  ): Promise<Event> {
    const response = await apiClient.post<Event>(
      `/events/${eventId}/add-seats`,
      payload,
      authorization(accessToken),
    )

    return response.data
  },
}
