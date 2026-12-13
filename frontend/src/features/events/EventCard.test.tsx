import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { makeEvent } from '../../test/fixtures/events'
import { formatEventDate, formatEventTime } from './eventUtils'
import { EventCard } from './EventCard'
import { EventGrid } from './EventGrid'

const TEST_NOW = Date.parse('2030-01-01T00:00:00Z')

describe('EventCard', () => {
  it('renders event information', () => {
    const event = makeEvent()

    render(
      <EventCard now={TEST_NOW} event={event} onBook={vi.fn()} />,
    )

    expect(
      screen.getByRole('heading', { name: event.name }),
    ).toBeInTheDocument()

    expect(screen.getByText(event.venue)).toBeInTheDocument()
    expect(screen.getByText('Conference')).toBeInTheDocument()
    expect(screen.getByText('₹499.99')).toBeInTheDocument()
    expect(screen.getByText('100 seats available')).toBeInTheDocument()
  })

  it('renders the formatted event date and time', () => {
    const event = makeEvent()

    render(
      <EventCard now={TEST_NOW} event={event} onBook={vi.fn()} />,
    )

    expect(
      screen.getByText(formatEventDate(event.starts_at)),
    ).toHaveAttribute('datetime', event.starts_at)

    expect(
      screen.getByText(
        `${formatEventTime(event.starts_at)} (local time)`,
      ),
    ).toBeInTheDocument()
  })

  it('displays available status', () => {
    render(
      <EventCard now={TEST_NOW} event={makeEvent()} onBook={vi.fn()} />,
    )

    expect(screen.getByText('Available')).toBeInTheDocument()
  })

  it('displays limited seat availability', () => {
    render(
      <EventCard now={TEST_NOW}
        event={makeEvent({ seats_available: 5 })}
        onBook={vi.fn()}
      />,
    )

    expect(screen.getByText('Limited seats')).toBeInTheDocument()
    expect(screen.getByText('5 seats available')).toBeInTheDocument()
  })

  it('uses the singular label for one remaining seat', () => {
    render(
      <EventCard now={TEST_NOW}
        event={makeEvent({ seats_available: 1 })}
        onBook={vi.fn()}
      />,
    )

    expect(screen.getByText('1 seat available')).toBeInTheDocument()
  })

  it('passes the selected event to the booking handler', async () => {
    const user = userEvent.setup()
    const onBook = vi.fn()
    const event = makeEvent()

    render(
      <EventCard now={TEST_NOW} event={event} onBook={onBook} />,
    )

    await user.click(
      screen.getByRole('button', {
        name: `Book tickets for ${event.name}`,
      }),
    )

    expect(onBook).toHaveBeenCalledExactlyOnceWith(event)
  })

  it('allows booking limited-seat events', () => {
    render(
      <EventCard now={TEST_NOW}
        event={makeEvent({ seats_available: 1 })}
        onBook={vi.fn()}
      />,
    )

    expect(screen.getByRole('button')).toBeEnabled()
  })

  it('disables sold-out events', async () => {
    const user = userEvent.setup()
    const onBook = vi.fn()

    render(
      <EventCard now={TEST_NOW}
        event={makeEvent({ seats_available: 0 })}
        onBook={onBook}
      />,
    )

    const button = screen.getByRole('button')

    expect(button).toBeDisabled()
    expect(button).toHaveTextContent('Sold out')

    await user.click(button)

    expect(onBook).not.toHaveBeenCalled()
  })

  it('disables past events regardless of inventory', () => {
    render(
      <EventCard now={TEST_NOW}
        event={makeEvent({
          starts_at: '2000-01-01T10:00:00Z',
        })}
        onBook={vi.fn()}
      />,
    )

    expect(screen.getByRole('button')).toBeDisabled()
    expect(screen.getByRole('button')).toHaveTextContent('Event started')
  })

  it('disables booking at the exact event start time', () => {
    const event = makeEvent()

    render(
      <EventCard
        event={event}
        onBook={vi.fn()}
        now={Date.parse(event.starts_at)}
      />,
    )

    expect(screen.getByRole('button')).toBeDisabled()
  })

  it('updates availability when event inventory changes', () => {
    const onBook = vi.fn()

    const { rerender } = render(
      <EventCard now={TEST_NOW} event={makeEvent()} onBook={onBook} />,
    )

    expect(screen.getByRole('button')).toBeEnabled()

    rerender(
      <EventCard now={TEST_NOW}
        event={makeEvent({ seats_available: 0 })}
        onBook={onBook}
      />,
    )

    expect(screen.getByRole('button')).toBeDisabled()
  })

  it('displays free ticket prices', () => {
    render(
      <EventCard now={TEST_NOW}
        event={makeEvent({ ticket_price: '0.00' })}
        onBook={vi.fn()}
      />,
    )

    expect(screen.getByText('₹0.00')).toBeInTheDocument()
  })

  it.each([
    ['concert', 'Concert'],
    ['sports', 'Sports'],
    ['theatre', 'Theatre'],
    ['other', 'Other'],
  ] as const)('renders category %s', (category, label) => {
    render(
      <EventCard now={TEST_NOW}
        event={makeEvent({ category })}
        onBook={vi.fn()}
      />,
    )

    expect(screen.getByText(label)).toBeInTheDocument()
  })
})

describe('EventGrid', () => {
  const first = makeEvent({
    id: 1,
    name: 'First event',
  })

  const second = makeEvent({
    id: 2,
    name: 'Second event',
    seats_available: 0,
  })

  it('renders one card for each event', () => {
    render(
      <EventGrid now={TEST_NOW}
        events={[first, second]}
        onBook={vi.fn()}
      />,
    )

    expect(screen.getAllByRole('article')).toHaveLength(2)
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('preserves event order', () => {
    render(
      <EventGrid now={TEST_NOW}
        events={[first, second]}
        onBook={vi.fn()}
      />,
    )

    const cards = screen.getAllByRole('article')

    expect(
      within(cards[0]).getByRole('heading'),
    ).toHaveTextContent(first.name)

    expect(
      within(cards[1]).getByRole('heading'),
    ).toHaveTextContent(second.name)
  })

  it('provides responsive grid classes', () => {
    render(
      <EventGrid now={TEST_NOW} events={[first]} onBook={vi.fn()} />,
    )

    expect(
      screen.getByRole('list', { name: 'Upcoming events' }),
    ).toHaveClass(
      'grid-cols-1',
      'sm:grid-cols-2',
      'lg:grid-cols-3',
    )
  })

  it('forwards the selected event to the parent', async () => {
    const user = userEvent.setup()
    const onBook = vi.fn()

    render(
      <EventGrid now={TEST_NOW} events={[first, second]} onBook={onBook} />,
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Book tickets for First event',
      }),
    )

    expect(onBook).toHaveBeenCalledExactlyOnceWith(first)
  })

  it('handles empty event collections', () => {
    render(
      <EventGrid now={TEST_NOW} events={[]} onBook={vi.fn()} />,
    )

    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })
})
