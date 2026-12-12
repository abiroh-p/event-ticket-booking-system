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
from events.models import Event

pytestmark = pytest.mark.django_db


@pytest.fixture
def user():
    return get_user_model().objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )


@pytest.fixture
def admin_client():
    admin = get_user_model().objects.create_superuser(
        email="admin@example.com",
        password="AdminPassword123!",
    )

    client = APIClient(raise_request_exception=False)

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(admin)}")

    return client


@pytest.fixture
def customer_client(user):
    client = APIClient(raise_request_exception=False)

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


def event_url(event_id):
    return f"/api/events/{event_id}"


def assert_deletion_conflict(response):
    assert response.status_code == status.HTTP_409_CONFLICT

    assert response.data["detail"] == ("Events with booking history cannot be deleted.")


def create_cancelled_booking(user, event):
    booking = Booking.objects.create(
        user=user,
        event=event,
        tickets=3,
        unit_price=Decimal("499.99"),
        total_price=Decimal("1499.97"),
    )

    booking.status = Booking.Status.CANCELLED
    booking.cancelled_at = booking.booked_at

    booking.save(
        update_fields=[
            "status",
            "cancelled_at",
        ]
    )

    return booking


def test_event_with_confirmed_booking_cannot_be_deleted(admin_client, user, event):
    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    response = admin_client.delete(event_url(event.pk))

    assert_deletion_conflict(response)

    assert Event.objects.filter(pk=event.pk).exists()
    assert Booking.objects.filter(pk=booking.pk).exists()

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 97
    assert booking.status == Booking.Status.CONFIRMED
    assert booking.total_price == Decimal("1499.97")


def test_event_with_cancelled_booking_cannot_be_deleted(admin_client, user, event):
    booking = create_cancelled_booking(user, event)

    response = admin_client.delete(event_url(event.pk))

    assert_deletion_conflict(response)

    assert Event.objects.filter(pk=event.pk).exists()
    assert Booking.objects.filter(pk=booking.pk).exists()

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 100
    assert booking.status == Booking.Status.CANCELLED
    assert booking.cancelled_at is not None


def test_event_with_mixed_booking_statuses_cannot_be_deleted(admin_client, user, event):
    confirmed = book_event(
        user=user,
        event_id=event.pk,
        tickets=5,
    )

    cancelled = create_cancelled_booking(user, event)

    response = admin_client.delete(event_url(event.pk))

    assert_deletion_conflict(response)

    event.refresh_from_db()
    confirmed.refresh_from_db()
    cancelled.refresh_from_db()

    assert event.seats_available == 95

    assert Booking.objects.filter(event=event).count() == 2

    assert confirmed.status == Booking.Status.CONFIRMED
    assert cancelled.status == Booking.Status.CANCELLED


def test_event_without_booking_history_can_be_deleted(admin_client, event):
    response = admin_client.delete(event_url(event.pk))

    assert response.status_code == status.HTTP_204_NO_CONTENT
    assert not Event.objects.filter(pk=event.pk).exists()


def test_regular_user_cannot_delete_event_with_bookings(customer_client, user, event):
    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    response = customer_client.delete(event_url(event.pk))

    assert response.status_code == status.HTTP_403_FORBIDDEN

    assert Event.objects.filter(pk=event.pk).exists()
    assert Booking.objects.filter(pk=booking.pk).exists()


def test_unauthenticated_user_cannot_delete_booked_event(user, event):
    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    client = APIClient()

    response = client.delete(event_url(event.pk))

    assert response.status_code == status.HTTP_401_UNAUTHORIZED

    assert Event.objects.filter(pk=event.pk).exists()
    assert Booking.objects.filter(pk=booking.pk).exists()


def test_protected_deletion_preserves_event_listing(
    admin_client, customer_client, user, event
):
    book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    response = admin_client.delete(event_url(event.pk))

    assert_deletion_conflict(response)

    listing = customer_client.get("/api/events")

    assert listing.status_code == status.HTTP_200_OK
    assert len(listing.data) == 1
    assert listing.data[0]["id"] == event.pk
    assert listing.data[0]["seats_available"] == 97


def test_booking_history_does_not_prevent_unrelated_event_deletion(
    admin_client, user, event
):
    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    other_event = Event.objects.create(
        event_code="CONCERT-002",
        name="Another Music Festival",
        venue="Town Hall",
        category="concert",
        starts_at=timezone.now() + timedelta(days=40),
        ticket_price=Decimal("299.00"),
        seats_available=50,
    )

    response = admin_client.delete(event_url(other_event.pk))

    assert response.status_code == status.HTTP_204_NO_CONTENT

    assert not Event.objects.filter(pk=other_event.pk).exists()
    assert Event.objects.filter(pk=event.pk).exists()
    assert Booking.objects.filter(pk=booking.pk).exists()


def test_booking_remains_possible_after_protected_deletion(admin_client, user, event):
    original_booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    response = admin_client.delete(event_url(event.pk))

    assert_deletion_conflict(response)

    second_booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=5,
    )

    event.refresh_from_db()

    assert event.seats_available == 92
    assert original_booking.pk != second_booking.pk
    assert Booking.objects.filter(event=event).count() == 2
