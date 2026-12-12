from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from events.models import Event

EVENTS_URL = "/api/events"


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return get_user_model().objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )


@pytest.fixture
def admin_user(db):
    return get_user_model().objects.create_superuser(
        email="admin@example.com",
        password="AdminPassword123!",
    )


@pytest.fixture
def event_payload():
    return {
        "event_code": "CONCERT-001",
        "name": "Summer Music Festival",
        "venue": "City Convention Centre",
        "category": "concert",
        "starts_at": (timezone.now() + timedelta(days=30)).isoformat(),
        "ticket_price": "499.99",
        "seats_available": 100,
    }


@pytest.mark.django_db
def test_admin_can_create_event(api_client, admin_user, event_payload):
    token = AccessToken.for_user(admin_user)

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    response = api_client.post(
        EVENTS_URL,
        event_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED

    event = Event.objects.get(event_code=event_payload["event_code"])

    assert response.data["id"] == event.pk
    assert event.name == event_payload["name"]
    assert event.seats_available == 100
    assert Event.objects.count() == 1


@pytest.mark.django_db
def test_regular_user_cannot_create_event(api_client, user, event_payload):
    token = AccessToken.for_user(user)

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    response = api_client.post(
        EVENTS_URL,
        event_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert Event.objects.count() == 0


@pytest.mark.django_db
def test_unauthenticated_user_cannot_create_event(api_client, event_payload):
    response = api_client.post(
        EVENTS_URL,
        event_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert Event.objects.count() == 0
