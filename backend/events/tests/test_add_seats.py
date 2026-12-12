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

MAX_SEATS = 2_147_483_647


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


def add_seats_url(event_id):
    return f"/api/events/{event_id}/add-seats"


def test_admin_can_add_seats(admin_client, event):
    response = admin_client.post(
        add_seats_url(event.pk),
        {"seats": 50},
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK

    event.refresh_from_db()

    assert event.seats_available == 150
    assert response.data["id"] == event.pk
    assert response.data["seats_available"] == 150


def test_regular_user_cannot_add_seats(customer_client, event):
    response = customer_client.post(
        add_seats_url(event.pk),
        {"seats": 50},
        format="json",
    )

    assert response.status_code == status.HTTP_403_FORBIDDEN

    event.refresh_from_db()
    assert event.seats_available == 100


def test_unauthenticated_user_cannot_add_seats(api_client, event):
    response = api_client.post(
        add_seats_url(event.pk),
        {"seats": 50},
        format="json",
    )

    assert response.status_code == status.HTTP_401_UNAUTHORIZED

    event.refresh_from_db()
    assert event.seats_available == 100


def test_add_seats_to_nonexistent_event_returns_not_found(
    admin_client,
):
    response = admin_client.post(
        add_seats_url(999999),
        {"seats": 50},
        format="json",
    )

    assert response.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.parametrize(
    "seats",
    [
        0,
        -1,
        2.5,
        3.0,
        "3",
        "3.0",
        "invalid",
        None,
        True,
        False,
        MAX_SEATS + 1,
    ],
)
def test_add_seats_rejects_invalid_quantity(admin_client, event, seats):
    response = admin_client.post(
        add_seats_url(event.pk),
        {"seats": seats},
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "seats" in response.data

    event.refresh_from_db()
    assert event.seats_available == 100


def test_add_seats_requires_quantity(admin_client, event):
    response = admin_client.post(
        add_seats_url(event.pk),
        {},
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "seats" in response.data

    event.refresh_from_db()
    assert event.seats_available == 100


def test_admin_can_add_seats_to_sold_out_event(admin_client, event):
    event.seats_available = 0
    event.save(update_fields=["seats_available"])

    response = admin_client.post(
        add_seats_url(event.pk),
        {"seats": 25},
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK

    event.refresh_from_db()
    assert event.seats_available == 25


def test_multiple_seat_additions_are_accumulated(admin_client, event):
    url = add_seats_url(event.pk)

    first_response = admin_client.post(
        url,
        {"seats": 20},
        format="json",
    )

    second_response = admin_client.post(
        url,
        {"seats": 30},
        format="json",
    )

    assert first_response.status_code == status.HTTP_200_OK
    assert second_response.status_code == status.HTTP_200_OK

    event.refresh_from_db()
    assert event.seats_available == 150


def test_add_seats_rejects_inventory_overflow(admin_client, event):
    event.seats_available = MAX_SEATS - 10
    event.save(update_fields=["seats_available"])

    response = admin_client.post(
        add_seats_url(event.pk),
        {"seats": 11},
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "seats" in response.data

    event.refresh_from_db()
    assert event.seats_available == MAX_SEATS - 10


def test_add_seats_accepts_maximum_inventory(admin_client, event):
    event.seats_available = MAX_SEATS - 10
    event.save(update_fields=["seats_available"])

    response = admin_client.post(
        add_seats_url(event.pk),
        {"seats": 10},
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK

    event.refresh_from_db()
    assert event.seats_available == MAX_SEATS


def test_added_seats_are_visible_in_event_listing(admin_client, customer_client, event):
    response = admin_client.post(
        add_seats_url(event.pk),
        {"seats": 50},
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK

    listing = customer_client.get("/api/events")

    assert listing.status_code == status.HTTP_200_OK
    assert len(listing.data) == 1
    assert listing.data[0]["seats_available"] == 150
