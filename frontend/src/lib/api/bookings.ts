import type {
  Booking,
  BookingHistory,
  BookEventRequest,
} from '../../types/api'

export const bookingsApi = {
  async book(
    eventId: number,
    payload: BookEventRequest,
    accessToken: string,
  ): Promise<Booking> {
    void eventId
    void payload
    void accessToken
    throw new Error('Not implemented')
  },

  async listMine(
    accessToken: string,
  ): Promise<BookingHistory[]> {
    void accessToken
    throw new Error('Not implemented')
  },

  async cancel(
    bookingId: number,
    accessToken: string,
  ): Promise<Booking> {
    void bookingId
    void accessToken
    throw new Error('Not implemented')
  },
}
