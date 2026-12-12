from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib import admin
from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone

from bookings.models import Booking
from bookings.services import book_event
from events.models import Event

pytestmark = pytest.mark.django_db


@pytest.fixture
def admin_user():
    return get_user_model().objects.create_superuser(
        email="admin@example.com",
        password="AdminPassword123!",
    )


@pytest.fixture
def admin_client(client, admin_user):
    client.force_login(admin_user)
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
def booking(event):
    user = get_user_model().objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )

    return book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )


@pytest.fixture(
    params=[
        ("events_event", "event"),
        ("bookings_booking", "booking"),
    ],
    ids=["event", "booking"],
)
def admin_record(request):
    model_name, fixture_name = request.param

    return (
        model_name,
        request.getfixturevalue(fixture_name),
    )


def record_snapshot(record):
    return type(record).objects.filter(pk=record.pk).values().get()


@pytest.mark.parametrize("model", [Event, Booking])
def test_model_is_registered_in_admin(model):
    assert admin.site.is_registered(model)


def test_admin_can_view_record_list(admin_client, admin_record):
    model_name, record = admin_record

    response = admin_client.get(reverse(f"admin:{model_name}_changelist"))

    assert response.status_code == 200

    assert record.pk in {obj.pk for obj in response.context["cl"].result_list}


def test_admin_can_view_record_details(admin_client, admin_record):
    model_name, record = admin_record

    response = admin_client.get(
        reverse(
            f"admin:{model_name}_change",
            args=[record.pk],
        )
    )

    assert response.status_code == 200


def test_admin_cannot_access_creation_form(admin_client, admin_record):
    model_name, record = admin_record

    response = admin_client.get(reverse(f"admin:{model_name}_add"))

    assert response.status_code == 403


def test_admin_cannot_create_record(admin_client, admin_record):
    model_name, record = admin_record

    original_count = type(record).objects.count()

    response = admin_client.post(
        reverse(f"admin:{model_name}_add"),
        {
            "name": "Unauthorized event",
            "tickets": 10,
            "seats_available": 500,
        },
    )

    assert response.status_code == 403
    assert type(record).objects.count() == original_count


def test_admin_cannot_update_record(admin_client, admin_record):
    model_name, record = admin_record

    before = record_snapshot(record)

    response = admin_client.post(
        reverse(
            f"admin:{model_name}_change",
            args=[record.pk],
        ),
        {
            "name": "Modified event",
            "seats_available": 999,
            "tickets": 500,
            "status": "cancelled",
            "total_price": "0.00",
        },
    )

    assert response.status_code == 403
    assert record_snapshot(record) == before


def test_admin_cannot_delete_record(admin_client, admin_record):
    model_name, record = admin_record

    before = record_snapshot(record)

    response = admin_client.post(
        reverse(
            f"admin:{model_name}_delete",
            args=[record.pk],
        ),
        {"post": "yes"},
    )

    assert response.status_code == 403
    assert record_snapshot(record) == before


def test_admin_cannot_bulk_delete_records(admin_client, admin_record):
    model_name, record = admin_record

    before = record_snapshot(record)

    admin_client.post(
        reverse(f"admin:{model_name}_changelist"),
        {
            "action": "delete_selected",
            "_selected_action": [str(record.pk)],
            "post": "yes",
        },
    )

    assert record_snapshot(record) == before


def test_admin_details_have_no_mutable_form_fields(admin_client, admin_record):
    model_name, record = admin_record

    response = admin_client.get(
        reverse(
            f"admin:{model_name}_change",
            args=[record.pk],
        )
    )

    assert response.status_code == 200

    assert not response.context["adminform"].form.fields

    assert response.context["has_view_permission"]
    assert not response.context["has_change_permission"]
    assert not response.context["has_delete_permission"]
    assert not response.context["has_add_permission"]


def test_regular_user_cannot_access_admin_records(client, admin_record):
    model_name, record = admin_record

    user = get_user_model().objects.create_user(
        email="regular@example.com",
        password="SecurePassword123!",
    )

    client.force_login(user)

    response = client.get(reverse(f"admin:{model_name}_changelist"))

    assert response.status_code == 302

    assert reverse("admin:login") in response.url
