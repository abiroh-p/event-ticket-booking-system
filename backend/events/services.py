from django.db import transaction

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

    new_inventory = event.seats_available + seats

    if new_inventory > MAX_SEATS:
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
