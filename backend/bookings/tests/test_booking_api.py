from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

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
def customer_client(user):
    client = APIClient()

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(user)}")

    return client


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


def booking_url(event_id):
    return f"/api/events/{event_id}/book"


def test_authenticated_user_can_book_tickets(customer_client, user, event):
    response = customer_client.post(
        booking_url(event.pk),
        {"tickets": 3},
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED

    booking = Booking.objects.get(pk=response.data["id"])

    event.refresh_from_db()

    assert booking.user_id == user.pk
    assert booking.event_id == event.pk
    assert booking.tickets == 3
    assert booking.status == Booking.Status.CONFIRMED
    assert event.seats_available == 97
    assert Booking.objects.count() == 1


def test_booking_response_contains_expected_fields(customer_client, user, event):
    response = customer_client.post(
        booking_url(event.pk),
        {"tickets": 3},
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED

    assert response.data["id"] is not None
    assert response.data["user"] == user.pk
    assert response.data["event"] == event.pk
    assert response.data["tickets"] == 3
    assert response.data["unit_price"] == "499.99"
    assert response.data["total_price"] == "1499.97"
    assert response.data["status"] == "confirmed"
    assert response.data["booked_at"] is not None
    assert response.data["cancelled_at"] is None


def test_unauthenticated_user_cannot_book(event):
    client = APIClient()

    response = client.post(
        booking_url(event.pk),
        {"tickets": 3},
        format="json",
    )

    assert response.status_code == status.HTTP_401_UNAUTHORIZED

    event.refresh_from_db()

    assert event.seats_available == 100
    assert Booking.objects.count() == 0


def test_booking_nonexistent_event_returns_not_found(
    customer_client,
):
    response = customer_client.post(
        booking_url(999999),
        {"tickets": 3},
        format="json",
    )

    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert Booking.objects.count() == 0


@pytest.mark.parametrize(
    "tickets",
    [
        0,
        -1,
        -10,
        2.5,
        3.0,
        "3",
        "invalid",
        None,
        True,
        False,
        MAX_SEATS + 1,
    ],
)
def test_booking_rejects_invalid_ticket_quantity(customer_client, event, tickets):
    response = customer_client.post(
        booking_url(event.pk),
        {"tickets": tickets},
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "tickets" in response.data

    event.refresh_from_db()

    assert event.seats_available == 100
    assert Booking.objects.count() == 0


def test_booking_requires_ticket_quantity(customer_client, event):
    response = customer_client.post(
        booking_url(event.pk),
        {},
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "tickets" in response.data

    event.refresh_from_db()

    assert event.seats_available == 100
    assert Booking.objects.count() == 0


def test_booking_rejects_insufficient_seats(customer_client, event):
    response = customer_client.post(
        booking_url(event.pk),
        {"tickets": 101},
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "tickets" in response.data

    event.refresh_from_db()

    assert event.seats_available == 100
    assert Booking.objects.count() == 0


def test_booking_rejects_sold_out_event(customer_client, event):
    event.seats_available = 0
    event.save(update_fields=["seats_available"])

    response = customer_client.post(
        booking_url(event.pk),
        {"tickets": 1},
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST

    event.refresh_from_db()

    assert event.seats_available == 0
    assert Booking.objects.count() == 0


def test_booking_rejects_past_event(customer_client, event):
    event.starts_at = timezone.now() - timedelta(days=1)
    event.save(update_fields=["starts_at"])

    response = customer_client.post(
        booking_url(event.pk),
        {"tickets": 3},
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST

    event.refresh_from_db()

    assert event.seats_available == 100
    assert Booking.objects.count() == 0


def test_booking_rejects_event_at_start_time(customer_client, event, monkeypatch):
    now = timezone.now()

    event.starts_at = now
    event.save(update_fields=["starts_at"])

    monkeypatch.setattr(timezone, "now", lambda: now)

    response = customer_client.post(
        booking_url(event.pk),
        {"tickets": 3},
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST

    event.refresh_from_db()

    assert event.seats_available == 100
    assert Booking.objects.count() == 0


def test_customer_can_book_all_remaining_seats(customer_client, event):
    response = customer_client.post(
        booking_url(event.pk),
        {"tickets": 100},
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED

    event.refresh_from_db()

    assert event.seats_available == 0
    assert response.data["tickets"] == 100


def test_customer_can_book_free_event(customer_client, event):
    event.ticket_price = Decimal("0.00")
    event.save(update_fields=["ticket_price"])

    response = customer_client.post(
        booking_url(event.pk),
        {"tickets": 3},
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED
    assert response.data["unit_price"] == "0.00"
    assert response.data["total_price"] == "0.00"

    event.refresh_from_db()

    assert event.seats_available == 97


def test_booking_uses_authenticated_user_and_server_prices(
    customer_client, user, event
):
    other_user = get_user_model().objects.create_user(
        email="other@example.com",
        password="SecurePassword123!",
    )

    response = customer_client.post(
        booking_url(event.pk),
        {
            "tickets": 3,
            "user": other_user.pk,
            "unit_price": "0.01",
            "total_price": "0.03",
            "status": "cancelled",
        },
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED

    booking = Booking.objects.get(pk=response.data["id"])

    assert booking.user_id == user.pk
    assert booking.unit_price == Decimal("499.99")
    assert booking.total_price == Decimal("1499.97")
    assert booking.status == Booking.Status.CONFIRMED

    event.refresh_from_db()

    assert event.seats_available == 97


def test_booking_uses_event_from_url(customer_client, event):
    other_event = Event.objects.create(
        event_code="CONCERT-002",
        name="Another Music Festival",
        venue="Town Hall",
        category="concert",
        starts_at=timezone.now() + timedelta(days=40),
        ticket_price=Decimal("299.00"),
        seats_available=50,
    )

    response = customer_client.post(
        booking_url(event.pk),
        {
            "tickets": 3,
            "event": other_event.pk,
        },
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED

    booking = Booking.objects.get(pk=response.data["id"])

    event.refresh_from_db()
    other_event.refresh_from_db()

    assert booking.event_id == event.pk
    assert event.seats_available == 97
    assert other_event.seats_available == 50


def test_booking_preserves_historical_price(customer_client, event):
    response = customer_client.post(
        booking_url(event.pk),
        {"tickets": 3},
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED

    event.ticket_price = Decimal("799.99")
    event.save(update_fields=["ticket_price"])

    booking = Booking.objects.get(pk=response.data["id"])

    assert booking.unit_price == Decimal("499.99")
    assert booking.total_price == Decimal("1499.97")


def test_booking_updates_available_seats_in_event_listing(customer_client, event):
    response = customer_client.post(
        booking_url(event.pk),
        {"tickets": 3},
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED

    listing = customer_client.get("/api/events")

    assert listing.status_code == status.HTTP_200_OK
    assert len(listing.data) == 1
    assert listing.data[0]["seats_available"] == 97


def test_repeated_bookings_create_distinct_records(customer_client, event):
    url = booking_url(event.pk)

    first = customer_client.post(
        url,
        {"tickets": 3},
        format="json",
    )

    second = customer_client.post(
        url,
        {"tickets": 3},
        format="json",
    )

    assert first.status_code == status.HTTP_201_CREATED
    assert second.status_code == status.HTTP_201_CREATED
    assert first.data["id"] != second.data["id"]

    event.refresh_from_db()

    assert event.seats_available == 94
    assert Booking.objects.count() == 2
