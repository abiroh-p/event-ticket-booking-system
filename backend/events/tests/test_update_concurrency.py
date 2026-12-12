from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from threading import Barrier

import pytest
from django.contrib.auth import get_user_model
from django.db import connections
from django.db.models import F
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from events.models import Event
from events.serializers import EventUpdateSerializer

pytestmark = [
    pytest.mark.concurrency,
    pytest.mark.django_db(transaction=True),
]


@pytest.fixture
def admin_token():
    admin = get_user_model().objects.create_superuser(
        email="admin@example.com",
        password="AdminPassword123!",
    )

    return str(AccessToken.for_user(admin))


def create_event(code):
    return Event.objects.create(
        event_code=code,
        name="Music Festival",
        venue="City Convention Centre",
        category="concert",
        starts_at=timezone.now() + timedelta(days=30),
        ticket_price=Decimal("499.99"),
        seats_available=100,
    )


def build_payload(event, code):
    return {
        "event_code": code,
        "name": "Updated Music Festival",
        "venue": event.venue,
        "category": event.category,
        "starts_at": event.starts_at.isoformat(),
        "ticket_price": str(event.ticket_price),
    }


def test_concurrent_updates_reject_duplicate_event_code(admin_token, monkeypatch):
    first_event = create_event("CONCERT-001")
    second_event = create_event("CONCERT-002")

    barrier = Barrier(2)

    original_update = EventUpdateSerializer.update

    def synchronized_update(self, instance, validated_data):
        barrier.wait(timeout=10)

        return original_update(self, instance, validated_data)

    monkeypatch.setattr(
        EventUpdateSerializer,
        "update",
        synchronized_update,
    )

    def update_event(event):
        try:
            client = APIClient(raise_request_exception=False)

            client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_token}")

            response = client.put(
                f"/api/events/{event.pk}",
                build_payload(event, "CONCERT-003"),
                format="json",
            )

            return response.status_code, response.data if (
                hasattr(response, "data")
            ) else None

        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as executor:
        futures = [
            executor.submit(update_event, event)
            for event in (first_event, second_event)
        ]

        results = [future.result(timeout=30) for future in futures]

    assert sorted(code for code, _ in results) == [
        status.HTTP_200_OK,
        status.HTTP_400_BAD_REQUEST,
    ]

    rejected_response = next(
        data for code, data in results if code == status.HTTP_400_BAD_REQUEST
    )

    assert "event_code" in rejected_response

    assert Event.objects.filter(event_code="CONCERT-003").count() == 1

    assert Event.objects.count() == 2


def test_metadata_update_does_not_overwrite_changed_inventory():
    event = create_event("CONCERT-001")

    serializer = EventUpdateSerializer(
        instance=event,
        data=build_payload(event, event.event_code),
    )

    assert serializer.is_valid(), serializer.errors

    # Simulate an inventory change after the metadata
    # serializer has obtained its event instance.
    Event.objects.filter(pk=event.pk).update(seats_available=F("seats_available") - 5)

    serializer.save()

    event.refresh_from_db()

    assert event.name == "Updated Music Festival"
    assert event.seats_available == 95
