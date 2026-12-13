import { describe, expect, it } from 'vitest'

import { eventKeys } from './eventKeys'

describe('eventKeys', () => {
  it('defines the root event query key', () => {
    expect(eventKeys.all).toEqual(['events'])
  })

  it('defines the event listing prefix', () => {
    expect(eventKeys.lists()).toEqual([
      'events',
      'list',
    ])
  })

  it('includes user identity in listing keys', () => {
    expect(eventKeys.list(1)).toEqual([
      'events',
      'list',
      1,
    ])
  })

  it('supports unauthenticated listing keys', () => {
    expect(eventKeys.list(null)).toEqual([
      'events',
      'list',
      null,
    ])
  })

  it('defines the event search prefix', () => {
    expect(eventKeys.searches()).toEqual([
      'events',
      'search',
    ])
  })

  it('includes search parameters and user identity', () => {
    const params = {
      name: 'Technology',
      max_price: '499.99',
    }

    expect(eventKeys.search(1, params)).toEqual([
      'events',
      'search',
      1,
      params,
    ])
  })

  it('isolates listing keys between users', () => {
    expect(eventKeys.list(1)).not.toEqual(
      eventKeys.list(2),
    )
  })

  it('isolates search keys between users', () => {
    expect(
      eventKeys.search(1, {}),
    ).not.toEqual(
      eventKeys.search(2, {}),
    )
  })

  it('distinguishes different search filters', () => {
    expect(
      eventKeys.search(1, { name: 'Music' }),
    ).not.toEqual(
      eventKeys.search(1, { name: 'Technology' }),
    )
  })

  it('generates equivalent keys for identical filters', () => {
    expect(
      eventKeys.search(1, { venue: 'City Hall' }),
    ).toEqual(
      eventKeys.search(1, { venue: 'City Hall' }),
    )
  })

  it('preserves decimal price filter values', () => {
    expect(
      eventKeys.search(1, {
        min_price: '0.00',
        max_price: '499.99',
      }),
    ).toEqual([
      'events',
      'search',
      1,
      {
        min_price: '0.00',
        max_price: '499.99',
      },
    ])
  })
})
