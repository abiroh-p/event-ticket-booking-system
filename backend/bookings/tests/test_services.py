from datetime import timedelta
from decimal import Decimal
from importlib import import_module

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone

from bookings.models import Booking
from events.constants import MAX_SEATS
from events.models import Event

pytestmark = pytest.mark.django_db


@pytest.fixture
def service():
    return import_module("bookings.services")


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


def test_user_can_book_tickets(service, user, event):
    booking = service.book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert booking.pk is not None
    assert booking.user_id == user.pk
    assert booking.event_id == event.pk
    assert booking.tickets == 3
    assert booking.status == Booking.Status.CONFIRMED
    assert booking.cancelled_at is None
    assert event.seats_available == 97
    assert Booking.objects.count() == 1


def test_booking_calculates_exact_total_price(service, user, event):
    booking = service.book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    booking.refresh_from_db()

    assert booking.unit_price == Decimal("499.99")
    assert booking.total_price == Decimal("1499.97")


def test_booking_preserves_historical_price(service, user, event):
    booking = service.book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    event.ticket_price = Decimal("799.99")
    event.save(update_fields=["ticket_price"])

    booking.refresh_from_db()

    assert booking.unit_price == Decimal("499.99")
    assert booking.total_price == Decimal("1499.97")


def test_user_can_book_all_remaining_seats(service, user, event):
    booking = service.book_event(
        user=user,
        event_id=event.pk,
        tickets=100,
    )

    event.refresh_from_db()

    assert booking.tickets == 100
    assert event.seats_available == 0


def test_booking_rejects_insufficient_inventory(service, user, event):
    with pytest.raises(service.InsufficientSeatsError):
        service.book_event(
            user=user,
            event_id=event.pk,
            tickets=101,
        )

    event.refresh_from_db()

    assert event.seats_available == 100
    assert Booking.objects.count() == 0


def test_booking_rejects_sold_out_event(service, user, event):
    event.seats_available = 0
    event.save(update_fields=["seats_available"])

    with pytest.raises(service.InsufficientSeatsError):
        service.book_event(
            user=user,
            event_id=event.pk,
            tickets=1,
        )

    event.refresh_from_db()

    assert event.seats_available == 0
    assert Booking.objects.count() == 0


def test_booking_rejects_past_event(service, user, event):
    event.starts_at = timezone.now() - timedelta(days=1)
    event.save(update_fields=["starts_at"])

    with pytest.raises(service.EventNotBookableError):
        service.book_event(
            user=user,
            event_id=event.pk,
            tickets=3,
        )

    event.refresh_from_db()

    assert event.seats_available == 100
    assert Booking.objects.count() == 0


def test_booking_rejects_event_at_start_time(service, user, event, monkeypatch):
    now = timezone.now()

    event.starts_at = now
    event.save(update_fields=["starts_at"])

    monkeypatch.setattr(timezone, "now", lambda: now)

    with pytest.raises(service.EventNotBookableError):
        service.book_event(
            user=user,
            event_id=event.pk,
            tickets=3,
        )

    event.refresh_from_db()

    assert event.seats_available == 100
    assert Booking.objects.count() == 0


def test_booking_rejects_nonexistent_event(service, user):
    with pytest.raises(Event.DoesNotExist):
        service.book_event(
            user=user,
            event_id=999999,
            tickets=3,
        )

    assert Booking.objects.count() == 0


@pytest.mark.parametrize(
    "tickets",
    [
        0,
        -1,
        -10,
        2.5,
        "3",
        None,
        True,
        False,
        MAX_SEATS + 1,
    ],
)
def test_booking_rejects_invalid_ticket_quantity(service, user, event, tickets):
    with pytest.raises(ValueError):
        service.book_event(
            user=user,
            event_id=event.pk,
            tickets=tickets,
        )

    event.refresh_from_db()

    assert event.seats_available == 100
    assert Booking.objects.count() == 0


def test_user_can_book_free_event(service, user, event):
    event.ticket_price = Decimal("0.00")
    event.save(update_fields=["ticket_price"])

    booking = service.book_event(
        user=user,
        event_id=event.pk,
        tickets=5,
    )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert booking.unit_price == Decimal("0.00")
    assert booking.total_price == Decimal("0.00")
    assert event.seats_available == 95


def test_multiple_bookings_accumulate_inventory_deduction(service, user, event):
    first_booking = service.book_event(
        user=user,
        event_id=event.pk,
        tickets=20,
    )

    second_booking = service.book_event(
        user=user,
        event_id=event.pk,
        tickets=30,
    )

    event.refresh_from_db()

    assert first_booking.pk != second_booking.pk
    assert event.seats_available == 50
    assert Booking.objects.count() == 2


def test_failed_booking_preserves_existing_booking(service, user, event):
    existing_booking = service.book_event(
        user=user,
        event_id=event.pk,
        tickets=80,
    )

    with pytest.raises(service.InsufficientSeatsError):
        service.book_event(
            user=user,
            event_id=event.pk,
            tickets=30,
        )

    event.refresh_from_db()
    existing_booking.refresh_from_db()

    assert event.seats_available == 20
    assert Booking.objects.count() == 1
    assert existing_booking.tickets == 80
    assert existing_booking.status == Booking.Status.CONFIRMED


def test_booking_does_not_modify_unrelated_events(service, user, event):
    other_event = Event.objects.create(
        event_code="CONCERT-002",
        name="Another Music Festival",
        venue="Town Hall",
        category="concert",
        starts_at=timezone.now() + timedelta(days=40),
        ticket_price=Decimal("299.00"),
        seats_available=50,
    )

    service.book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    event.refresh_from_db()
    other_event.refresh_from_db()

    assert event.seats_available == 97
    assert other_event.seats_available == 50


def test_booking_supports_maximum_quantity_and_price(service, user, event):
    event.seats_available = MAX_SEATS
    event.ticket_price = Decimal("99999999.99")

    event.save(
        update_fields=[
            "seats_available",
            "ticket_price",
        ]
    )

    booking = service.book_event(
        user=user,
        event_id=event.pk,
        tickets=MAX_SEATS,
    )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert booking.tickets == MAX_SEATS
    assert booking.total_price == (Decimal("99999999.99") * MAX_SEATS)
    assert event.seats_available == 0
