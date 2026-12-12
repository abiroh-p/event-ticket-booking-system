from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.db import IntegrityError
from django.utils import timezone

from bookings.models import Booking
from bookings.services import book_event, cancel_booking
from events.models import Event

pytestmark = pytest.mark.django_db(transaction=True)


class SimulatedCancellationFailure(Exception):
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


@pytest.fixture
def booking(user, event):
    return book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )


def assert_cancellation_rolled_back(event, booking, original_updated_at):
    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 97
    assert event.updated_at == original_updated_at
    assert booking.status == Booking.Status.CONFIRMED
    assert booking.cancelled_at is None
    assert booking.tickets == 3
    assert booking.unit_price == Decimal("499.99")
    assert booking.total_price == Decimal("1499.97")
    assert Booking.objects.count() == 1


def test_booking_update_failure_rolls_back_inventory(user, event, booking, monkeypatch):
    event.refresh_from_db()
    original_updated_at = event.updated_at

    def fail_booking_update(instance, *args, **kwargs):
        current_event = Event.objects.get(pk=event.pk)

        # Verify inventory was already restored.
        assert current_event.seats_available == 100
        assert instance.status == Booking.Status.CANCELLED

        raise SimulatedCancellationFailure("Simulated booking update failure.")

    monkeypatch.setattr(
        Booking,
        "save",
        fail_booking_update,
    )

    with pytest.raises(SimulatedCancellationFailure):
        cancel_booking(
            user=user,
            booking_id=booking.pk,
        )

    assert_cancellation_rolled_back(event, booking, original_updated_at)


def test_database_constraint_failure_rolls_back_cancellation(
    user, event, booking, monkeypatch
):
    event.refresh_from_db()
    original_updated_at = event.updated_at
    original_save = Booking.save

    def save_invalid_cancellation(instance, *args, **kwargs):
        current_event = Event.objects.get(pk=event.pk)

        assert current_event.seats_available == 100

        # Deliberately violate cancellation chronology.
        instance.cancelled_at = instance.booked_at - timedelta(seconds=1)

        return original_save(instance, *args, **kwargs)

    monkeypatch.setattr(
        Booking,
        "save",
        save_invalid_cancellation,
    )

    with pytest.raises(IntegrityError) as captured:
        cancel_booking(
            user=user,
            booking_id=booking.pk,
        )

    database_error = captured.value.__cause__

    assert database_error.sqlstate == "23514"

    assert database_error.diag.constraint_name == "bookings_valid_cancellation_time"

    assert_cancellation_rolled_back(event, booking, original_updated_at)


def test_failure_after_booking_update_rolls_back_both_writes(
    user, event, booking, monkeypatch
):
    event.refresh_from_db()
    original_updated_at = event.updated_at
    original_save = Booking.save

    def save_then_fail(instance, *args, **kwargs):
        original_save(instance, *args, **kwargs)

        current_booking = Booking.objects.get(pk=booking.pk)

        current_event = Event.objects.get(pk=event.pk)

        assert current_event.seats_available == 100
        assert current_booking.status == Booking.Status.CANCELLED
        assert current_booking.cancelled_at is not None

        raise SimulatedCancellationFailure("Failure after cancellation update.")

    monkeypatch.setattr(
        Booking,
        "save",
        save_then_fail,
    )

    with pytest.raises(SimulatedCancellationFailure):
        cancel_booking(
            user=user,
            booking_id=booking.pk,
        )

    assert_cancellation_rolled_back(event, booking, original_updated_at)


def test_failed_cancellation_preserves_previous_cancellations(
    user, event, booking, monkeypatch
):
    previous_booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=20,
    )

    cancel_booking(
        user=user,
        booking_id=previous_booking.pk,
    )

    previous_booking.refresh_from_db()
    event.refresh_from_db()

    previous_cancelled_at = previous_booking.cancelled_at
    original_updated_at = event.updated_at

    assert event.seats_available == 97

    def fail_booking_update(instance, *args, **kwargs):
        current_event = Event.objects.get(pk=event.pk)

        assert current_event.seats_available == 100

        raise SimulatedCancellationFailure("Second cancellation failed.")

    monkeypatch.setattr(
        Booking,
        "save",
        fail_booking_update,
    )

    with pytest.raises(SimulatedCancellationFailure):
        cancel_booking(
            user=user,
            booking_id=booking.pk,
        )

    event.refresh_from_db()
    booking.refresh_from_db()
    previous_booking.refresh_from_db()

    assert event.seats_available == 97
    assert event.updated_at == original_updated_at

    assert booking.status == Booking.Status.CONFIRMED
    assert booking.cancelled_at is None

    assert previous_booking.status == Booking.Status.CANCELLED
    assert previous_booking.cancelled_at == previous_cancelled_at
    assert previous_booking.tickets == 20
    assert previous_booking.total_price == Decimal("9999.80")

    assert Booking.objects.count() == 2


def test_cancellation_can_succeed_after_failed_transaction(
    user, event, booking, monkeypatch
):
    event.refresh_from_db()
    original_updated_at = event.updated_at

    def fail_booking_update(instance, *args, **kwargs):
        current_event = Event.objects.get(pk=event.pk)

        assert current_event.seats_available == 100

        raise SimulatedCancellationFailure("Temporary cancellation failure.")

    with monkeypatch.context() as patch:
        patch.setattr(
            Booking,
            "save",
            fail_booking_update,
        )

        with pytest.raises(SimulatedCancellationFailure):
            cancel_booking(
                user=user,
                booking_id=booking.pk,
            )

    assert_cancellation_rolled_back(event, booking, original_updated_at)

    cancelled = cancel_booking(
        user=user,
        booking_id=booking.pk,
    )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert cancelled.pk == booking.pk
    assert event.seats_available == 100
    assert booking.status == Booking.Status.CANCELLED
    assert booking.cancelled_at is not None
    assert booking.total_price == Decimal("1499.97")
    assert Booking.objects.count() == 1
