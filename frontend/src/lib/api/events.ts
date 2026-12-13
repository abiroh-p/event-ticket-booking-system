import type {
  Event,
  EventSearchParams,
  CreateEventRequest,
  UpdateEventRequest,
  AddSeatsRequest,
} from '../../types/api'

export const eventsApi = {
  async list(accessToken: string): Promise<Event[]> {
    void accessToken
    throw new Error('Not implemented')
  },

  async search(
    params: EventSearchParams,
    accessToken: string,
  ): Promise<Event[]> {
    void params
    void accessToken
    throw new Error('Not implemented')
  },

  async create(
    payload: CreateEventRequest,
    accessToken: string,
  ): Promise<Event> {
    void payload
    void accessToken
    throw new Error('Not implemented')
  },

  async update(
    eventId: number,
    payload: UpdateEventRequest,
    accessToken: string,
  ): Promise<Event> {
    void eventId
    void payload
    void accessToken
    throw new Error('Not implemented')
  },

  async remove(
    eventId: number,
    accessToken: string,
  ): Promise<void> {
    void eventId
    void accessToken
    throw new Error('Not implemented')
  },

  async addSeats(
    eventId: number,
    payload: AddSeatsRequest,
    accessToken: string,
  ): Promise<Event> {
    void eventId
    void payload
    void accessToken
    throw new Error('Not implemented')
  },
}
