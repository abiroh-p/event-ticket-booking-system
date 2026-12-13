import { apiClient } from './client'

import type {
  Booking,
  BookingHistory,
  BookEventRequest,
} from '../../types/api'

function authorization(accessToken: string) {
  return {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  }
}

export const bookingsApi = {
  async book(
    eventId: number,
    payload: BookEventRequest,
    accessToken: string,
  ): Promise<Booking> {
    const response = await apiClient.post<Booking>(
      `/events/${eventId}/book`,
      payload,
      authorization(accessToken),
    )

    return response.data
  },

  async listMine(
    accessToken: string,
  ): Promise<BookingHistory[]> {
    const response = await apiClient.get<BookingHistory[]>(
      '/bookings/me',
      authorization(accessToken),
    )

    return response.data
  },

  async cancel(
    bookingId: number,
    accessToken: string,
  ): Promise<Booking> {
    const response = await apiClient.post<Booking>(
      `/bookings/${bookingId}/cancel`,
      undefined,
      authorization(accessToken),
    )

    return response.data
  },
}
