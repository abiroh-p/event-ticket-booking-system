from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from threading import Barrier

import pytest
from django.contrib.auth import get_user_model
from django.db import connections
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from bookings.models import Booking
from events.models import Event

pytestmark = [
    pytest.mark.concurrency,
    pytest.mark.django_db(transaction=True),
]


@pytest.fixture
def user():
    return get_user_model().objects.create_user(
        email="customer@example.com",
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


def event_update_payload(event, **changes):
    payload = {
        "event_code": event.event_code,
        "name": event.name,
        "venue": event.venue,
        "category": event.category,
        "starts_at": event.starts_at.isoformat(),
        "ticket_price": str(event.ticket_price),
    }

    payload.update(changes)

    return payload


def execute_concurrent_operations(
    *,
    user,
    admin,
    event_id,
    tickets,
    admin_method,
    admin_url,
    admin_payload=None,
):
    customer_token = str(AccessToken.for_user(user))
    admin_token = str(AccessToken.for_user(admin))

    barrier = Barrier(2)

    def execute(token, method, url, payload):
        try:
            client = APIClient()

            client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

            barrier.wait(timeout=15)

            request = getattr(client, method.lower())

            if payload is None:
                response = request(url)
            else:
                response = request(
                    url,
                    payload,
                    format="json",
                )

            return response

        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as executor:
        booking_future = executor.submit(
            execute,
            customer_token,
            "POST",
            f"/api/events/{event_id}/book",
            {"tickets": tickets},
        )

        admin_future = executor.submit(
            execute,
            admin_token,
            admin_method,
            admin_url,
            admin_payload,
        )

        return (
            booking_future.result(timeout=60),
            admin_future.result(timeout=60),
        )


def test_concurrent_booking_and_seat_addition(user, admin, event):
    booking_response, admin_response = execute_concurrent_operations(
        user=user,
        admin=admin,
        event_id=event.pk,
        tickets=30,
        admin_method="POST",
        admin_url=f"/api/events/{event.pk}/add-seats",
        admin_payload={"seats": 20},
    )

    assert booking_response.status_code == status.HTTP_201_CREATED

    assert admin_response.status_code == status.HTTP_200_OK

    event.refresh_from_db()

    booking = Booking.objects.get(pk=booking_response.data["id"])

    assert event.seats_available == 90
    assert booking.tickets == 30
    assert booking.user_id == user.pk
    assert booking.event_id == event.pk

    assert event.seats_available + booking.tickets == 120

    assert Booking.objects.count() == 1


def test_concurrent_booking_and_price_update(user, admin, event):
    booking_response, admin_response = execute_concurrent_operations(
        user=user,
        admin=admin,
        event_id=event.pk,
        tickets=3,
        admin_method="PUT",
        admin_url=f"/api/events/{event.pk}",
        admin_payload=event_update_payload(
            event,
            ticket_price="799.99",
        ),
    )

    assert booking_response.status_code == status.HTTP_201_CREATED

    assert admin_response.status_code == status.HTTP_200_OK

    event.refresh_from_db()

    booking = Booking.objects.get(pk=booking_response.data["id"])

    assert event.ticket_price == Decimal("799.99")
    assert event.seats_available == 97

    assert booking.unit_price in (
        Decimal("499.99"),
        Decimal("799.99"),
    )

    assert booking.total_price == (booking.unit_price * booking.tickets)

    assert booking.tickets == 3
    assert booking.user_id == user.pk

    assert Decimal(booking_response.data["unit_price"]) == booking.unit_price

    assert Decimal(booking_response.data["total_price"]) == booking.total_price

    assert Booking.objects.count() == 1


def test_concurrent_booking_and_metadata_update(user, admin, event):
    booking_response, admin_response = execute_concurrent_operations(
        user=user,
        admin=admin,
        event_id=event.pk,
        tickets=10,
        admin_method="PUT",
        admin_url=f"/api/events/{event.pk}",
        admin_payload=event_update_payload(
            event,
            name="Updated Music Festival",
            venue="New Convention Centre",
        ),
    )

    assert booking_response.status_code == status.HTTP_201_CREATED

    assert admin_response.status_code == status.HTTP_200_OK

    event.refresh_from_db()

    booking = Booking.objects.get(pk=booking_response.data["id"])

    assert event.name == "Updated Music Festival"
    assert event.venue == "New Convention Centre"
    assert event.seats_available == 90

    assert booking.tickets == 10
    assert booking.event_id == event.pk
    assert booking.user_id == user.pk
    assert booking.total_price == Decimal("4999.90")

    assert Booking.objects.count() == 1


def test_concurrent_booking_and_event_deletion(user, admin, event):
    event_id = event.pk

    booking_response, admin_response = execute_concurrent_operations(
        user=user,
        admin=admin,
        event_id=event_id,
        tickets=3,
        admin_method="DELETE",
        admin_url=f"/api/events/{event_id}",
    )

    actual_outcome = (
        booking_response.status_code,
        admin_response.status_code,
    )

    assert actual_outcome in (
        (
            status.HTTP_201_CREATED,
            status.HTTP_409_CONFLICT,
        ),
        (
            status.HTTP_404_NOT_FOUND,
            status.HTTP_204_NO_CONTENT,
        ),
    )

    if booking_response.status_code == status.HTTP_201_CREATED:
        event.refresh_from_db()

        booking = Booking.objects.get(pk=booking_response.data["id"])

        assert event.seats_available == 97
        assert booking.event_id == event_id
        assert booking.user_id == user.pk
        assert booking.tickets == 3
        assert Booking.objects.count() == 1

        assert admin_response.data["detail"] == (
            "Events with booking history cannot be deleted."
        )

    else:
        assert not Event.objects.filter(pk=event_id).exists()

        assert not Booking.objects.filter(event_id=event_id).exists()

        assert Booking.objects.count() == 0
