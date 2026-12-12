from datetime import timedelta
from decimal import Decimal

import pytest
from django.apps import apps
from django.contrib.auth import get_user_model
from django.utils import timezone

from events.models import Event

pytestmark = pytest.mark.django_db


@pytest.fixture
def user():
    return get_user_model().objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )


@pytest.fixture
def event():
    return Event.objects.create(
        event_code="CONCERT-001",
        name="Summer Music Festival",
        venue="City Convention Centre",
        category="concert",
        starts_at=timezone.now() + timedelta(days=30),
        ticket_price=Decimal("499.99"),
        seats_available=100,
    )


@pytest.fixture
def booking_data(user, event):
    return {
        "user": user,
        "event": event,
        "tickets": 3,
        "unit_price": Decimal("499.99"),
        "total_price": Decimal("1499.97"),
    }


def test_booking_can_be_created(booking_data):
    Booking = apps.get_model("bookings", "Booking")

    booking = Booking.objects.create(**booking_data)

    assert booking.pk is not None

    booking.refresh_from_db()

    assert booking.user_id == booking_data["user"].pk
    assert booking.event_id == booking_data["event"].pk
    assert booking.tickets == 3
    assert booking.unit_price == Decimal("499.99")
    assert booking.total_price == Decimal("1499.97")


def test_booking_status_defaults_to_confirmed(booking_data):
    Booking = apps.get_model("bookings", "Booking")

    booking = Booking.objects.create(**booking_data)

    booking.refresh_from_db()

    assert booking.status == "confirmed"


def test_booking_has_automatic_booking_timestamp(booking_data):
    Booking = apps.get_model("bookings", "Booking")

    before = timezone.now()

    booking = Booking.objects.create(**booking_data)
    booking.refresh_from_db()

    after = timezone.now()

    assert before <= booking.booked_at <= after


def test_new_booking_has_no_cancellation_timestamp(booking_data):
    Booking = apps.get_model("bookings", "Booking")

    booking = Booking.objects.create(**booking_data)

    booking.refresh_from_db()

    assert booking.cancelled_at is None


def test_booking_preserves_original_price_after_event_price_change(booking_data, event):
    Booking = apps.get_model("bookings", "Booking")

    booking = Booking.objects.create(**booking_data)

    event.ticket_price = Decimal("799.99")
    event.save(update_fields=["ticket_price"])

    booking.refresh_from_db()

    assert booking.unit_price == Decimal("499.99")
    assert booking.total_price == Decimal("1499.97")


def test_multiple_bookings_can_reference_same_event(booking_data):
    Booking = apps.get_model("bookings", "Booking")

    first_booking = Booking.objects.create(**booking_data)
    second_booking = Booking.objects.create(**booking_data)

    assert first_booking.pk != second_booking.pk

    assert Booking.objects.filter(event=booking_data["event"]).count() == 2


def test_booking_supports_free_events(booking_data):
    Booking = apps.get_model("bookings", "Booking")

    booking_data["event"].ticket_price = Decimal("0.00")
    booking_data["event"].save(update_fields=["ticket_price"])

    booking_data["unit_price"] = Decimal("0.00")
    booking_data["total_price"] = Decimal("0.00")

    booking = Booking.objects.create(**booking_data)

    booking.refresh_from_db()

    assert booking.unit_price == Decimal("0.00")
    assert booking.total_price == Decimal("0.00")
