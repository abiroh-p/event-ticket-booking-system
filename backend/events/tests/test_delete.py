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


def event_url(event_id):
    return f"/api/events/{event_id}"


def test_admin_can_delete_event(admin_client, event):
    response = admin_client.delete(event_url(event.pk))

    assert response.status_code == status.HTTP_204_NO_CONTENT
    assert not Event.objects.filter(pk=event.pk).exists()
    assert response.content == b""


def test_regular_user_cannot_delete_event(customer_client, event):
    response = customer_client.delete(event_url(event.pk))

    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert Event.objects.filter(pk=event.pk).exists()


def test_unauthenticated_user_cannot_delete_event(api_client, event):
    response = api_client.delete(event_url(event.pk))

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert Event.objects.filter(pk=event.pk).exists()


def test_delete_nonexistent_event_returns_not_found(
    admin_client,
):
    response = admin_client.delete(event_url(999999))

    assert response.status_code == status.HTTP_404_NOT_FOUND


def test_repeated_event_deletion_returns_not_found(admin_client, event):
    url = event_url(event.pk)

    first_response = admin_client.delete(url)
    second_response = admin_client.delete(url)

    assert first_response.status_code == status.HTTP_204_NO_CONTENT
    assert second_response.status_code == status.HTTP_404_NOT_FOUND


def test_deleting_event_does_not_delete_other_events(admin_client, event):
    other_event = Event.objects.create(
        event_code="CONCERT-002",
        name="Another Music Festival",
        venue="Town Hall",
        category="concert",
        starts_at=timezone.now() + timedelta(days=40),
        ticket_price=Decimal("299.00"),
        seats_available=50,
    )

    response = admin_client.delete(event_url(event.pk))

    assert response.status_code == status.HTTP_204_NO_CONTENT
    assert not Event.objects.filter(pk=event.pk).exists()
    assert Event.objects.filter(pk=other_event.pk).exists()
    assert Event.objects.count() == 1


def test_deleted_event_no_longer_appears_in_listing(
    admin_client, customer_client, event
):
    response = admin_client.delete(event_url(event.pk))

    assert response.status_code == status.HTTP_204_NO_CONTENT

    listing = customer_client.get("/api/events")

    assert listing.status_code == status.HTTP_200_OK
    assert listing.data == []
