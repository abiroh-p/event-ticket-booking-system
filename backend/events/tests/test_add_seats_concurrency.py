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

from events.models import Event

pytestmark = [
    pytest.mark.concurrency,
    pytest.mark.django_db(transaction=True),
]


def test_concurrent_seat_additions_do_not_lose_inventory():
    admin = get_user_model().objects.create_superuser(
        email="admin@example.com",
        password="AdminPassword123!",
    )

    token = str(AccessToken.for_user(admin))

    event = Event.objects.create(
        event_code="CONCERT-001",
        name="Music Festival",
        venue="City Convention Centre",
        category="concert",
        starts_at=timezone.now() + timedelta(days=30),
        ticket_price=Decimal("499.99"),
        seats_available=100,
    )

    event_id = event.pk
    barrier = Barrier(2)

    def add_seats(quantity):
        try:
            client = APIClient(raise_request_exception=False)

            client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

            barrier.wait(timeout=10)

            response = client.post(
                f"/api/events/{event_id}/add-seats",
                {"seats": quantity},
                format="json",
            )

            return response.status_code

        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as executor:
        futures = [executor.submit(add_seats, quantity) for quantity in (20, 30)]

        results = [future.result(timeout=30) for future in futures]

    assert sorted(results) == [
        status.HTTP_200_OK,
        status.HTTP_200_OK,
    ]

    event.refresh_from_db()

    assert event.seats_available == 150
