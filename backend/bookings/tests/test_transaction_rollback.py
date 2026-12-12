from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.db import IntegrityError
from django.utils import timezone

from bookings.models import Booking
from bookings.services import book_event
from events.models import Event

pytestmark = pytest.mark.django_db(transaction=True)


class SimulatedBookingFailure(Exception):
    pass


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


def test_booking_creation_failure_restores_inventory(user, event, monkeypatch):
    original_updated_at = event.updated_at

    def fail_booking_creation(**kwargs):
        current_event = Event.objects.get(pk=event.pk)

        # Confirm inventory was already deducted.
        assert current_event.seats_available == 97

        raise SimulatedBookingFailure("Simulated booking creation failure.")

    monkeypatch.setattr(
        Booking.objects,
        "create",
        fail_booking_creation,
    )

    with pytest.raises(SimulatedBookingFailure):
        book_event(
            user=user,
            event_id=event.pk,
            tickets=3,
        )

    event.refresh_from_db()

    assert event.seats_available == 100
    assert event.updated_at == original_updated_at
    assert Booking.objects.count() == 0


def test_database_integrity_failure_restores_inventory(user, event, monkeypatch):
    original_create = Booking.objects.create
    original_updated_at = event.updated_at

    def create_invalid_booking(**kwargs):
        current_event = Event.objects.get(pk=event.pk)

        assert current_event.seats_available == 97

        # Deliberately violate total price consistency.
        kwargs["total_price"] = Decimal("0.01")

        return original_create(**kwargs)

    monkeypatch.setattr(
        Booking.objects,
        "create",
        create_invalid_booking,
    )

    with pytest.raises(IntegrityError) as captured:
        book_event(
            user=user,
            event_id=event.pk,
            tickets=3,
        )

    database_error = captured.value.__cause__

    assert database_error.sqlstate == "23514"
    assert database_error.diag.constraint_name == "bookings_consistent_total_price"

    event.refresh_from_db()

    assert event.seats_available == 100
    assert event.updated_at == original_updated_at
    assert Booking.objects.count() == 0


def test_failure_after_booking_insert_rolls_back_both_writes(user, event, monkeypatch):
    original_create = Booking.objects.create

    def create_then_fail(**kwargs):
        booking = original_create(**kwargs)

        assert Booking.objects.filter(pk=booking.pk).exists()

        current_event = Event.objects.get(pk=event.pk)

        assert current_event.seats_available == 97

        raise SimulatedBookingFailure("Failure after booking insertion.")

    monkeypatch.setattr(
        Booking.objects,
        "create",
        create_then_fail,
    )

    with pytest.raises(SimulatedBookingFailure):
        book_event(
            user=user,
            event_id=event.pk,
            tickets=3,
        )

    event.refresh_from_db()

    assert event.seats_available == 100
    assert Booking.objects.count() == 0


def test_failed_transaction_preserves_previous_bookings(user, event, monkeypatch):
    existing_booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=20,
    )

    event.refresh_from_db()

    assert event.seats_available == 80

    original_updated_at = event.updated_at

    def fail_booking_creation(**kwargs):
        current_event = Event.objects.get(pk=event.pk)

        assert current_event.seats_available == 70

        raise SimulatedBookingFailure("Second booking failed.")

    monkeypatch.setattr(
        Booking.objects,
        "create",
        fail_booking_creation,
    )

    with pytest.raises(SimulatedBookingFailure):
        book_event(
            user=user,
            event_id=event.pk,
            tickets=10,
        )

    event.refresh_from_db()
    existing_booking.refresh_from_db()

    assert event.seats_available == 80
    assert event.updated_at == original_updated_at

    assert Booking.objects.count() == 1
    assert existing_booking.tickets == 20
    assert existing_booking.total_price == Decimal("9999.80")
    assert existing_booking.status == Booking.Status.CONFIRMED


def test_booking_can_succeed_after_failed_transaction(user, event, monkeypatch):
    def fail_booking_creation(**kwargs):
        raise SimulatedBookingFailure("Temporary booking failure.")

    with monkeypatch.context() as patch:
        patch.setattr(
            Booking.objects,
            "create",
            fail_booking_creation,
        )

        with pytest.raises(SimulatedBookingFailure):
            book_event(
                user=user,
                event_id=event.pk,
                tickets=3,
            )

    event.refresh_from_db()

    assert event.seats_available == 100
    assert Booking.objects.count() == 0

    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 97
    assert Booking.objects.count() == 1
    assert booking.tickets == 3
    assert booking.total_price == Decimal("1499.97")
    assert booking.status == Booking.Status.CONFIRMED
