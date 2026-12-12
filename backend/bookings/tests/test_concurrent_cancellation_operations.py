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
from events.constants import MAX_SEATS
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


def execute_concurrently(*operations):
    request_data = [
        (
            str(AccessToken.for_user(user)),
            method,
            url,
            payload,
        )
        for user, method, url, payload in operations
    ]

    barrier = Barrier(len(request_data))

    def execute(item):
        token, method, url, payload = item

        try:
            client = APIClient()

            client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

            barrier.wait(timeout=15)

            request = getattr(client, method.lower())

            if payload is None:
                return request(url)

            return request(url, payload, format="json")

        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=len(request_data)) as executor:
        futures = [executor.submit(execute, item) for item in request_data]

        return [future.result(timeout=60) for future in futures]


def cancellation_operation(user, booking):
    return (
        user,
        "POST",
        f"/api/bookings/{booking.pk}/cancel",
        None,
    )


def booking_operation(user, event, tickets):
    return (
        user,
        "POST",
        f"/api/events/{event.pk}/book",
        {"tickets": tickets},
    )


def add_seats_operation(admin, event, seats):
    return (
        admin,
        "POST",
        f"/api/events/{event.pk}/add-seats",
        {"seats": seats},
    )


def assert_capacity(event, expected_capacity):
    event.refresh_from_db()

    confirmed = Booking.objects.filter(
        event_id=event.pk,
        status=Booking.Status.CONFIRMED,
    ).aggregate(total=Sum("tickets", default=0))["total"]

    assert 0 <= event.seats_available <= MAX_SEATS

    assert event.seats_available + confirmed == expected_capacity


def test_concurrent_cancellation_and_booking(user, other_user, event):
    original = book_event(
        user=user,
        event_id=event.pk,
        tickets=30,
    )

    cancelled, booked = execute_concurrently(
        cancellation_operation(user, original),
        booking_operation(other_user, event, 20),
    )

    assert cancelled.status_code == status.HTTP_200_OK
    assert booked.status_code == status.HTTP_201_CREATED

    original.refresh_from_db()

    replacement = Booking.objects.get(pk=booked.data["id"])

    assert_capacity(event, 100)

    assert event.seats_available == 80
    assert original.status == Booking.Status.CANCELLED
    assert original.cancelled_at is not None
    assert original.tickets == 30

    assert replacement.status == Booking.Status.CONFIRMED
    assert replacement.user_id == other_user.pk
    assert replacement.tickets == 20

    assert Booking.objects.count() == 2


def test_concurrent_cancellation_and_sold_out_booking(user, other_user, event):
    original = book_event(
        user=user,
        event_id=event.pk,
        tickets=100,
    )

    cancelled, booked = execute_concurrently(
        cancellation_operation(user, original),
        booking_operation(other_user, event, 100),
    )

    assert cancelled.status_code == status.HTTP_200_OK

    assert booked.status_code in (
        status.HTTP_201_CREATED,
        status.HTTP_400_BAD_REQUEST,
    )

    original.refresh_from_db()

    assert original.status == Booking.Status.CANCELLED
    assert original.cancelled_at is not None

    assert_capacity(event, 100)

    if booked.status_code == status.HTTP_201_CREATED:
        replacement = Booking.objects.get(pk=booked.data["id"])

        assert replacement.user_id == other_user.pk
        assert replacement.tickets == 100
        assert replacement.status == Booking.Status.CONFIRMED
        assert event.seats_available == 0
        assert Booking.objects.count() == 2

    else:
        assert "tickets" in booked.data
        assert event.seats_available == 100

        assert not Booking.objects.filter(user=other_user).exists()

        assert Booking.objects.count() == 1


def test_concurrent_cancellation_and_seat_addition(user, admin, event):
    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=30,
    )

    cancelled, added = execute_concurrently(
        cancellation_operation(user, booking),
        add_seats_operation(admin, event, 20),
    )

    assert cancelled.status_code == status.HTTP_200_OK
    assert added.status_code == status.HTTP_200_OK

    booking.refresh_from_db()

    assert_capacity(event, 120)

    assert event.seats_available == 120
    assert booking.status == Booking.Status.CANCELLED
    assert booking.cancelled_at is not None
    assert Booking.objects.count() == 1


@pytest.mark.parametrize(
    ("initial_capacity", "additional_seats", "expected_status"),
    [
        (
            MAX_SEATS - 5,
            5,
            status.HTTP_200_OK,
        ),
        (
            MAX_SEATS,
            1,
            status.HTTP_400_BAD_REQUEST,
        ),
    ],
)
def test_concurrent_cancellation_and_capacity_boundary(
    user,
    admin,
    event,
    initial_capacity,
    additional_seats,
    expected_status,
):
    event.seats_available = initial_capacity
    event.save(update_fields=["seats_available"])

    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=10,
    )

    cancelled, added = execute_concurrently(
        cancellation_operation(user, booking),
        add_seats_operation(
            admin,
            event,
            additional_seats,
        ),
    )

    assert cancelled.status_code == status.HTTP_200_OK
    assert added.status_code == expected_status

    booking.refresh_from_db()

    assert_capacity(event, MAX_SEATS)

    assert event.seats_available == MAX_SEATS
    assert booking.status == Booking.Status.CANCELLED
    assert booking.cancelled_at is not None
    assert Booking.objects.count() == 1

    if expected_status == status.HTTP_400_BAD_REQUEST:
        assert "seats" in added.data


def test_concurrent_cancellation_and_price_update(user, admin, event):
    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    original_booked_at = booking.booked_at

    cancelled, updated = execute_concurrently(
        cancellation_operation(user, booking),
        (
            admin,
            "PUT",
            f"/api/events/{event.pk}",
            {
                "event_code": event.event_code,
                "name": event.name,
                "venue": event.venue,
                "category": event.category,
                "starts_at": event.starts_at.isoformat(),
                "ticket_price": "799.99",
            },
        ),
    )

    assert cancelled.status_code == status.HTTP_200_OK
    assert updated.status_code == status.HTTP_200_OK

    booking.refresh_from_db()

    assert_capacity(event, 100)

    assert event.seats_available == 100
    assert event.ticket_price == Decimal("799.99")

    assert booking.unit_price == Decimal("499.99")
    assert booking.total_price == Decimal("1499.97")
    assert booking.booked_at == original_booked_at
    assert booking.status == Booking.Status.CANCELLED

    assert cancelled.data["unit_price"] == "499.99"
    assert cancelled.data["total_price"] == "1499.97"

    assert Booking.objects.count() == 1


def test_concurrent_cancellation_and_event_deletion(user, admin, event):
    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    cancelled, deleted = execute_concurrently(
        cancellation_operation(user, booking),
        (
            admin,
            "DELETE",
            f"/api/events/{event.pk}",
            None,
        ),
    )

    assert cancelled.status_code == status.HTTP_200_OK
    assert deleted.status_code == status.HTTP_409_CONFLICT

    assert deleted.data["detail"] == ("Events with booking history cannot be deleted.")

    booking.refresh_from_db()

    assert_capacity(event, 100)

    assert event.seats_available == 100
    assert booking.status == Booking.Status.CANCELLED
    assert booking.cancelled_at is not None

    assert Event.objects.filter(pk=event.pk).exists()
    assert Booking.objects.count() == 1
