/**
 * Frontend API contracts.
 *
 * Source of truth:
 * - docs/api/openapi.yaml
 * - Django REST Framework serializers
 *
 * Keep API field names in snake_case.
 * Monetary values remain decimal strings.
 */

// Authentication

export interface LoginRequest {
  email: string
  password: string
}

export interface LoginResponse {
  access: string
  refresh: string
}

export interface RefreshRequest {
  refresh: string
}

export interface RefreshResponse {
  access: string
}

export interface RegisterRequest {
  email: string
  password: string
  first_name?: string
  last_name?: string
}

export interface RegisterResponse {
  id: number
  email: string
  first_name: string
  last_name: string
}

export interface UserProfile extends RegisterResponse {
  is_staff: boolean
}

// Events

export type EventCategory =
  | 'concert'
  | 'conference'
  | 'sports'
  | 'theatre'
  | 'other'

export interface Event {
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
}

export type CreateEventRequest = Omit<
  Event,
  'id' | 'created_at' | 'updated_at'
>

export type UpdateEventRequest = Omit<
  CreateEventRequest,
  'seats_available'
>

export interface EventSearchParams {
  name?: string
  venue?: string
  category?: EventCategory
  date_from?: string
  date_to?: string
  min_price?: string
  max_price?: string
}

export interface AddSeatsRequest {
  seats: number
}

export interface BookEventRequest {
  tickets: number
}

// Bookings

export type BookingStatus =
  | 'confirmed'
  | 'cancelled'

export interface Booking {
  id: number
  user: number
  event: number
  tickets: number
  unit_price: string
  total_price: string
  status: BookingStatus
  booked_at: string
  cancelled_at: string | null
}

export type BookingEvent = Pick<
  Event,
  | 'id'
  | 'event_code'
  | 'name'
  | 'venue'
  | 'category'
  | 'starts_at'
>

export interface BookingHistory extends Booking {
  event_details: BookingEvent
}

// API errors

export type ApiErrorResponse = Record<string, unknown>
