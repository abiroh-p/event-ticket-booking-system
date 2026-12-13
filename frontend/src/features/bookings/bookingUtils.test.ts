import { describe, expect, it } from 'vitest'

import { makeEvent } from '../../test/fixtures/events'

import {
  calculateBookingTotal,
  formatBookingTotal,
  validateTicketQuantity,
} from './bookingUtils'

const now = Date.parse('2030-01-01T00:00:00Z')

describe('calculateBookingTotal', () => {
  it.each([
    ['499.99', 2, '999.98'],
    ['0.10', 3, '0.30'],
    ['149.95', 4, '599.80'],
    ['0.00', 5, '0.00'],
    ['100', 2, '200.00'],
    ['10.5', 3, '31.50'],
    ['499.99', 0, '0.00'],
    ['99999999.99', 2147483647, '214748364678525163.53'],
  ] as const)(
    'calculates %s × %s exactly',
    (price, tickets, expected) => {
      expect(
        calculateBookingTotal(price, tickets),
      ).toBe(expected)
    },
  )

  it.each([-1, 1.5, NaN, Infinity])(
    'rejects invalid quantity %s',
    (quantity) => {
      expect(() =>
        calculateBookingTotal('10.00', quantity),
      ).toThrow('Invalid ticket quantity.')
    },
  )

  it.each(['abc', '-1.00', '1.234', ''])(
    'rejects invalid price %s',
    (price) => {
      expect(() =>
        calculateBookingTotal(price, 1),
      ).toThrow('Invalid ticket price.')
    },
  )
})

describe('formatBookingTotal', () => {
  it('formats INR prices', () => {
    expect(formatBookingTotal('999.98'))
      .toBe('₹999.98')
  })

  it('uses Indian digit grouping', () => {
    expect(formatBookingTotal('123456.78'))
      .toBe('₹1,23,456.78')
  })

  it('preserves precision for large totals', () => {
    expect(formatBookingTotal('214748364678525163.53'))
      .toBe('₹2,14,74,83,64,67,85,25,163.53')
  })
})

describe('validateTicketQuantity', () => {
  it.each(['1', '10', '100'])(
    'accepts quantity %s within inventory',
    (quantity) => {
      expect(
        validateTicketQuantity(
          quantity,
          makeEvent(),
          now,
        ),
      ).toBeUndefined()
    },
  )

  it.each([
    '',
    '0',
    '-1',
    '1.5',
    'abc',
    '1e2',
    '9007199254740992',
  ])('rejects invalid quantity %s', (quantity) => {
    expect(
      validateTicketQuantity(
        quantity,
        makeEvent(),
        now,
      ),
    ).toBe(
      'Enter a whole number of tickets, at least 1.',
    )
  })

  it('rejects quantities exceeding inventory', () => {
    expect(
      validateTicketQuantity(
        '101',
        makeEvent(),
        now,
      ),
    ).toBe('Only 100 seats are available.')
  })

  it('rejects sold-out events', () => {
    expect(
      validateTicketQuantity(
        '1',
        makeEvent({ seats_available: 0 }),
        now,
      ),
    ).toBe('This event is sold out.')
  })

  it('rejects events that have already started', () => {
    expect(
      validateTicketQuantity(
        '1',
        makeEvent({
          starts_at: '2000-01-01T00:00:00Z',
        }),
        now,
      ),
    ).toBe('This event has already started.')
  })

  it('rejects booking at the exact start time', () => {
    expect(
      validateTicketQuantity(
        '1',
        makeEvent({
          starts_at: '2030-01-01T00:00:00Z',
        }),
        now,
      ),
    ).toBe('This event has already started.')
  })
})
