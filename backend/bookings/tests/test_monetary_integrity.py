from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.db import IntegrityError, connection, transaction
from django.utils import timezone

from bookings.models import Booking
from events.models import Event

pytestmark = pytest.mark.django_db


@pytest.fixture
def booking():
    user = get_user_model().objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )

    event = Event.objects.create(
        event_code="CONCERT-001",
        name="Music Festival",
        venue="City Convention Centre",
        category="concert",
        starts_at=timezone.now() + timedelta(days=30),
        ticket_price=Decimal("499.99"),
        seats_available=100,
    )

    return Booking.objects.create(
        user=user,
        event=event,
        tickets=3,
        unit_price=Decimal("499.99"),
        total_price=Decimal("1499.97"),
    )


def test_database_rejects_nan_booking_prices(booking):
    table = connection.ops.quote_name(Booking._meta.db_table)

    with pytest.raises(IntegrityError) as captured:
        with transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute(
                    f"""
                    UPDATE {table}
                    SET unit_price = 'NaN'::numeric,
                        total_price = 'NaN'::numeric
                    WHERE id = %s
                    """,
                    [booking.pk],
                )

    database_error = captured.value.__cause__

    assert database_error.sqlstate == "23514"

    booking.refresh_from_db()

    assert booking.unit_price == Decimal("499.99")
    assert booking.total_price == Decimal("1499.97")


@pytest.mark.parametrize(
    ("column", "constraint_name"),
    [
        (
            "unit_price",
            "bookings_non_negative_unit_price",
        ),
        (
            "total_price",
            "bookings_non_negative_total_price",
        ),
    ],
)
def test_individual_price_constraint_rejects_negative_values(
    booking, column, constraint_name
):
    table = connection.ops.quote_name(Booking._meta.db_table)

    other_constraints = [
        "bookings_consistent_total_price",
    ]

    with pytest.raises(IntegrityError) as captured:
        with transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute("SET CONSTRAINTS ALL IMMEDIATE")

                for name in other_constraints:
                    quoted_name = connection.ops.quote_name(name)

                    cursor.execute(
                        f"""
                        ALTER TABLE {table}
                        DROP CONSTRAINT {quoted_name}
                        """
                    )

                quoted_column = connection.ops.quote_name(column)

                cursor.execute(
                    f"""
                    UPDATE {table}
                    SET {quoted_column} = %s
                    WHERE id = %s
                    """,
                    [Decimal("-1.00"), booking.pk],
                )

    database_error = captured.value.__cause__

    assert database_error.sqlstate == "23514"
    assert database_error.diag.constraint_name == constraint_name

    booking.refresh_from_db()

    assert booking.unit_price == Decimal("499.99")
    assert booking.total_price == Decimal("1499.97")


def test_database_rejects_nan_event_ticket_price(booking):
    table = connection.ops.quote_name(Event._meta.db_table)

    with pytest.raises(IntegrityError) as captured:
        with transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute(
                    f"""
                    UPDATE {table}
                    SET ticket_price = 'NaN'::numeric
                    WHERE id = %s
                    """,
                    [booking.event_id],
                )

    assert captured.value.__cause__.sqlstate == "23514"

    booking.event.refresh_from_db()

    assert booking.event.ticket_price == Decimal("499.99")
