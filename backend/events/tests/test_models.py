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


@pytest.mark.django_db
def test_duplicate_event_code_is_rejected(event_data):
    from django.db import IntegrityError, transaction

    Event = apps.get_model("events", "Event")

    Event.objects.create(**event_data)

    with pytest.raises(IntegrityError), transaction.atomic():
        Event.objects.create(**event_data)


@pytest.mark.django_db
def test_duplicate_event_code_is_rejected_on_update(event_data):
    from django.db import IntegrityError, transaction

    Event = apps.get_model("events", "Event")

    first_event = Event.objects.create(**event_data)

    event_data["event_code"] = "CONCERT-002"
    second_event = Event.objects.create(**event_data)

    with pytest.raises(IntegrityError), transaction.atomic():
        second_event.event_code = first_event.event_code
        second_event.save(update_fields=["event_code"])

    second_event.refresh_from_db()

    assert second_event.event_code == "CONCERT-002"


@pytest.mark.django_db
def test_negative_ticket_price_is_rejected(event_data):
    from django.db import IntegrityError, transaction

    Event = apps.get_model("events", "Event")

    event_data["ticket_price"] = Decimal("-1.00")

    with pytest.raises(IntegrityError), transaction.atomic():
        Event.objects.create(**event_data)


@pytest.mark.django_db
def test_zero_ticket_price_is_allowed(event_data):
    Event = apps.get_model("events", "Event")

    event_data["ticket_price"] = Decimal("0.00")

    event = Event.objects.create(**event_data)
    event.refresh_from_db()

    assert event.ticket_price == Decimal("0.00")


@pytest.mark.django_db
def test_negative_available_seats_are_rejected(event_data):
    from django.db import IntegrityError, transaction

    Event = apps.get_model("events", "Event")

    event_data["seats_available"] = -1

    with pytest.raises(IntegrityError), transaction.atomic():
        Event.objects.create(**event_data)


@pytest.mark.django_db
def test_invalid_event_category_is_rejected_by_database(event_data):
    from django.db import IntegrityError, transaction

    Event = apps.get_model("events", "Event")

    event_data["category"] = "invalid-category"

    with pytest.raises(IntegrityError), transaction.atomic():
        Event.objects.create(**event_data)
