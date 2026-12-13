import { describe, expect, it } from 'vitest'

import { makeEvent } from '../../test/fixtures/events'

import {
  getInitialValues,
  validateEventForm,
  buildCreatePayload,
  buildUpdatePayload,
  isValidSeatCount,
  getEventStatistics,
  toLocalDateTime,
  MAX_SEATS,
} from './adminEventUtils'

const now = Date.parse('2030-01-01T00:00:00Z')

const event = makeEvent()
const values = getInitialValues(event)

describe('administrator event utilities', () => {
  it('initializes a new event form', () => {
    expect(getInitialValues()).toEqual({
      event_code: '',
      name: '',
      venue: '',
      category: '',
      starts_at: '',
      ticket_price: '',
      seats_available: '0',
    })
  })

  it('initializes an edit form from an event', () => {
    expect(values.name).toBe(event.name)
    expect(values.event_code).toBe(event.event_code)
    expect(values.seats_available).toBe('100')
  })

  it('preserves the timestamp in an unchanged edit', () => {
    expect(
      buildUpdatePayload(values, event).starts_at,
    ).toBe(event.starts_at)
  })

  it('preserves seconds and milliseconds in local conversion', () => {
    const timestamp = '2099-06-15T10:15:31.123Z'

    expect(
      new Date(
        toLocalDateTime(timestamp),
      ).toISOString(),
    ).toBe(timestamp)
  })

  it('accepts a valid event form', () => {
    expect(
      validateEventForm(values, false, now),
    ).toEqual({})
  })

  it('rejects missing required fields', () => {
    const errors = validateEventForm(
      getInitialValues(),
      false,
      now,
    )

    expect(errors).toHaveProperty('event_code')
    expect(errors).toHaveProperty('name')
    expect(errors).toHaveProperty('venue')
    expect(errors).toHaveProperty('category')
    expect(errors).toHaveProperty('starts_at')
    expect(errors).toHaveProperty('ticket_price')
  })

  it('rejects past event dates', () => {
    expect(
      validateEventForm({
        ...values,
        starts_at: '2000-01-01T00:00',
      }, false, now),
    ).toHaveProperty('starts_at')
  })

  it('rejects invalid timestamps', () => {
    expect(
      validateEventForm({
        ...values,
        starts_at: 'invalid',
      }, false, now),
    ).toHaveProperty('starts_at')
  })

  it.each([
    '-1',
    '1.234',
    'abc',
    '100000000',
    '1e5',
  ])('rejects invalid ticket price %s', (price) => {
    expect(
      validateEventForm({
        ...values,
        ticket_price: price,
      }, false, now),
    ).toHaveProperty('ticket_price')
  })

  it('accepts free events', () => {
    expect(
      validateEventForm({
        ...values,
        ticket_price: '0.00',
      }, false, now),
    ).toEqual({})
  })

  it.each(['-1', '1.5', '', '1e3', '2147483648'])(
    'rejects invalid seat count %s',
    (seats) => {
      expect(isValidSeatCount(seats)).toBe(false)
    },
  )

  it('accepts zero initial seats', () => {
    expect(isValidSeatCount('0')).toBe(true)
  })

  it('rejects zero additional seats', () => {
    expect(isValidSeatCount('0', 1)).toBe(false)
  })

  it('accepts the maximum seat boundary', () => {
    expect(
      isValidSeatCount(String(MAX_SEATS)),
    ).toBe(true)
  })

  it('builds a create payload with numeric inventory', () => {
    const payload = buildCreatePayload({
      ...values,
      name: '  New conference  ',
      seats_available: '50',
    })

    expect(payload.name).toBe('New conference')
    expect(payload.seats_available).toBe(50)
    expect(payload.ticket_price).toBe('499.99')
  })

  it('excludes seat inventory from update requests', () => {
    expect(
      buildUpdatePayload(values),
    ).not.toHaveProperty('seats_available')
  })

  it('trims text fields in update payloads', () => {
    expect(
      buildUpdatePayload({
        ...values,
        event_code: '  TEST-001  ',
        name: '  Test event  ',
        venue: '  Test venue  ',
      }),
    ).toMatchObject({
      event_code: 'TEST-001',
      name: 'Test event',
      venue: 'Test venue',
    })
  })

  it('calculates upcoming event statistics', () => {
    expect(
      getEventStatistics([
        makeEvent({ seats_available: 100 }),
        makeEvent({ seats_available: 5 }),
        makeEvent({ seats_available: 0 }),
        makeEvent({
          starts_at: '2000-01-01T00:00:00Z',
          seats_available: 50,
        }),
      ], now),
    ).toEqual({
      total: 3,
      availableSeats: 105,
      bookable: 2,
      soldOut: 1,
    })
  })

  it('handles an empty dashboard', () => {
    expect(
      getEventStatistics([], now),
    ).toEqual({
      total: 0,
      availableSeats: 0,
      bookable: 0,
      soldOut: 0,
    })
  })
})
