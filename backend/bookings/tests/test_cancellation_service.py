from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone

from bookings.models import Booking
from bookings.services import (
    BookingAlreadyCancelledError,
    BookingNotCancellableError,
    CancellationInventoryOverflowError,
    book_event,
    cancel_booking,
)
from events.constants import MAX_SEATS
from events.models import Event
from events.services import add_event_seats

pytestmark = pytest.mark.django_db


@pytest.fixture
def user():
    return get_user_model().objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )


@pytest.fixture
def other_user():
    return get_user_model().objects.create_user(
        email="other@example.com",
        password="SecurePassword123!",
    )


@pytest.fixture
def admin():
    return get_user_model().objects.create_superuser(
        email="admin@example.com",
        password="AdminPassword123!",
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


def test_owner_can_cancel_booking(user, event, booking):
    event.refresh_from_db()

    assert event.seats_available == 97

    cancelled = cancel_booking(
        user=user,
        booking_id=booking.pk,
    )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert cancelled.pk == booking.pk
    assert cancelled.status == Booking.Status.CANCELLED
    assert booking.status == Booking.Status.CANCELLED
    assert booking.cancelled_at is not None
    assert booking.cancelled_at >= booking.booked_at
    assert booking.cancelled_at < event.starts_at

    assert event.seats_available == 100
    assert Booking.objects.count() == 1


def test_user_cannot_cancel_another_users_booking(other_user, event, booking):
    with pytest.raises(Booking.DoesNotExist):
        cancel_booking(
            user=other_user,
            booking_id=booking.pk,
        )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 97
    assert booking.status == Booking.Status.CONFIRMED
    assert booking.cancelled_at is None


def test_admin_cannot_cancel_another_users_booking(admin, event, booking):
    with pytest.raises(Booking.DoesNotExist):
        cancel_booking(
            user=admin,
            booking_id=booking.pk,
        )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 97
    assert booking.status == Booking.Status.CONFIRMED
    assert booking.cancelled_at is None


def test_cancelling_nonexistent_booking_raises_not_found(user):
    with pytest.raises(Booking.DoesNotExist):
        cancel_booking(
            user=user,
            booking_id=999999,
        )

    assert Booking.objects.count() == 0


def test_booking_cannot_be_cancelled_twice(user, event, booking):
    first = cancel_booking(
        user=user,
        booking_id=booking.pk,
    )

    original_cancelled_at = first.cancelled_at

    event.refresh_from_db()

    original_updated_at = event.updated_at

    with pytest.raises(BookingAlreadyCancelledError):
        cancel_booking(
            user=user,
            booking_id=booking.pk,
        )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 100
    assert event.updated_at == original_updated_at
    assert booking.status == Booking.Status.CANCELLED
    assert booking.cancelled_at == original_cancelled_at
    assert Booking.objects.count() == 1


def test_booking_for_past_event_cannot_be_cancelled(user, event, booking):
    event.starts_at = timezone.now() - timedelta(days=1)
    event.save(update_fields=["starts_at"])

    with pytest.raises(BookingNotCancellableError):
        cancel_booking(
            user=user,
            booking_id=booking.pk,
        )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 97
    assert booking.status == Booking.Status.CONFIRMED
    assert booking.cancelled_at is None


def test_booking_cannot_be_cancelled_at_event_start_time(
    user, event, booking, monkeypatch
):
    now = timezone.now()

    event.starts_at = now
    event.save(update_fields=["starts_at"])

    monkeypatch.setattr(
        timezone,
        "now",
        lambda: now,
    )

    with pytest.raises(BookingNotCancellableError):
        cancel_booking(
            user=user,
            booking_id=booking.pk,
        )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 97
    assert booking.status == Booking.Status.CONFIRMED
    assert booking.cancelled_at is None


def test_cancellation_preserves_historical_booking_data(user, event, booking):
    original_booked_at = booking.booked_at

    event.ticket_price = Decimal("799.99")
    event.save(update_fields=["ticket_price"])

    cancel_booking(
        user=user,
        booking_id=booking.pk,
    )

    booking.refresh_from_db()

    assert booking.user_id == user.pk
    assert booking.event_id == event.pk
    assert booking.tickets == 3
    assert booking.unit_price == Decimal("499.99")
    assert booking.total_price == Decimal("1499.97")
    assert booking.booked_at == original_booked_at
    assert booking.status == Booking.Status.CANCELLED


def test_cancellation_does_not_modify_other_bookings(user, other_user, event, booking):
    other_booking = book_event(
        user=other_user,
        event_id=event.pk,
        tickets=5,
    )

    cancel_booking(
        user=user,
        booking_id=booking.pk,
    )

    event.refresh_from_db()
    booking.refresh_from_db()
    other_booking.refresh_from_db()

    assert event.seats_available == 95
    assert booking.status == Booking.Status.CANCELLED
    assert other_booking.status == Booking.Status.CONFIRMED
    assert other_booking.cancelled_at is None
    assert other_booking.tickets == 5
    assert Booking.objects.count() == 2


def test_cancellation_can_restore_maximum_capacity(user, event):
    event.seats_available = MAX_SEATS - 5
    event.save(update_fields=["seats_available"])

    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=10,
    )

    add_event_seats(
        event_id=event.pk,
        seats=5,
    )

    cancel_booking(
        user=user,
        booking_id=booking.pk,
    )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == MAX_SEATS
    assert booking.status == Booking.Status.CANCELLED


def test_free_event_booking_can_be_cancelled(user, event):
    event.ticket_price = Decimal("0.00")
    event.save(update_fields=["ticket_price"])

    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=5,
    )

    cancel_booking(
        user=user,
        booking_id=booking.pk,
    )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 100
    assert booking.unit_price == Decimal("0.00")
    assert booking.total_price == Decimal("0.00")
    assert booking.status == Booking.Status.CANCELLED


def test_cancellation_rejects_preexisting_inventory_overflow(user, event, booking):
    # Simulate inconsistent legacy data that bypassed
    # the seat-addition service's capacity invariant.
    Event.objects.filter(pk=event.pk).update(seats_available=MAX_SEATS)

    with pytest.raises(CancellationInventoryOverflowError):
        cancel_booking(
            user=user,
            booking_id=booking.pk,
        )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == MAX_SEATS
    assert booking.status == Booking.Status.CONFIRMED
    assert booking.cancelled_at is None
