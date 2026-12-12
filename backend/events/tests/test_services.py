from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone

from events.constants import MAX_SEATS
from events.models import Event
from events.services import add_event_seats

pytestmark = pytest.mark.django_db


@pytest.fixture
def event():
    return Event.objects.create(
        event_code="CONCERT-001",
        name="Music Festival",
        venue="City Convention Centre",
        category="concert",
        starts_at=timezone.now() + timedelta(days=30),
        ticket_price=Decimal("499.99"),
        seats_available=100,
    )


@pytest.mark.parametrize(
    "quantity",
    [
        0,
        -1,
        -10,
        2.5,
        "10",
        None,
        True,
        False,
        MAX_SEATS + 1,
    ],
)
def test_add_seats_service_rejects_invalid_quantity(event, quantity):
    with pytest.raises(ValueError):
        add_event_seats(
            event_id=event.pk,
            seats=quantity,
        )

    event.refresh_from_db()

    assert event.seats_available == 100


def test_add_seats_service_accepts_valid_quantity(event):
    updated_event = add_event_seats(
        event_id=event.pk,
        seats=25,
    )

    event.refresh_from_db()

    assert updated_event.pk == event.pk
    assert updated_event.seats_available == 125
    assert event.seats_available == 125
