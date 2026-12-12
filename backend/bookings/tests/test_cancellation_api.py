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


def authenticated_client(user):
    client = APIClient()

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(user)}")

    return client


@pytest.fixture
def customer_client(user):
    return authenticated_client(user)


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


def cancellation_url(booking_id):
    return f"/api/bookings/{booking_id}/cancel"


def assert_booking_unchanged(event, booking):
    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 97
    assert booking.status == Booking.Status.CONFIRMED
    assert booking.cancelled_at is None


def test_owner_can_cancel_booking(customer_client, user, event, booking):
    response = customer_client.post(cancellation_url(booking.pk))

    assert response.status_code == status.HTTP_200_OK

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 100
    assert booking.status == Booking.Status.CANCELLED
    assert booking.cancelled_at is not None
    assert Booking.objects.count() == 1

    assert response.data["id"] == booking.pk
    assert response.data["user"] == user.pk
    assert response.data["event"] == event.pk
    assert response.data["tickets"] == 3
    assert response.data["unit_price"] == "499.99"
    assert response.data["total_price"] == "1499.97"
    assert response.data["status"] == "cancelled"
    assert response.data["booked_at"] is not None
    assert response.data["cancelled_at"] is not None


def test_unauthenticated_user_cannot_cancel_booking(event, booking):
    response = APIClient().post(cancellation_url(booking.pk))

    assert response.status_code == status.HTTP_401_UNAUTHORIZED

    assert_booking_unchanged(event, booking)


def test_cancelling_nonexistent_booking_returns_not_found(
    customer_client,
):
    response = customer_client.post(cancellation_url(999999))

    assert response.status_code == status.HTTP_404_NOT_FOUND

    assert response.json() == {"detail": "Booking not found."}


def test_user_cannot_cancel_another_users_booking(other_user, event, booking):
    response = authenticated_client(other_user).post(cancellation_url(booking.pk))

    assert response.status_code == status.HTTP_404_NOT_FOUND

    assert response.json() == {"detail": "Booking not found."}

    assert_booking_unchanged(event, booking)


def test_admin_cannot_cancel_another_users_booking(admin, event, booking):
    response = authenticated_client(admin).post(cancellation_url(booking.pk))

    assert response.status_code == status.HTTP_404_NOT_FOUND

    assert response.json() == {"detail": "Booking not found."}

    assert_booking_unchanged(event, booking)


def test_repeated_cancellation_does_not_restore_seats_twice(
    customer_client, event, booking
):
    url = cancellation_url(booking.pk)

    first = customer_client.post(url)

    assert first.status_code == status.HTTP_200_OK

    booking.refresh_from_db()
    event.refresh_from_db()

    original_cancelled_at = booking.cancelled_at
    original_updated_at = event.updated_at

    second = customer_client.post(url)

    assert second.status_code == status.HTTP_400_BAD_REQUEST

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 100
    assert event.updated_at == original_updated_at
    assert booking.status == Booking.Status.CANCELLED
    assert booking.cancelled_at == original_cancelled_at
    assert Booking.objects.count() == 1


def test_past_event_booking_cannot_be_cancelled(customer_client, event, booking):
    event.starts_at = timezone.now() - timedelta(days=1)
    event.save(update_fields=["starts_at"])

    response = customer_client.post(cancellation_url(booking.pk))

    assert response.status_code == status.HTTP_400_BAD_REQUEST

    assert_booking_unchanged(event, booking)


def test_booking_cannot_be_cancelled_at_event_start_time(
    customer_client, event, booking, monkeypatch
):
    now = timezone.now()

    event.starts_at = now
    event.save(update_fields=["starts_at"])

    monkeypatch.setattr(
        timezone,
        "now",
        lambda: now,
    )

    response = customer_client.post(cancellation_url(booking.pk))

    assert response.status_code == status.HTTP_400_BAD_REQUEST

    assert_booking_unchanged(event, booking)


