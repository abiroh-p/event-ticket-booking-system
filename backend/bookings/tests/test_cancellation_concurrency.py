from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from threading import Barrier

import pytest
from django.contrib.auth import get_user_model
from django.db import connections
from django.db.models import Sum
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from bookings.models import Booking
from bookings.services import book_event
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
def other_user():
    return get_user_model().objects.create_user(
        email="other@example.com",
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


def execute_concurrent_cancellations(requests):
    request_data = [
        (
            str(AccessToken.for_user(user)),
            booking_id,
        )
        for user, booking_id in requests
    ]

    barrier = Barrier(len(request_data))

    def execute(item):
        token, booking_id = item

        try:
            client = APIClient()

            client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

            barrier.wait(timeout=30)

            return client.post(f"/api/bookings/{booking_id}/cancel")

        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=len(request_data)) as executor:
        futures = [executor.submit(execute, item) for item in request_data]

        return [future.result(timeout=60) for future in futures]


def assert_capacity_consistency(event, initial_capacity=100):
    event.refresh_from_db()

    confirmed_tickets = Booking.objects.filter(
        event_id=event.pk,
        status=Booking.Status.CONFIRMED,
    ).aggregate(total=Sum("tickets", default=0))["total"]

    assert event.seats_available >= 0

    assert event.seats_available + confirmed_tickets == initial_capacity


def test_concurrent_cancellation_restores_inventory_once(user, event):
    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=10,
    )

    responses = execute_concurrent_cancellations(
        [
            (user, booking.pk),
            (user, booking.pk),
        ]
    )

    assert sorted(response.status_code for response in responses) == [
        status.HTTP_200_OK,
        status.HTTP_400_BAD_REQUEST,
    ]

    booking.refresh_from_db()

    assert_capacity_consistency(event)

    assert event.seats_available == 100
    assert booking.status == Booking.Status.CANCELLED
    assert booking.cancelled_at is not None
    assert booking.tickets == 10
    assert booking.total_price == Decimal("4999.90")
    assert Booking.objects.count() == 1

    successful = next(
        response for response in responses if response.status_code == status.HTTP_200_OK
    )

    assert successful.data["id"] == booking.pk
    assert successful.data["status"] == "cancelled"


def test_high_contention_cancellation_restores_inventory_once(user, event):
    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=50,
    )

    responses = execute_concurrent_cancellations([(user, booking.pk)] * 20)

    status_codes = [response.status_code for response in responses]

    assert status_codes.count(status.HTTP_200_OK) == 1

    assert status_codes.count(status.HTTP_400_BAD_REQUEST) == 19

    booking.refresh_from_db()

    assert_capacity_consistency(event)

    assert event.seats_available == 100
    assert booking.status == Booking.Status.CANCELLED
    assert booking.cancelled_at is not None
    assert Booking.objects.count() == 1


def test_concurrent_cancellation_of_distinct_bookings(user, event):
    first = book_event(
        user=user,
        event_id=event.pk,
        tickets=20,
    )

    second = book_event(
        user=user,
        event_id=event.pk,
        tickets=30,
    )

    responses = execute_concurrent_cancellations(
        [
            (user, first.pk),
            (user, second.pk),
        ]
    )

    assert all(response.status_code == status.HTTP_200_OK for response in responses)

    first.refresh_from_db()
    second.refresh_from_db()

    assert_capacity_consistency(event)

    assert event.seats_available == 100
    assert first.status == Booking.Status.CANCELLED
    assert second.status == Booking.Status.CANCELLED
    assert first.cancelled_at is not None
    assert second.cancelled_at is not None
    assert Booking.objects.count() == 2


def test_different_customers_can_cancel_concurrently(user, other_user, event):
    first = book_event(
        user=user,
        event_id=event.pk,
        tickets=20,
    )

    second = book_event(
        user=other_user,
        event_id=event.pk,
        tickets=30,
    )

    # This booking must remain unaffected.
    remaining = book_event(
        user=user,
        event_id=event.pk,
        tickets=10,
    )

    responses = execute_concurrent_cancellations(
        [
            (user, first.pk),
            (other_user, second.pk),
        ]
    )

    assert all(response.status_code == status.HTTP_200_OK for response in responses)

    first.refresh_from_db()
    second.refresh_from_db()
    remaining.refresh_from_db()

    assert_capacity_consistency(event)

    assert event.seats_available == 90
    assert first.status == Booking.Status.CANCELLED
    assert second.status == Booking.Status.CANCELLED
    assert remaining.status == Booking.Status.CONFIRMED
    assert remaining.cancelled_at is None
    assert remaining.tickets == 10
    assert Booking.objects.count() == 3


def test_unauthorized_concurrent_cancellation_cannot_modify_booking(
    user, other_user, event
):
    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=10,
    )

    owner_response, unauthorized_response = execute_concurrent_cancellations(
        [
            (user, booking.pk),
            (other_user, booking.pk),
        ]
    )

    assert owner_response.status_code == status.HTTP_200_OK

    assert unauthorized_response.status_code == status.HTTP_404_NOT_FOUND

    assert unauthorized_response.json() == {"detail": "Booking not found."}

    booking.refresh_from_db()

    assert_capacity_consistency(event)

    assert event.seats_available == 100
    assert booking.user_id == user.pk
    assert booking.status == Booking.Status.CANCELLED
    assert booking.cancelled_at is not None
    assert Booking.objects.count() == 1
