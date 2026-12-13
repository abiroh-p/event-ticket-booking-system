import { describe, expectTypeOf, it } from 'vitest'

import type {
  LoginRequest,
  LoginResponse,
  RefreshRequest,
  RefreshResponse,
  RegisterRequest,
  RegisterResponse,
  UserProfile,
  EventCategory,
  Event,
  CreateEventRequest,
  UpdateEventRequest,
  EventSearchParams,
  AddSeatsRequest,
  BookEventRequest,
  BookingStatus,
  Booking,
  BookingEvent,
  BookingHistory,
  ApiErrorResponse,
} from './api'

describe('Authentication API contracts', () => {
  it('defines login request and response types', () => {
    expectTypeOf<LoginRequest>().toEqualTypeOf<{
      email: string
      password: string
    }>()

    expectTypeOf<LoginResponse>().toEqualTypeOf<{
      access: string
      refresh: string
    }>()
  })

  it('defines refresh request and response types', () => {
    expectTypeOf<RefreshRequest>().toEqualTypeOf<{
      refresh: string
    }>()

    expectTypeOf<RefreshResponse>().toEqualTypeOf<{
      access: string
    }>()
  })

  it('separates registration requests from responses', () => {
    expectTypeOf<RegisterRequest>().toEqualTypeOf<{
      email: string
      password: string
      first_name?: string
      last_name?: string
    }>()

    expectTypeOf<RegisterResponse>().toEqualTypeOf<{
      id: number
      email: string
      first_name: string
      last_name: string
    }>()
  })

  it('defines authenticated user profile fields', () => {
    expectTypeOf<UserProfile>().toEqualTypeOf<{
      id: number
      email: string
      first_name: string
      last_name: string
      is_staff: boolean
    }>()
  })
})

describe('Event API contracts', () => {
  it('supports only backend event categories', () => {
    expectTypeOf<EventCategory>().toEqualTypeOf<
      | 'concert'
      | 'conference'
      | 'sports'
      | 'theatre'
      | 'other'
    >()
  })

  it('defines event response fields', () => {
    expectTypeOf<Event>().toEqualTypeOf<{
      id: number
      event_code: string
      name: string
      venue: string
      category: EventCategory
      starts_at: string
      ticket_price: string
      seats_available: number
      created_at: string
      updated_at: string
    }>()
  })

  it('excludes server-generated fields from creation requests', () => {
    expectTypeOf<CreateEventRequest>().toEqualTypeOf<{
      event_code: string
      name: string
      venue: string
      category: EventCategory
      starts_at: string
      ticket_price: string
      seats_available: number
    }>()
  })

  it('excludes seat inventory from update requests', () => {
    expectTypeOf<UpdateEventRequest>().toEqualTypeOf<{
      event_code: string
      name: string
      venue: string
      category: EventCategory
      starts_at: string
      ticket_price: string
    }>()
  })

  it('defines optional event search parameters', () => {
    expectTypeOf<EventSearchParams>().toEqualTypeOf<{
      name?: string
      venue?: string
      category?: EventCategory
      date_from?: string
      date_to?: string
      min_price?: string
      max_price?: string
    }>()
  })

  it('requires numeric ticket and seat quantities', () => {
    expectTypeOf<AddSeatsRequest>().toEqualTypeOf<{
      seats: number
    }>()

    expectTypeOf<BookEventRequest>().toEqualTypeOf<{
      tickets: number
    }>()
  })
})

describe('Booking API contracts', () => {
  it('supports only backend booking statuses', () => {
    expectTypeOf<BookingStatus>().toEqualTypeOf<
      'confirmed' | 'cancelled'
    >()
  })

  it('defines booking response fields', () => {
    expectTypeOf<Booking>().toEqualTypeOf<{
      id: number
      user: number
      event: number
      tickets: number
      unit_price: string
      total_price: string
      status: BookingStatus
      booked_at: string
      cancelled_at: string | null
    }>()
  })

  it('defines embedded event details', () => {
    expectTypeOf<BookingEvent>().toEqualTypeOf<{
      id: number
      event_code: string
      name: string
      venue: string
      category: EventCategory
      starts_at: string
    }>()
  })

  it('extends booking history with event details', () => {
    expectTypeOf<BookingHistory>().toMatchTypeOf<Booking>()

    expectTypeOf<
      BookingHistory['event_details']
    >().toEqualTypeOf<BookingEvent>()

    expectTypeOf<
      keyof BookingHistory
    >().toEqualTypeOf<keyof Booking | 'event_details'>()
  })
})

describe('API error contracts', () => {
  it('accepts untrusted backend error fields', () => {
    expectTypeOf<ApiErrorResponse>().toEqualTypeOf<
      Record<string, unknown>
    >()
  })
})
