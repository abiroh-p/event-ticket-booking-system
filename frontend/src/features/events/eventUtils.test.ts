import { describe, expect, it } from 'vitest'

import type { EventCategory } from '../../types/api'

import {
  formatCategory,
  formatPrice,
  formatEventDate,
  formatEventTime,
  hasEventStarted,
  getEventAvailability,
  canBookEvent,
  getAvailabilityLabel,
} from './eventUtils'

import type { EventAvailability } from './eventUtils'

const now = Date.parse('2030-06-15T09:00:00Z')

const futureEvent = {
  starts_at: '2030-06-15T10:00:00Z',
  seats_available: 100,
}

describe('formatCategory', () => {
  it.each<[EventCategory, string]>([
    ['concert', 'Concert'],
    ['conference', 'Conference'],
    ['sports', 'Sports'],
    ['theatre', 'Theatre'],
    ['other', 'Other'],
  ])('formats %s as %s', (category, expected) => {
    expect(formatCategory(category)).toBe(expected)
  })
})

describe('formatPrice', () => {
  it('formats ticket prices in INR by default', () => {
    expect(formatPrice('499.99')).toBe('₹499.99')
  })

  it('formats zero-priced tickets', () => {
    expect(formatPrice('0.00')).toBe('₹0.00')
  })

  it('preserves two decimal places', () => {
    expect(formatPrice('100')).toBe('₹100.00')
  })

  it('supports Indian digit grouping', () => {
    expect(formatPrice('123456.78'))
      .toBe('₹1,23,456.78')
  })

  it('supports alternative currencies and locales', () => {
    expect(formatPrice('49.99', 'USD', 'en-US'))
      .toBe('$49.99')
  })
})

describe('event date and time formatting', () => {
  it('formats the event date', () => {
    expect(
      formatEventDate(
        '2030-06-15T10:00:00Z',
        'UTC',
      ),
    ).toBe('Sat, 15 Jun 2030')
  })

  it('formats event time in UTC', () => {
    expect(
      formatEventTime(
        '2030-06-15T10:00:00Z',
        'UTC',
      ),
    ).toBe('10:00')
  })

  it('supports local timezone conversion', () => {
    expect(
      formatEventTime(
        '2030-06-15T10:00:00Z',
        'Asia/Kolkata',
      ),
    ).toBe('15:30')
  })

  it('handles date changes across timezones', () => {
    expect(
      formatEventDate(
        '2030-06-15T22:00:00Z',
        'Asia/Kolkata',
      ),
    ).toBe('Sun, 16 Jun 2030')
  })

  it('formats midnight correctly', () => {
    expect(
      formatEventTime(
        '2030-06-15T00:00:00Z',
        'UTC',
      ),
    ).toBe('00:00')
  })
})

describe('hasEventStarted', () => {
  it('returns false for future events', () => {
    expect(
      hasEventStarted(futureEvent.starts_at, now),
    ).toBe(false)
  })

  it('returns true for past events', () => {
    expect(
      hasEventStarted(
        '2030-06-15T08:00:00Z',
        now,
      ),
    ).toBe(true)
  })

  it('treats the exact event start time as started', () => {
    expect(
      hasEventStarted(
        '2030-06-15T09:00:00Z',
        now,
      ),
    ).toBe(true)
  })

  it('handles equivalent timezone offsets', () => {
    expect(
      hasEventStarted(
        '2030-06-15T14:30:00+05:30',
        now,
      ),
    ).toBe(true)
  })
})

describe('getEventAvailability', () => {
  it('identifies available events', () => {
    expect(
      getEventAvailability(futureEvent, now),
    ).toBe('available')
  })

  it.each([1, 5, 10])(
    'identifies limited availability with %s seats',
    (seats) => {
      expect(
        getEventAvailability(
          {
            ...futureEvent,
            seats_available: seats,
          },
          now,
        ),
      ).toBe('limited')
    },
  )

  it('treats eleven seats as available', () => {
    expect(
      getEventAvailability(
        {
          ...futureEvent,
          seats_available: 11,
        },
        now,
      ),
    ).toBe('available')
  })

  it('identifies sold-out events', () => {
    expect(
      getEventAvailability(
        {
          ...futureEvent,
          seats_available: 0,
        },
        now,
      ),
    ).toBe('sold_out')
  })

  it('treats negative inventory as unavailable', () => {
    expect(
      getEventAvailability(
        {
          ...futureEvent,
          seats_available: -1,
        },
        now,
      ),
    ).toBe('sold_out')
  })

  it('identifies past events', () => {
    expect(
      getEventAvailability(
        {
          ...futureEvent,
          starts_at: '2030-06-15T08:00:00Z',
        },
        now,
      ),
    ).toBe('past')
  })

  it('prioritizes past status over sold-out status', () => {
    expect(
      getEventAvailability(
        {
          starts_at: '2030-06-15T08:00:00Z',
          seats_available: 0,
        },
        now,
      ),
    ).toBe('past')
  })
})

describe('canBookEvent', () => {
  it('allows booking available events', () => {
    expect(
      canBookEvent(futureEvent, now),
    ).toBe(true)
  })

  it('allows booking limited-seat events', () => {
    expect(
      canBookEvent(
        {
          ...futureEvent,
          seats_available: 1,
        },
        now,
      ),
    ).toBe(true)
  })

  it('prevents booking sold-out events', () => {
    expect(
      canBookEvent(
        {
          ...futureEvent,
          seats_available: 0,
        },
        now,
      ),
    ).toBe(false)
  })

  it('prevents booking past events', () => {
    expect(
      canBookEvent(
        {
          ...futureEvent,
          starts_at: '2030-06-15T08:00:00Z',
        },
        now,
      ),
    ).toBe(false)
  })

  it('prevents booking at the exact event start time', () => {
    expect(
      canBookEvent(
        {
          ...futureEvent,
          starts_at: '2030-06-15T09:00:00Z',
        },
        now,
      ),
    ).toBe(false)
  })
})

describe('getAvailabilityLabel', () => {
  it.each<[EventAvailability, string]>([
    ['available', 'Available'],
    ['limited', 'Limited seats'],
    ['sold_out', 'Sold out'],
    ['past', 'Event started'],
  ])('formats %s as %s', (availability, label) => {
    expect(
      getAvailabilityLabel(availability),
    ).toBe(label)
  })
})
