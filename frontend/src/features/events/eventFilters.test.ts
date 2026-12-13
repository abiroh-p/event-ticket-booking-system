import { describe, expect, it } from 'vitest'

import {
  emptyFilters,
  validateFilters,
  buildSearchParams,
  hasActiveFilters,
} from './eventFilters'

describe('event filter utilities', () => {
  it('accepts empty filters', () => {
    expect(validateFilters(emptyFilters)).toEqual({})
  })

  it('omits empty parameters', () => {
    expect(buildSearchParams(emptyFilters)).toEqual({})
  })

  it('trims text search values', () => {
    expect(
      buildSearchParams({
        ...emptyFilters,
        name: '  Technology  ',
        venue: '  City Hall  ',
      }),
    ).toEqual({
      name: 'Technology',
      venue: 'City Hall',
    })
  })

  it('omits whitespace-only search values', () => {
    expect(
      buildSearchParams({
        ...emptyFilters,
        name: '   ',
        venue: '   ',
      }),
    ).toEqual({})
  })

  it('preserves category values', () => {
    expect(
      buildSearchParams({
        ...emptyFilters,
        category: 'sports',
      }),
    ).toEqual({
      category: 'sports',
    })
  })

  it('preserves decimal price values including zero', () => {
    expect(
      buildSearchParams({
        ...emptyFilters,
        min_price: '0.00',
        max_price: '499.99',
      }),
    ).toEqual({
      min_price: '0.00',
      max_price: '499.99',
    })
  })

  it('converts start date to local midnight', () => {
    expect(
      buildSearchParams({
        ...emptyFilters,
        date_from: '2030-06-15',
      }),
    ).toEqual({
      date_from: new Date(
        2030, 5, 15, 0, 0, 0, 0,
      ).toISOString(),
    })
  })

  it('includes the final millisecond of the end date', () => {
    expect(
      buildSearchParams({
        ...emptyFilters,
        date_to: '2030-06-15',
      }),
    ).toEqual({
      date_to: new Date(
        2030, 5, 15, 23, 59, 59, 999,
      ).toISOString(),
    })
  })

  it.each([
    '-1',
    'abc',
    '1.234',
    '1e5',
    '100000000',
  ])('rejects invalid price %s', (price) => {
    const errors = validateFilters({
      ...emptyFilters,
      min_price: price,
      max_price: price,
    })

    expect(errors.min_price).toBeDefined()
    expect(errors.max_price).toBeDefined()
  })

  it('accepts equal minimum and maximum prices', () => {
    expect(
      validateFilters({
        ...emptyFilters,
        min_price: '50.00',
        max_price: '50.00',
      }),
    ).toEqual({})
  })

  it('rejects reversed price ranges', () => {
    expect(
      validateFilters({
        ...emptyFilters,
        min_price: '500.00',
        max_price: '100.00',
      }),
    ).toHaveProperty('max_price')
  })

  it('rejects reversed date ranges', () => {
    expect(
      validateFilters({
        ...emptyFilters,
        date_from: '2030-06-20',
        date_to: '2030-06-10',
      }),
    ).toHaveProperty('date_to')
  })

  it('accepts equal start and end dates', () => {
    expect(
      validateFilters({
        ...emptyFilters,
        date_from: '2030-06-15',
        date_to: '2030-06-15',
      }),
    ).toEqual({})
  })

  it('detects active filters', () => {
    expect(
      hasActiveFilters({ category: 'concert' }),
    ).toBe(true)
  })

  it('recognizes zero as an active price filter', () => {
    expect(
      hasActiveFilters({ max_price: '0' }),
    ).toBe(true)
  })

  it('detects an empty filter collection', () => {
    expect(hasActiveFilters({})).toBe(false)
  })

  it('ignores empty and undefined parameters', () => {
    expect(
      hasActiveFilters({
        name: '',
        venue: undefined,
      }),
    ).toBe(false)
  })
})
