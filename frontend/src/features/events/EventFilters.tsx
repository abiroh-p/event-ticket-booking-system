import { useState } from 'react'
import type { FormEvent } from 'react'
import { Filter, Search } from 'lucide-react'

import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'

import type {
  EventCategory,
  EventSearchParams,
} from '../../types/api'

import {
  emptyFilters,
  validateFilters,
  buildSearchParams,
} from './eventFilters'

import type {
  EventFilterValues,
  FilterErrors,
} from './eventFilters'

interface EventFiltersProps {
  onApply: (params: EventSearchParams) => void
  onReset: () => void
}

const categoryOptions = [
  { value: 'concert', label: 'Concert' },
  { value: 'conference', label: 'Conference' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Theatre' },
  { value: 'other', label: 'Other' },
]

export function EventFilters({
  onApply,
  onReset,
}: EventFiltersProps) {
  const [filters, setFilters] =
    useState<EventFilterValues>(emptyFilters)

  const [errors, setErrors] =
    useState<FilterErrors>({})

  function updateField<K extends keyof EventFilterValues>(
    field: K,
    value: EventFilterValues[K],
  ) {
    setFilters((previous) => ({
      ...previous,
      [field]: value,
    }))

    setErrors({})
  }

  function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    const validationErrors = validateFilters(filters)

    setErrors(validationErrors)

    if (Object.keys(validationErrors).length > 0) {
      return
    }

    onApply(buildSearchParams(filters))
  }

  function handleReset() {
    setFilters(emptyFilters)
    setErrors({})
    onReset()
  }

  return (
    <section
      aria-labelledby="event-filter-heading"
      className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="mb-5 flex items-center gap-2">
        <Filter
          className="size-5 text-brand-600"
          aria-hidden="true"
        />

        <h2
          id="event-filter-heading"
          className="text-lg font-semibold text-foreground"
        >
          Find your next event
        </h2>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="flex flex-col gap-5"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Input
            label="Event name"
            name="name"
            placeholder="Search events"
            value={filters.name}
            onChange={(event) =>
              updateField('name', event.target.value)
            }
          />

          <Input
            label="Venue"
            name="venue"
            placeholder="Search venues"
            value={filters.venue}
            onChange={(event) =>
              updateField('venue', event.target.value)
            }
          />

          <Select
            label="Category"
            name="category"
            placeholder="All categories"
            options={categoryOptions}
            value={filters.category}
            onChange={(event) =>
              updateField(
                'category',
                event.target.value as EventCategory | '',
              )
            }
          />

          <Input
            label="Start date"
            name="date_from"
            type="date"
            value={filters.date_from}
            error={errors.date_from}
            onChange={(event) =>
              updateField('date_from', event.target.value)
            }
          />

          <Input
            label="End date"
            name="date_to"
            type="date"
            value={filters.date_to}
            error={errors.date_to}
            onChange={(event) =>
              updateField('date_to', event.target.value)
            }
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Minimum price"
            name="min_price"
            type="number"
            min="0"
            step="0.01"
            placeholder="0.00"
            value={filters.min_price}
            error={errors.min_price}
            onChange={(event) =>
              updateField('min_price', event.target.value)
            }
          />

          <Input
            label="Maximum price"
            name="max_price"
            type="number"
            min="0"
            step="0.01"
            placeholder="No maximum"
            value={filters.max_price}
            error={errors.max_price}
            onChange={(event) =>
              updateField('max_price', event.target.value)
            }
          />
        </div>

        <div className="flex flex-wrap gap-3 border-t border-line pt-4">
          <Button type="submit">
            <Search
              className="size-4"
              aria-hidden="true"
            />

            Apply filters
          </Button>

          <Button
            variant="secondary"
            onClick={handleReset}
          >
            Reset filters
          </Button>
        </div>
      </form>
    </section>
  )
}
