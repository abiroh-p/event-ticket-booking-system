from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from queue import Queue
from time import monotonic, sleep

import pytest
from django.contrib.auth import get_user_model
from django.db import connection, connections, transaction
from django.utils import timezone

from bookings.models import Booking
from bookings.services import (
    BookingNotCancellableError,
    book_event,
    cancel_booking,
)
from events.models import Event

pytestmark = [
    pytest.mark.concurrency,
    pytest.mark.django_db(transaction=True),
]


def get_backend_pid():
    with connection.cursor() as cursor:
        cursor.execute("SELECT pg_backend_pid()")
        return cursor.fetchone()[0]


def wait_until_blocked(worker_pid, blocker_pid):
    deadline = monotonic() + 10

    while monotonic() < deadline:
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT pg_blocking_pids(%s)",
                [worker_pid],
            )

            blocking_pids = cursor.fetchone()[0]

        if blocker_pid in blocking_pids:
            return

        sleep(0.02)

    pytest.fail(
        "Cancellation worker did not block on the expected PostgreSQL transaction."
    )


def execute_cancellation(user_id, booking_id, pid_queue):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SET lock_timeout = '15s'")
            cursor.execute("SET statement_timeout = '20s'")

        pid_queue.put(get_backend_pid())

        user = get_user_model().objects.get(pk=user_id)

        return cancel_booking(
            user=user,
            booking_id=booking_id,
        )

    finally:
        connections.close_all()


def test_cancellation_rechecks_time_after_waiting_for_lock(
    monkeypatch,
):
    user = get_user_model().objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )

    initial_time = timezone.now()

    event = Event.objects.create(
        event_code="CONCERT-001",
        name="Summer Music Festival",
        venue="City Convention Centre",
        category="concert",
        starts_at=initial_time + timedelta(minutes=10),
        ticket_price=Decimal("499.99"),
        seats_available=100,
    )

    booking = book_event(
        user=user,
        event_id=event.pk,
        tickets=3,
    )

    event.refresh_from_db()

    original_updated_at = event.updated_at
    clock = [initial_time]

    monkeypatch.setattr(
        timezone,
        "now",
        lambda: clock[0],
    )

    pid_queue = Queue()

    with ThreadPoolExecutor(max_workers=1) as executor:
        with transaction.atomic():
            Event.objects.select_for_update().get(pk=event.pk)

            blocker_pid = get_backend_pid()

            future = executor.submit(
                execute_cancellation,
                user.pk,
                booking.pk,
                pid_queue,
            )

            worker_pid = pid_queue.get(timeout=10)

            wait_until_blocked(
                worker_pid,
                blocker_pid,
            )

            assert not future.done()

            # Advance the application clock past event start.
            clock[0] = event.starts_at + timedelta(seconds=1)

        with pytest.raises(BookingNotCancellableError):
            future.result(timeout=25)

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.seats_available == 97
    assert event.updated_at == original_updated_at

    assert booking.status == Booking.Status.CONFIRMED
    assert booking.cancelled_at is None
    assert booking.tickets == 3
    assert booking.total_price == Decimal("1499.97")

    assert Booking.objects.count() == 1
