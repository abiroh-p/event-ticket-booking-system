from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from events.models import Event

SEARCH_URL = "/api/events/search"

pytestmark = pytest.mark.django_db


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def authenticated_client(api_client):
    user = get_user_model().objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )

    token = AccessToken.for_user(user)

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    return api_client


@pytest.fixture
def sample_events():
    now = timezone.now()

    concert = Event.objects.create(
        event_code="CONCERT-001",
        name="Summer Music Festival",
        venue="City Convention Centre",
        category="concert",
        starts_at=now + timedelta(days=10),
        ticket_price=Decimal("499.99"),
        seats_available=100,
    )

    conference = Event.objects.create(
        event_code="CONF-001",
        name="Python Developer Conference",
        venue="Tech Park",
        category="conference",
        starts_at=now + timedelta(days=20),
        ticket_price=Decimal("299.00"),
        seats_available=50,
    )

    sports = Event.objects.create(
        event_code="SPORTS-001",
        name="Football Championship",
        venue="City Stadium",
        category="sports",
        starts_at=now + timedelta(days=30),
        ticket_price=Decimal("199.00"),
        seats_available=200,
    )

    past = Event.objects.create(
        event_code="PAST-001",
        name="Previous Music Festival",
        venue="City Convention Centre",
        category="concert",
        starts_at=now - timedelta(days=10),
        ticket_price=Decimal("100.00"),
        seats_available=20,
    )

    return {
        "concert": concert,
        "conference": conference,
        "sports": sports,
        "past": past,
        "now": now,
    }


def test_search_requires_authentication(api_client):
    response = api_client.get(SEARCH_URL)

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


def test_search_without_filters_returns_upcoming_events(
    authenticated_client, sample_events
):
    response = authenticated_client.get(SEARCH_URL)

    assert response.status_code == status.HTTP_200_OK

    assert [event["id"] for event in response.data] == [
        sample_events["concert"].pk,
        sample_events["conference"].pk,
        sample_events["sports"].pk,
    ]


def test_search_by_name_is_case_insensitive(authenticated_client, sample_events):
    response = authenticated_client.get(
        SEARCH_URL,
        {"name": "MUSIC"},
    )

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1

    assert response.data[0]["id"] == sample_events["concert"].pk


def test_search_by_venue_supports_partial_match(authenticated_client, sample_events):
    response = authenticated_client.get(
        SEARCH_URL,
        {"venue": "city"},
    )

    assert response.status_code == status.HTTP_200_OK

    assert {event["id"] for event in response.data} == {
        sample_events["concert"].pk,
        sample_events["sports"].pk,
    }


def test_search_by_category(authenticated_client, sample_events):
    response = authenticated_client.get(
        SEARCH_URL,
        {"category": "conference"},
    )

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1

    assert response.data[0]["id"] == sample_events["conference"].pk


def test_search_by_minimum_price(authenticated_client, sample_events):
    response = authenticated_client.get(
        SEARCH_URL,
        {"min_price": "299.00"},
    )

    assert response.status_code == status.HTTP_200_OK

    assert {event["id"] for event in response.data} == {
        sample_events["concert"].pk,
        sample_events["conference"].pk,
    }


def test_search_by_maximum_price(authenticated_client, sample_events):
    response = authenticated_client.get(
        SEARCH_URL,
        {"max_price": "299.00"},
    )

    assert response.status_code == status.HTTP_200_OK

    assert {event["id"] for event in response.data} == {
        sample_events["conference"].pk,
        sample_events["sports"].pk,
    }


def test_search_by_price_range(authenticated_client, sample_events):
    response = authenticated_client.get(
        SEARCH_URL,
        {
            "min_price": "200.00",
            "max_price": "400.00",
        },
    )

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1

    assert response.data[0]["id"] == sample_events["conference"].pk


def test_search_by_date_range(authenticated_client, sample_events):
    now = sample_events["now"]

    response = authenticated_client.get(
        SEARCH_URL,
        {
            "date_from": (now + timedelta(days=15)).isoformat(),
            "date_to": (now + timedelta(days=25)).isoformat(),
        },
    )

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1

    assert response.data[0]["id"] == sample_events["conference"].pk


def test_search_combines_multiple_filters(authenticated_client, sample_events):
    response = authenticated_client.get(
        SEARCH_URL,
        {
            "venue": "city",
            "category": "sports",
            "max_price": "200.00",
        },
    )

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1

    assert response.data[0]["id"] == sample_events["sports"].pk


def test_search_returns_empty_list_when_no_events_match(
    authenticated_client, sample_events
):
    response = authenticated_client.get(
        SEARCH_URL,
        {"name": "Nonexistent Event"},
    )

    assert response.status_code == status.HTTP_200_OK
    assert response.data == []


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("min_price", "invalid"),
        ("max_price", "invalid"),
        ("min_price", "-1"),
        ("max_price", "-1"),
        ("date_from", "invalid-date"),
        ("date_to", "invalid-date"),
        ("category", "invalid-category"),
    ],
)
def test_search_rejects_invalid_filter_values(authenticated_client, field, value):
    response = authenticated_client.get(
        SEARCH_URL,
        {field: value},
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert field in response.data


def test_search_rejects_inverted_price_range(
    authenticated_client,
):
    response = authenticated_client.get(
        SEARCH_URL,
        {
            "min_price": "500.00",
            "max_price": "100.00",
        },
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_search_rejects_inverted_date_range(
    authenticated_client,
):
    now = timezone.now()

    response = authenticated_client.get(
        SEARCH_URL,
        {
            "date_from": (now + timedelta(days=30)).isoformat(),
            "date_to": (now + timedelta(days=10)).isoformat(),
        },
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
