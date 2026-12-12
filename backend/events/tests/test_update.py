from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from events.models import Event

pytestmark = pytest.mark.django_db


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def admin_client():
    admin = get_user_model().objects.create_superuser(
        email="admin@example.com",
        password="AdminPassword123!",
    )

    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(admin)}")

    return client


@pytest.fixture
def customer_client():
    user = get_user_model().objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )

    client = APIClient()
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


@pytest.fixture
def update_payload(event):
    return {
        "event_code": event.event_code,
        "name": "Updated Music Festival",
        "venue": "New Convention Centre",
        "category": "concert",
        "starts_at": (event.starts_at + timedelta(days=5)).isoformat(),
        "ticket_price": "599.99",
        "seats_available": event.seats_available,
    }


def event_url(event_id):
    return f"/api/events/{event_id}"


def test_admin_can_update_event(admin_client, event, update_payload):
    response = admin_client.put(
        event_url(event.pk),
        update_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK

    event.refresh_from_db()

    assert response.data["id"] == event.pk
    assert event.name == update_payload["name"]
    assert event.venue == update_payload["venue"]
    assert event.ticket_price == Decimal("599.99")
    assert event.seats_available == 100
    assert Event.objects.count() == 1


def test_regular_user_cannot_update_event(customer_client, event, update_payload):
    response = customer_client.put(
        event_url(event.pk),
        update_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_403_FORBIDDEN

    event.refresh_from_db()
    assert event.name == "Summer Music Festival"


def test_unauthenticated_user_cannot_update_event(api_client, event, update_payload):
    response = api_client.put(
        event_url(event.pk),
        update_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_401_UNAUTHORIZED

    event.refresh_from_db()
    assert event.name == "Summer Music Festival"


def test_update_nonexistent_event_returns_not_found(admin_client, update_payload):
    response = admin_client.put(
        event_url(999999),
        update_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_404_NOT_FOUND


def test_event_can_retain_its_existing_code(admin_client, event, update_payload):
    response = admin_client.put(
        event_url(event.pk),
        update_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK

    event.refresh_from_db()
    assert event.event_code == "CONCERT-001"


def test_admin_can_change_event_code(admin_client, event, update_payload):
    update_payload["event_code"] = "CONCERT-002"

    response = admin_client.put(
        event_url(event.pk),
        update_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK

    event.refresh_from_db()
    assert event.event_code == "CONCERT-002"


def test_update_rejects_duplicate_event_code(admin_client, event, update_payload):
    Event.objects.create(
        event_code="CONCERT-002",
        name="Another Music Festival",
        venue="Town Hall",
        category="concert",
        starts_at=timezone.now() + timedelta(days=40),
        ticket_price=Decimal("299.00"),
        seats_available=50,
    )

    update_payload["event_code"] = "CONCERT-002"

    response = admin_client.put(
        event_url(event.pk),
        update_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "event_code" in response.data

    event.refresh_from_db()
    assert event.event_code == "CONCERT-001"
    assert event.name == "Summer Music Festival"


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("event_code", ""),
        ("name", ""),
        ("venue", ""),
        ("category", "invalid-category"),
        ("ticket_price", "-100.00"),
        ("starts_at", "invalid-date"),
    ],
)
def test_event_update_rejects_invalid_values(
    admin_client, event, update_payload, field, value
):
    update_payload[field] = value

    response = admin_client.put(
        event_url(event.pk),
        update_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert field in response.data

    event.refresh_from_db()
    assert event.name == "Summer Music Festival"


@pytest.mark.parametrize(
    "field",
    [
        "event_code",
        "name",
        "venue",
        "category",
        "starts_at",
        "ticket_price",
    ],
)
def test_put_requires_mandatory_event_fields(
    admin_client, event, update_payload, field
):
    update_payload.pop(field)

    response = admin_client.put(
        event_url(event.pk),
        update_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert field in response.data


@pytest.mark.parametrize("seats", [50, 150, -1])
def test_event_update_cannot_modify_seat_inventory(
    admin_client, event, update_payload, seats
):
    update_payload["seats_available"] = seats

    response = admin_client.put(
        event_url(event.pk),
        update_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "seats_available" in response.data

    event.refresh_from_db()
    assert event.seats_available == 100


def test_event_metadata_can_be_updated_without_seat_count(
    admin_client, event, update_payload
):
    update_payload.pop("seats_available")

    response = admin_client.put(
        event_url(event.pk),
        update_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK

    event.refresh_from_db()
    assert event.name == update_payload["name"]
    assert event.seats_available == 100


def test_event_update_does_not_accept_patch(admin_client, event):
    response = admin_client.patch(
        event_url(event.pk),
        {"name": "Partial Update"},
        format="json",
    )

    assert response.status_code == status.HTTP_405_METHOD_NOT_ALLOWED
