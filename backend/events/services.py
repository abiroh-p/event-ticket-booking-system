from django.db import transaction
from django.db.models import Sum

from bookings.models import Booking
from events.constants import MAX_SEATS
from events.models import Event


class InventoryOverflowError(Exception):
    pass


@transaction.atomic
def add_event_seats(*, event_id: int, seats: int) -> Event:
    if (
        isinstance(seats, bool)
        or not isinstance(seats, int)
        or not 1 <= seats <= MAX_SEATS
    ):
        raise ValueError(f"Seat quantity must be an integer between 1 and {MAX_SEATS}.")

    event = Event.objects.select_for_update().get(pk=event_id)

    confirmed_tickets = Booking.objects.filter(
        event_id=event.pk,
        status=Booking.Status.CONFIRMED,
    ).aggregate(total=Sum("tickets", default=0))["total"]

    new_inventory = event.seats_available + seats

    new_capacity = new_inventory + confirmed_tickets

    if new_capacity > MAX_SEATS:
        raise InventoryOverflowError(
            "Adding these seats would exceed the maximum supported seat inventory."
        )

    event.seats_available = new_inventory

    event.save(
        update_fields=[
            "seats_available",
            "updated_at",
        ]
    )

    return event