def test_cancellation_is_reflected_in_booking_history(customer_client, booking):
    response = customer_client.post(cancellation_url(booking.pk))

    assert response.status_code == status.HTTP_200_OK

    history = customer_client.get("/api/bookings/me")

    assert history.status_code == status.HTTP_200_OK
    assert len(history.data) == 1

    record = history.data[0]

    assert record["id"] == booking.pk
    assert record["status"] == "cancelled"
    assert record["cancelled_at"] is not None
    assert record["tickets"] == 3
    assert record["total_price"] == "1499.97"


def test_cancellation_restores_inventory_in_event_listing(
    customer_client, event, booking
):
    response = customer_client.post(cancellation_url(booking.pk))

    assert response.status_code == status.HTTP_200_OK

    listing = customer_client.get("/api/events")

    assert listing.status_code == status.HTTP_200_OK
    assert len(listing.data) == 1

    assert listing.data[0]["id"] == event.pk
    assert listing.data[0]["seats_available"] == 100


def test_cancellation_ignores_client_controlled_attributes(
    customer_client, user, other_user, event, booking
):
    other_booking = book_event(
        user=other_user,
        event_id=event.pk,
        tickets=5,
    )

    response = customer_client.post(
        cancellation_url(booking.pk),
        {
            "id": other_booking.pk,
            "user": other_user.pk,
            "tickets": 999,
            "unit_price": "0.01",
            "total_price": "0.01",
            "status": "confirmed",
            "cancelled_at": None,
        },
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK

    event.refresh_from_db()
    booking.refresh_from_db()
    other_booking.refresh_from_db()

    assert booking.user_id == user.pk
    assert booking.tickets == 3
    assert booking.unit_price == Decimal("499.99")
    assert booking.total_price == Decimal("1499.97")
    assert booking.status == Booking.Status.CANCELLED
    assert booking.cancelled_at is not None

    assert other_booking.status == Booking.Status.CONFIRMED
    assert other_booking.tickets == 5
    assert event.seats_available == 95
    assert Booking.objects.count() == 2


def test_cancellation_inventory_overflow_returns_conflict(
    customer_client, event, booking
):
    Event.objects.filter(pk=event.pk).update(seats_available=MAX_SEATS)

    response = customer_client.post(cancellation_url(booking.pk))

    assert response.status_code == status.HTTP_409_CONFLICT

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == MAX_SEATS
    assert booking.status == Booking.Status.CONFIRMED
    assert booking.cancelled_at is None


def test_get_request_cannot_cancel_booking(customer_client, event, booking):
    response = customer_client.get(cancellation_url(booking.pk))

    assert response.status_code == (status.HTTP_405_METHOD_NOT_ALLOWED)

    assert_booking_unchanged(event, booking)


def test_cancellation_preserves_original_prices(customer_client, event, booking):
    original_booked_at = booking.booked_at

    event.ticket_price = Decimal("799.99")
    event.save(update_fields=["ticket_price"])

    response = customer_client.post(cancellation_url(booking.pk))

    assert response.status_code == status.HTTP_200_OK

    booking.refresh_from_db()

    assert response.data["unit_price"] == "499.99"
    assert response.data["total_price"] == "1499.97"

    assert booking.unit_price == Decimal("499.99")
    assert booking.total_price == Decimal("1499.97")
    assert booking.booked_at == original_booked_at


def test_restored_tickets_can_be_booked_again(customer_client, user, other_user, event):
    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=100,
    )

    event.refresh_from_db()

    assert event.seats_available == 0

    cancellation = customer_client.post(cancellation_url(booking.pk))

    assert cancellation.status_code == status.HTTP_200_OK

    new_booking = authenticated_client(other_user).post(
        f"/api/events/{event.pk}/book",
        {"tickets": 100},
        format="json",
    )

    assert new_booking.status_code == status.HTTP_201_CREATED

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 0
    assert booking.status == Booking.Status.CANCELLED

    replacement = Booking.objects.get(pk=new_booking.data["id"])

    assert replacement.user_id == other_user.pk
    assert replacement.tickets == 100
    assert replacement.status == Booking.Status.CONFIRMED
    assert Booking.objects.count() == 2
