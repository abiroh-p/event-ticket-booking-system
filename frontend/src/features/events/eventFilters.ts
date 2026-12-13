import type {
  EventCategory,
  EventSearchParams,
} from '../../types/api'

export interface EventFilterValues {
  name: string
  venue: string
  category: EventCategory | ''
  date_from: string
  date_to: string
  min_price: string
  max_price: string
}

export type FilterErrors = Partial<
  Record<keyof EventFilterValues, string>
>

export const emptyFilters: EventFilterValues = {
  name: '',
  venue: '',
  category: '',
  date_from: '',
  date_to: '',
  min_price: '',
  max_price: '',
}

function isValidPrice(value: string): boolean {
  return (
    /^\d+(\.\d{1,2})?$/.test(value) &&
    Number(value) <= 99999999.99
  )
}

export function validateFilters(
  filters: EventFilterValues,
): FilterErrors {
  const errors: FilterErrors = {}

  if (
    filters.min_price &&
    !isValidPrice(filters.min_price)
  ) {
    errors.min_price = 'Enter a valid non-negative price.'
  }

  if (
    filters.max_price &&
    !isValidPrice(filters.max_price)
  ) {
    errors.max_price = 'Enter a valid non-negative price.'
  }

  if (
    filters.min_price &&
    filters.max_price &&
    !errors.min_price &&
    !errors.max_price &&
    Number(filters.min_price) > Number(filters.max_price)
  ) {
    errors.max_price =
      'Maximum price must be at least the minimum price.'
  }

  if (
    filters.date_from &&
    filters.date_to &&
    filters.date_from > filters.date_to
  ) {
    errors.date_to =
      'End date must be on or after the start date.'
  }

  return errors
}

export function buildSearchParams(
  filters: EventFilterValues,
): EventSearchParams {
  const params: EventSearchParams = {}

  if (filters.name.trim()) {
    params.name = filters.name.trim()
  }

  if (filters.venue.trim()) {
    params.venue = filters.venue.trim()
  }

  if (filters.category) {
    params.category = filters.category
  }

  if (filters.date_from) {
    params.date_from = new Date(
      `${filters.date_from}T00:00:00`,
    ).toISOString()
  }

  if (filters.date_to) {
    params.date_to = new Date(
      `${filters.date_to}T23:59:59.999`,
    ).toISOString()
  }

  if (filters.min_price) {
    params.min_price = filters.min_price
  }

  if (filters.max_price) {
    params.max_price = filters.max_price
  }

  return params
}

export function hasActiveFilters(
  params: EventSearchParams,
): boolean {
  return Object.values(params).some(
    (value) => value !== undefined && value !== '',
  )
}
