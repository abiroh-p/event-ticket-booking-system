from datetime import timedelta
from decimal import Decimal

import pytest
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import serializers

from events.models import Event
from events.serializers import (
    EventSerializer,
    EventUpdateSerializer,
)

pytestmark = pytest.mark.django_db


@pytest.fixture
def event_data():
    return {
        "event_code": "CONCERT-001",
        "name": "Music Festival",
        "venue": "City Convention Centre",
        "category": "concert",
        "starts_at": timezone.now() + timedelta(days=30),
        "ticket_price": Decimal("499.99"),
        "seats_available": 100,
    }


def test_event_code_has_stable_unique_constraint_name(event_data):
    Event.objects.create(**event_data)

    with pytest.raises(IntegrityError) as captured:
        with transaction.atomic():
            Event.objects.create(**event_data)

    database_error = captured.value.__cause__

    assert database_error.sqlstate == "23505"
    assert database_error.diag.constraint_name == "events_unique_event_code"


def test_creation_does_not_mask_unrelated_integrity_error(event_data, monkeypatch):
    existing_event = Event.objects.create(**event_data)

    def fail_with_price_constraint(self, validated_data):
        Event.objects.filter(pk=existing_event.pk).update(ticket_price=Decimal("-1.00"))

    monkeypatch.setattr(
        serializers.ModelSerializer,
        "create",
        fail_with_price_constraint,
    )

    serializer = EventSerializer()

    with pytest.raises(IntegrityError) as captured:
        serializer.create(event_data.copy())

    database_error = captured.value.__cause__

    assert database_error.sqlstate == "23514"
    assert database_error.diag.constraint_name == "events_non_negative_ticket_price"

    existing_event.refresh_from_db()

    assert existing_event.ticket_price == Decimal("499.99")


def test_update_does_not_mask_unrelated_integrity_error(event_data, monkeypatch):
    first_event = Event.objects.create(**event_data)

    second_event = Event.objects.create(
        **{
            **event_data,
            "event_code": "CONCERT-002",
        }
    )

    def fail_with_price_constraint(self, *args, **kwargs):
        Event.objects.filter(pk=second_event.pk).update(ticket_price=Decimal("-1.00"))

    monkeypatch.setattr(
        Event,
        "save",
        fail_with_price_constraint,
    )

    serializer = EventUpdateSerializer(instance=second_event)

    with pytest.raises(IntegrityError) as captured:
        serializer.update(
            second_event,
            {"event_code": first_event.event_code},
        )

    database_error = captured.value.__cause__

    assert database_error.sqlstate == "23514"
    assert database_error.diag.constraint_name == "events_non_negative_ticket_price"

    second_event.refresh_from_db()

    assert second_event.event_code == "CONCERT-002"
    assert second_event.ticket_price == Decimal("499.99")
