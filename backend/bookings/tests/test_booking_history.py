from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from bookings.models import Booking
from bookings.services import book_event
from events.models import Event

pytestmark = pytest.mark.django_db

HISTORY_URL = "/api/bookings/me"


@pytest.fixture
def user():
    return get_user_model().objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )


@pytest.fixture
def other_user():
    return get_user_model().objects.create_user(
        email="other@example.com",
        password="SecurePassword123!",
    )


@pytest.fixture
def admin():
    return get_user_model().objects.create_superuser(
        email="admin@example.com",
        password="AdminPassword123!",
    )


def authenticated_client(user):
    client = APIClient()

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(user)}")

    return client


@pytest.fixture
def customer_client(user):
    return authenticated_client(user)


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


def test_unauthenticated_user_cannot_view_booking_history():
    response = APIClient().get(HISTORY_URL)

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


def test_user_without_bookings_receives_empty_history(
    customer_client,
):
    response = customer_client.get(HISTORY_URL)

    assert response.status_code == status.HTTP_200_OK
    assert response.data == []


def test_user_can_view_own_booking(customer_client, user, event):
    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    response = customer_client.get(HISTORY_URL)

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1

    data = response.data[0]

    assert data["id"] == booking.pk
    assert data["user"] == user.pk
    assert data["event"] == event.pk
    assert data["tickets"] == 3
    assert data["unit_price"] == "499.99"
    assert data["total_price"] == "1499.97"
    assert data["status"] == "confirmed"
    assert data["booked_at"] is not None
    assert data["cancelled_at"] is None


def test_user_cannot_view_other_users_bookings(
    customer_client, user, other_user, event
):
    own_booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    book_event(
        user=other_user,
        event_id=event.pk,
        tickets=5,
    )

    response = customer_client.get(HISTORY_URL)

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1
    assert response.data[0]["id"] == own_booking.pk
    assert response.data[0]["user"] == user.pk


def test_user_cannot_override_booking_owner_through_query(
    customer_client, user, other_user, event
):
    own_booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    book_event(
        user=other_user,
        event_id=event.pk,
        tickets=5,
    )

    response = customer_client.get(
        HISTORY_URL,
        {"user": other_user.pk},
    )

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1
    assert response.data[0]["id"] == own_booking.pk


def test_administrator_only_receives_own_booking_history(admin, user, event):
    admin_booking = book_event(
        user=admin,
        event_id=event.pk,
        tickets=2,
    )

    book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    response = authenticated_client(admin).get(HISTORY_URL)

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1
    assert response.data[0]["id"] == admin_booking.pk
    assert response.data[0]["user"] == admin.pk


def test_booking_history_includes_cancelled_bookings(customer_client, user, event):
    confirmed = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    cancelled = Booking.objects.create(
        user=user,
        event=event,
        tickets=2,
        unit_price=Decimal("499.99"),
        total_price=Decimal("999.98"),
    )

    cancelled.status = Booking.Status.CANCELLED
    cancelled.cancelled_at = cancelled.booked_at

    cancelled.save(update_fields=["status", "cancelled_at"])

    response = customer_client.get(HISTORY_URL)

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 2

    history = {item["id"]: item for item in response.data}

    assert history[confirmed.pk]["status"] == "confirmed"
    assert history[confirmed.pk]["cancelled_at"] is None

    assert history[cancelled.pk]["status"] == "cancelled"
    assert history[cancelled.pk]["cancelled_at"] is not None


def test_booking_history_includes_past_events(customer_client, user, event):
    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    event.starts_at = timezone.now() - timedelta(days=1)
    event.save(update_fields=["starts_at"])

    response = customer_client.get(HISTORY_URL)

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1
    assert response.data[0]["id"] == booking.pk


