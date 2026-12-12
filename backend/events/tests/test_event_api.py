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


@pytest.fixture
def admin_api_client(api_client, admin_user):
    token = AccessToken.for_user(admin_user)

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    return api_client


@pytest.mark.django_db
def test_duplicate_event_code_returns_validation_error(admin_api_client, event_payload):
    first_response = admin_api_client.post(
        EVENTS_URL,
        event_payload,
        format="json",
    )

    assert first_response.status_code == status.HTTP_201_CREATED

    event_payload["name"] = "Another Music Festival"

    second_response = admin_api_client.post(
        EVENTS_URL,
        event_payload,
        format="json",
    )

    assert second_response.status_code == status.HTTP_400_BAD_REQUEST
    assert "event_code" in second_response.data
    assert Event.objects.count() == 1


@pytest.mark.django_db
@pytest.mark.parametrize(
    "field",
    [
        "event_code",
        "name",
        "venue",
        "category",
        "starts_at",
        "ticket_price",
        "seats_available",
    ],
)
def test_event_creation_requires_mandatory_fields(
    admin_api_client, event_payload, field
):
    event_payload.pop(field)

    response = admin_api_client.post(
        EVENTS_URL,
        event_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert field in response.data
    assert Event.objects.count() == 0


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("event_code", ""),
        ("name", ""),
        ("venue", ""),
        ("category", "invalid-category"),
        ("ticket_price", "-1.00"),
        ("ticket_price", "499.999"),
        ("seats_available", -1),
        ("seats_available", 2.5),
        ("starts_at", "invalid-date"),
    ],
)
def test_event_creation_rejects_invalid_values(
    admin_api_client, event_payload, field, value
):
    event_payload[field] = value

    response = admin_api_client.post(
        EVENTS_URL,
        event_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert field in response.data
    assert Event.objects.count() == 0


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("ticket_price", "0.00"),
        ("seats_available", 0),
    ],
)
def test_event_creation_accepts_valid_boundary_values(
    admin_api_client, event_payload, field, value
):
    event_payload[field] = value

    response = admin_api_client.post(
        EVENTS_URL,
        event_payload,
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED
    assert Event.objects.count() == 1


@pytest.fixture
def authenticated_api_client(api_client, user):
    token = AccessToken.for_user(user)

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    return api_client


@pytest.mark.django_db
def test_authenticated_user_can_list_events(authenticated_api_client, event_payload):
    event = Event.objects.create(**event_payload)

    response = authenticated_api_client.get(EVENTS_URL)

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1
    assert response.data[0]["id"] == event.pk


@pytest.mark.django_db
def test_admin_can_list_events(admin_api_client, event_payload):
    Event.objects.create(**event_payload)

    response = admin_api_client.get(EVENTS_URL)

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1


@pytest.mark.django_db
def test_unauthenticated_user_cannot_list_events(api_client):
    response = api_client.get(EVENTS_URL)

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
def test_event_list_excludes_past_events(authenticated_api_client, event_payload):
    upcoming_event = Event.objects.create(**event_payload)

    event_payload.update(
        {
            "event_code": "PAST-001",
            "starts_at": timezone.now() - timedelta(days=1),
        }
    )

    Event.objects.create(**event_payload)

    response = authenticated_api_client.get(EVENTS_URL)

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1
    assert response.data[0]["id"] == upcoming_event.pk


@pytest.mark.django_db
def test_event_list_includes_sold_out_upcoming_events(
    authenticated_api_client, event_payload
):
    event_payload["seats_available"] = 0

    event = Event.objects.create(**event_payload)

    response = authenticated_api_client.get(EVENTS_URL)

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1
    assert response.data[0]["id"] == event.pk
    assert response.data[0]["seats_available"] == 0


@pytest.mark.django_db
def test_event_list_returns_empty_list_when_no_events_exist(
    authenticated_api_client,
):
    response = authenticated_api_client.get(EVENTS_URL)

    assert response.status_code == status.HTTP_200_OK
    assert response.data == []


@pytest.mark.django_db
def test_events_are_ordered_by_start_time(authenticated_api_client, event_payload):
    now = timezone.now()

    event_payload["starts_at"] = now + timedelta(days=30)
    later_event = Event.objects.create(**event_payload)

    event_payload.update(
        {
            "event_code": "CONCERT-002",
            "starts_at": now + timedelta(days=5),
        }
    )

    earlier_event = Event.objects.create(**event_payload)

    response = authenticated_api_client.get(EVENTS_URL)

    assert response.status_code == status.HTTP_200_OK

    assert [event["id"] for event in response.data] == [
        earlier_event.pk,
        later_event.pk,
    ]
