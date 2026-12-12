from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier

import pytest
from django.contrib.auth import get_user_model
from django.db import connections
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from events.models import Event
from events.serializers import EventSerializer


@pytest.mark.concurrency
@pytest.mark.django_db(transaction=True)
def test_concurrent_duplicate_event_creation(monkeypatch):
    admin = get_user_model().objects.create_superuser(
        email="admin@example.com",
        password="AdminPassword123!",
    )

    token = str(AccessToken.for_user(admin))

    barrier = Barrier(2)
    original_create = EventSerializer.create

    def synchronized_create(self, validated_data):
        barrier.wait(timeout=10)
        return original_create(self, validated_data)

    monkeypatch.setattr(
        EventSerializer,
        "create",
        synchronized_create,
    )

    payload = {
        "event_code": "CONCERT-001",
        "name": "Music Festival",
        "venue": "City Convention Centre",
        "category": "concert",
        "starts_at": (timezone.now() + timedelta(days=30)).isoformat(),
        "ticket_price": "499.99",
        "seats_available": 100,
    }

    def create_event():
        try:
            client = APIClient(raise_request_exception=False)

            client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

            response = client.post(
                "/api/events",
                payload.copy(),
                format="json",
            )

            return response.status_code
        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as executor:
        futures = [executor.submit(create_event) for _ in range(2)]

        results = [future.result(timeout=30) for future in futures]

    assert sorted(results) == [
        status.HTTP_201_CREATED,
        status.HTTP_400_BAD_REQUEST,
    ]

    assert Event.objects.filter(event_code="CONCERT-001").count() == 1