def test_booking_history_is_ordered_newest_first(customer_client, user, event):
    first = book_event(
        user=user,
        event_id=event.pk,
        tickets=1,
    )

    second = book_event(
        user=user,
        event_id=event.pk,
        tickets=2,
    )

    third = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    now = timezone.now()

    Booking.objects.filter(pk=first.pk).update(booked_at=now - timedelta(minutes=3))

    Booking.objects.filter(pk=second.pk).update(booked_at=now - timedelta(minutes=2))

    Booking.objects.filter(pk=third.pk).update(booked_at=now - timedelta(minutes=1))

    response = customer_client.get(HISTORY_URL)

    assert response.status_code == status.HTTP_200_OK

    assert [item["id"] for item in response.data] == [
        third.pk,
        second.pk,
        first.pk,
    ]


def test_booking_history_has_deterministic_timestamp_ties(customer_client, user, event):
    first = book_event(
        user=user,
        event_id=event.pk,
        tickets=1,
    )

    second = book_event(
        user=user,
        event_id=event.pk,
        tickets=2,
    )

    Booking.objects.filter(pk__in=[first.pk, second.pk]).update(
        booked_at=timezone.now()
    )

    response = customer_client.get(HISTORY_URL)

    assert response.status_code == status.HTTP_200_OK

    assert [item["id"] for item in response.data] == [
        second.pk,
        first.pk,
    ]


def test_booking_history_contains_event_details(customer_client, user, event):
    book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    response = customer_client.get(HISTORY_URL)

    assert response.status_code == status.HTTP_200_OK

    details = response.data[0]["event_details"]

    assert details["id"] == event.pk
    assert details["event_code"] == event.event_code
    assert details["name"] == event.name
    assert details["venue"] == event.venue
    assert details["category"] == event.category
    assert details["starts_at"] is not None


def test_booking_history_preserves_original_ticket_price(customer_client, user, event):
    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    event.ticket_price = Decimal("799.99")
    event.save(update_fields=["ticket_price"])

    response = customer_client.get(HISTORY_URL)

    assert response.status_code == status.HTTP_200_OK

    data = response.data[0]

    assert data["id"] == booking.pk
    assert data["unit_price"] == "499.99"
    assert data["total_price"] == "1499.97"


def test_booking_history_reflects_current_event_metadata(customer_client, user, event):
    book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    event.name = "Rescheduled Music Festival"
    event.venue = "New Convention Centre"

    event.save(update_fields=["name", "venue"])

    response = customer_client.get(HISTORY_URL)

    assert response.status_code == status.HTTP_200_OK

    details = response.data[0]["event_details"]

    assert details["name"] == event.name
    assert details["venue"] == event.venue


def test_booking_history_does_not_modify_persistent_state(customer_client, user, event):
    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    response = customer_client.get(HISTORY_URL)

    assert response.status_code == status.HTTP_200_OK

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 97
    assert Booking.objects.count() == 1
    assert booking.status == Booking.Status.CONFIRMED
    assert booking.cancelled_at is None


def test_booking_history_rejects_post_requests(
    customer_client,
):
    response = customer_client.post(
        HISTORY_URL,
        {"tickets": 3},
        format="json",
    )

    assert response.status_code == (status.HTTP_405_METHOD_NOT_ALLOWED)


def test_booking_history_query_count_does_not_grow_with_bookings(
    customer_client,
    user,
    event,
    django_assert_num_queries,
):
    book_event(
        user=user,
        event_id=event.pk,
        tickets=1,
    )

    # One query for JWT user lookup, one for booking history
    # including related event details.
    with django_assert_num_queries(2):
        response = customer_client.get(HISTORY_URL)

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 1

    for index in range(5):
        another_event = Event.objects.create(
            event_code=f"EXTRA-{index}",
            name=f"Additional Event {index}",
            venue="Town Hall",
            category="concert",
            starts_at=timezone.now() + timedelta(days=30),
            ticket_price=Decimal("299.00"),
            seats_available=100,
        )

        book_event(
            user=user,
            event_id=another_event.pk,
            tickets=1,
        )

    with django_assert_num_queries(2):
        response = customer_client.get(HISTORY_URL)

    assert response.status_code == status.HTTP_200_OK
    assert len(response.data) == 6
