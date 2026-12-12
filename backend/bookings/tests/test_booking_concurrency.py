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
from events.models import Event

pytestmark = [
    pytest.mark.concurrency,
    pytest.mark.django_db(transaction=True),
]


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


def execute_concurrent_bookings(event, quantities):
    requests = []

    for index, quantity in enumerate(quantities):
        user = get_user_model().objects.create_user(
            email=f"customer{index}@example.com",
            password="SecurePassword123!",
        )

        requests.append(
            (
                user.pk,
                str(AccessToken.for_user(user)),
                quantity,
            )
        )

    event_id = event.pk
    barrier = Barrier(len(requests))

    def book(request_data):
        user_id, token, quantity = request_data

        try:
            client = APIClient(raise_request_exception=False)

            client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

            barrier.wait(timeout=30)

            response = client.post(
                f"/api/events/{event_id}/book",
                {"tickets": quantity},
                format="json",
            )

            return {
                "user_id": user_id,
                "quantity": quantity,
                "status_code": response.status_code,
                "data": getattr(response, "data", None),
            }

        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=len(requests)) as executor:
        futures = [executor.submit(book, request_data) for request_data in requests]

        return [future.result(timeout=60) for future in futures]


def assert_inventory_consistency(event, initial_seats, results):
    event.refresh_from_db()

    successful = [
        result for result in results if result["status_code"] == status.HTTP_201_CREATED
    ]

    rejected = [
        result
        for result in results
        if result["status_code"] == status.HTTP_400_BAD_REQUEST
    ]

    assert len(successful) + len(rejected) == len(results)

    bookings = Booking.objects.filter(event=event)

    assert bookings.count() == len(successful)

    total_booked = bookings.aggregate(total=Sum("tickets", default=0))["total"]

    assert total_booked == sum(result["quantity"] for result in successful)

    assert event.seats_available >= 0

    assert event.seats_available + total_booked == initial_seats

    assert not bookings.exclude(status=Booking.Status.CONFIRMED).exists()

    for result in successful:
        booking = bookings.get(pk=result["data"]["id"])

        assert booking.user_id == result["user_id"]
        assert booking.tickets == result["quantity"]
        assert booking.unit_price == Decimal("499.99")

        assert booking.total_price == (booking.unit_price * booking.tickets)

    for result in rejected:
        assert "tickets" in result["data"]

        assert not bookings.filter(user_id=result["user_id"]).exists()


def test_concurrent_bookings_with_sufficient_inventory(
    event_factory,
):
    event = event_factory(100)

    results = execute_concurrent_bookings(
        event,
        [20, 30],
    )

    assert sorted(result["status_code"] for result in results) == [
        status.HTTP_201_CREATED,
        status.HTTP_201_CREATED,
    ]

    assert_inventory_consistency(event, 100, results)

    assert event.seats_available == 50


def test_concurrent_bookings_cannot_oversell(
    event_factory,
):
    event = event_factory(5)

    results = execute_concurrent_bookings(
        event,
        [4, 3],
    )

    assert sorted(result["status_code"] for result in results) == [
        status.HTTP_201_CREATED,
        status.HTTP_400_BAD_REQUEST,
    ]

    assert_inventory_consistency(event, 5, results)

    assert event.seats_available in (1, 2)


def test_only_one_customer_can_book_last_ticket(
    event_factory,
):
    event = event_factory(1)

    results = execute_concurrent_bookings(
        event,
        [1, 1],
    )

    assert sorted(result["status_code"] for result in results) == [
        status.HTTP_201_CREATED,
        status.HTTP_400_BAD_REQUEST,
    ]

    assert_inventory_consistency(event, 1, results)

    assert event.seats_available == 0


def test_high_contention_does_not_oversell(
    event_factory,
):
    event = event_factory(10)

    results = execute_concurrent_bookings(
        event,
        [1] * 20,
    )

    status_codes = [result["status_code"] for result in results]

    assert status_codes.count(status.HTTP_201_CREATED) == 10

    assert status_codes.count(status.HTTP_400_BAD_REQUEST) == 10

    assert_inventory_consistency(event, 10, results)

    assert event.seats_available == 0


def test_concurrent_bookings_can_exhaust_inventory_exactly(
    event_factory,
):
    event = event_factory(10)

    results = execute_concurrent_bookings(
        event,
        [4, 6],
    )

    assert sorted(result["status_code"] for result in results) == [
        status.HTTP_201_CREATED,
        status.HTTP_201_CREATED,
    ]

    assert_inventory_consistency(event, 10, results)

    assert event.seats_available == 0
