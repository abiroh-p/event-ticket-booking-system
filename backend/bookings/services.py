from django.db import transaction
from django.utils import timezone

from bookings.models import Booking
from events.constants import MAX_SEATS
from events.models import Event


class EventNotBookableError(Exception):
    pass


class InsufficientSeatsError(Exception):
    pass


@transaction.atomic
def book_event(*, user, event_id: int, tickets: int) -> Booking:
    if (
        isinstance(tickets, bool)
        or not isinstance(tickets, int)
        or not 1 <= tickets <= MAX_SEATS
    ):
        raise ValueError(
            f"Ticket quantity must be an integer between 1 and {MAX_SEATS}."
        )

    event = Event.objects.select_for_update().get(pk=event_id)

    if event.starts_at <= timezone.now():
        raise EventNotBookableError(
            "Bookings are not allowed after the event has started."
        )

    if tickets > event.seats_available:
        raise InsufficientSeatsError(
            f"Only {event.seats_available} seats are available."
        )

    unit_price = event.ticket_price
    total_price = unit_price * tickets

    event.seats_available -= tickets

    event.save(
        update_fields=[
            "seats_available",
            "updated_at",
        ]
    )

    return Booking.objects.create(
        user=user,
        event=event,
        tickets=tickets,
        unit_price=unit_price,
        total_price=total_price,
        status=Booking.Status.CONFIRMED,
    )


class BookingAlreadyCancelledError(Exception):
    pass


class BookingNotCancellableError(Exception):
    pass


class CancellationInventoryOverflowError(Exception):
    pass


def cancel_booking(*, user, booking_id: int) -> Booking:
    raise NotImplementedError
