from datetime import timedelta
from decimal import Decimal

import pytest
from django.apps import apps
from django.utils import timezone


@pytest.fixture
def event_data():
    return {
        "event_code": "CONCERT-001",
        "name": "Summer Music Festival",
        "venue": "City Convention Centre",
        "category": "concert",
        "starts_at": timezone.now() + timedelta(days=30),
        "ticket_price": Decimal("499.99"),
        "seats_available": 100,
    }


@pytest.mark.django_db
def test_event_can_be_created(event_data):
    Event = apps.get_model("events", "Event")

    event = Event.objects.create(**event_data)

    assert event.pk is not None

    event.refresh_from_db()

    assert event.event_code == event_data["event_code"]
    assert event.name == event_data["name"]
    assert event.venue == event_data["venue"]
    assert event.category == event_data["category"]
    assert event.starts_at == event_data["starts_at"]
    assert event.ticket_price == event_data["ticket_price"]
    assert event.seats_available == event_data["seats_available"]


@pytest.mark.django_db
def test_event_ticket_price_preserves_decimal_precision(event_data):
    Event = apps.get_model("events", "Event")

    event = Event.objects.create(**event_data)
    event.refresh_from_db()

    assert isinstance(event.ticket_price, Decimal)
    assert event.ticket_price == Decimal("499.99")


@pytest.mark.django_db
def test_event_can_have_zero_available_seats(event_data):
    Event = apps.get_model("events", "Event")

    event_data["seats_available"] = 0

    event = Event.objects.create(**event_data)
    event.refresh_from_db()

    assert event.seats_available == 0


@pytest.mark.django_db
def test_event_has_creation_and_update_timestamps(event_data):
    Event = apps.get_model("events", "Event")

    event = Event.objects.create(**event_data)

    assert event.created_at is not None
    assert event.updated_at is not None
