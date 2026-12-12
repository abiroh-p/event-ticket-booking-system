from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from bookings.models import Booking
from bookings.services import book_event
from events.constants import MAX_SEATS
from events.models import Event
from events.services import (
    InventoryOverflowError,
    add_event_seats,
)

pytestmark = pytest.mark.django_db


@pytest.fixture
def user():
    return get_user_model().objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )


@pytest.fixture
def event_factory():
    def create_event(seats):
        return Event.objects.create(
            event_code="CONCERT-001",
            name="Summer Music Festival",
            venue="City Convention Centre",
            category="concert",
            starts_at=timezone.now() + timedelta(days=30),
            ticket_price=Decimal("499.99"),
            seats_available=seats,
        )

    return create_event


@pytest.fixture
def admin_client():
    admin = get_user_model().objects.create_superuser(
        email="admin@example.com",
        password="AdminPassword123!",
    )

    client = APIClient()

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(admin)}")

    return client


def test_seats_can_be_added_when_confirmed_bookings_exist(user, event_factory):
    event = event_factory(100)

    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=30,
    )

    add_event_seats(
        event_id=event.pk,
        seats=20,
    )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 90
    assert booking.tickets == 30
    assert booking.status == Booking.Status.CONFIRMED

    assert event.seats_available + booking.tickets == 120


def test_seat_addition_can_reach_exact_maximum_capacity(user, event_factory):
    event = event_factory(MAX_SEATS - 5)

    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=10,
    )

    add_event_seats(
        event_id=event.pk,
        seats=5,
    )

    event.refresh_from_db()

    assert event.seats_available == MAX_SEATS - 10

    assert event.seats_available + booking.tickets == MAX_SEATS


def test_seat_addition_cannot_exceed_effective_capacity(user, event_factory):
    event = event_factory(MAX_SEATS)

    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=10,
    )

    event.refresh_from_db()
    original_updated_at = event.updated_at

    with pytest.raises(InventoryOverflowError):
        add_event_seats(
            event_id=event.pk,
            seats=1,
        )

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == MAX_SEATS - 10
    assert event.updated_at == original_updated_at

    assert booking.tickets == 10
    assert booking.status == Booking.Status.CONFIRMED
    assert Booking.objects.count() == 1


def test_capacity_counts_confirmed_tickets_from_all_users(user, event_factory):
    event = event_factory(MAX_SEATS - 2)

    other_user = get_user_model().objects.create_user(
        email="other@example.com",
        password="SecurePassword123!",
    )

    first = book_event(
        user=user,
        event_id=event.pk,
        tickets=5,
    )

    second = book_event(
        user=other_user,
        event_id=event.pk,
        tickets=10,
    )

    with pytest.raises(InventoryOverflowError):
        add_event_seats(
            event_id=event.pk,
            seats=3,
        )

    event.refresh_from_db()

    assert event.seats_available == MAX_SEATS - 17
    assert Booking.objects.count() == 2

    assert event.seats_available + first.tickets + second.tickets == MAX_SEATS - 2


def test_cancelled_bookings_do_not_consume_capacity(user, event_factory):
    event = event_factory(MAX_SEATS - 5)

    confirmed = book_event(
        user=user,
        event_id=event.pk,
        tickets=10,
    )

    # Construct valid cancelled booking history.
    # Available inventory already represents restored seats.
    cancelled = Booking.objects.create(
        user=user,
        event=event,
        tickets=20,
        unit_price=Decimal("499.99"),
        total_price=Decimal("9999.80"),
    )

    cancelled.status = Booking.Status.CANCELLED
    cancelled.cancelled_at = cancelled.booked_at

    cancelled.save(update_fields=["status", "cancelled_at"])

    add_event_seats(
        event_id=event.pk,
        seats=5,
    )

    event.refresh_from_db()
    cancelled.refresh_from_db()

    assert event.seats_available == MAX_SEATS - 10

    assert event.seats_available + confirmed.tickets == MAX_SEATS

    assert cancelled.status == Booking.Status.CANCELLED
    assert Booking.objects.count() == 2


def test_add_seats_api_rejects_effective_capacity_overflow(
    admin_client, user, event_factory
):
    event = event_factory(MAX_SEATS)

    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=10,
    )

    response = admin_client.post(
        f"/api/events/{event.pk}/add-seats",
        {"seats": 1},
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "seats" in response.data

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == MAX_SEATS - 10
    assert booking.status == Booking.Status.CONFIRMED
    assert booking.tickets == 10
    assert Booking.objects.count() == 1
