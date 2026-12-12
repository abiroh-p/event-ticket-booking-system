from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models.deletion import ProtectedError
from django.utils import timezone

from bookings.models import Booking
from events.constants import MAX_SEATS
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
        name="Music Festival",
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


def assert_constraint_violation(data, constraint_name):
    with pytest.raises(IntegrityError) as captured:
        with transaction.atomic():
            Booking.objects.create(**data)

    database_error = captured.value.__cause__

    assert database_error.sqlstate == "23514"
    assert database_error.diag.constraint_name == constraint_name


@pytest.mark.parametrize("tickets", [0, -1])
def test_booking_requires_positive_ticket_quantity(booking_data, tickets):
    booking_data["tickets"] = tickets
    booking_data["unit_price"] = Decimal("0.00")
    booking_data["total_price"] = Decimal("0.00")

    assert_constraint_violation(
        booking_data,
        "bookings_positive_tickets",
    )


def test_booking_rejects_negative_unit_price(booking_data):
    booking_data["unit_price"] = Decimal("-1.00")
    booking_data["total_price"] = Decimal("3.00")

    with pytest.raises(IntegrityError):
        with transaction.atomic():
            Booking.objects.create(**booking_data)


def test_booking_rejects_negative_total_price(booking_data):
    booking_data["total_price"] = Decimal("-1.00")

    with pytest.raises(IntegrityError):
        with transaction.atomic():
            Booking.objects.create(**booking_data)


@pytest.mark.parametrize(
    "total_price",
    [
        Decimal("1499.96"),
        Decimal("1499.98"),
        Decimal("0.00"),
    ],
)
def test_booking_rejects_inconsistent_total_price(booking_data, total_price):
    booking_data["total_price"] = total_price

    assert_constraint_violation(
        booking_data,
        "bookings_consistent_total_price",
    )


def test_booking_rejects_invalid_status(booking_data):
    booking_data["status"] = "pending"

    assert_constraint_violation(
        booking_data,
        "bookings_valid_status",
    )


def test_confirmed_booking_cannot_have_cancellation_timestamp(
    booking_data,
):
    booking = Booking.objects.create(**booking_data)

    with pytest.raises(IntegrityError):
        with transaction.atomic():
            Booking.objects.filter(pk=booking.pk).update(
                cancelled_at=timezone.now(),
            )

    booking.refresh_from_db()

    assert booking.cancelled_at is None


def test_cancelled_booking_requires_cancellation_timestamp(
    booking_data,
):
    booking_data["status"] = Booking.Status.CANCELLED

    assert_constraint_violation(
        booking_data,
        "bookings_consistent_cancellation_state",
    )


def test_cancellation_cannot_precede_booking_timestamp(
    booking_data,
):
    booking = Booking.objects.create(**booking_data)

    with pytest.raises(IntegrityError) as captured:
        with transaction.atomic():
            Booking.objects.filter(pk=booking.pk).update(
                status=Booking.Status.CANCELLED,
                cancelled_at=(booking.booked_at - timedelta(seconds=1)),
            )

    database_error = captured.value.__cause__

    assert database_error.sqlstate == "23514"
    assert database_error.diag.constraint_name == "bookings_valid_cancellation_time"

    booking.refresh_from_db()

    assert booking.status == Booking.Status.CONFIRMED
    assert booking.cancelled_at is None


def test_valid_cancellation_state_can_be_persisted(
    booking_data,
):
    booking = Booking.objects.create(**booking_data)

    cancelled_at = timezone.now()

    Booking.objects.filter(pk=booking.pk).update(
        status=Booking.Status.CANCELLED,
        cancelled_at=cancelled_at,
    )

    booking.refresh_from_db()

    assert booking.status == Booking.Status.CANCELLED
    assert booking.cancelled_at == cancelled_at


def test_booking_supports_maximum_theoretical_total_price(
    booking_data,
):
    unit_price = Decimal("99999999.99")
    total_price = unit_price * MAX_SEATS

    booking_data.update(
        tickets=MAX_SEATS,
        unit_price=unit_price,
        total_price=total_price,
    )

    booking = Booking.objects.create(**booking_data)

    booking.refresh_from_db()

    assert booking.tickets == MAX_SEATS
    assert booking.unit_price == unit_price
    assert booking.total_price == total_price


def test_event_with_booking_cannot_be_deleted(booking_data, event):
    booking = Booking.objects.create(**booking_data)

    with pytest.raises(ProtectedError):
        event.delete()

    assert Event.objects.filter(pk=event.pk).exists()
    assert Booking.objects.filter(pk=booking.pk).exists()


def test_user_with_booking_cannot_be_deleted(booking_data, user):
    booking = Booking.objects.create(**booking_data)

    with pytest.raises(ProtectedError):
        user.delete()

    assert get_user_model().objects.filter(pk=user.pk).exists()

    assert Booking.objects.filter(pk=booking.pk).exists()
