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
    EventNotBookableError,
    InsufficientSeatsError,
    book_event,
)
from events.models import Event

pytestmark = [
    pytest.mark.concurrency,
    pytest.mark.django_db(transaction=True),
]


@pytest.fixture
def user():
    return get_user_model().objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )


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


def get_backend_pid():
    with connection.cursor() as cursor:
        cursor.execute("SELECT pg_backend_pid()")
        return cursor.fetchone()[0]


def wait_until_blocked(
    worker_pid,
    blocker_pid,
    timeout=10,
):
    deadline = monotonic() + timeout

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

    pytest.fail("Booking worker did not block on the expected PostgreSQL transaction.")


def execute_booking(user_id, event_id, pid_queue):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SET lock_timeout = '15s'")

            cursor.execute("SET statement_timeout = '20s'")

        pid_queue.put(get_backend_pid())

        user = get_user_model().objects.get(pk=user_id)

        return book_event(
            user=user,
            event_id=event_id,
            tickets=3,
        )

    finally:
        connections.close_all()


def test_booking_reads_latest_inventory_after_waiting_for_lock(user, event):
    pid_queue = Queue()

    with ThreadPoolExecutor(max_workers=1) as executor:
        with transaction.atomic():
            locked_event = Event.objects.select_for_update().get(pk=event.pk)

            blocker_pid = get_backend_pid()

            future = executor.submit(
                execute_booking,
                user.pk,
                event.pk,
                pid_queue,
            )

            worker_pid = pid_queue.get(timeout=10)

            wait_until_blocked(
                worker_pid,
                blocker_pid,
            )

            assert not future.done()

            locked_event.seats_available = 2

            locked_event.save(
                update_fields=[
                    "seats_available",
                    "updated_at",
                ]
            )

        with pytest.raises(InsufficientSeatsError):
            future.result(timeout=25)

    event.refresh_from_db()

    assert event.seats_available == 2
    assert Booking.objects.count() == 0


def test_booking_rechecks_event_time_after_waiting_for_lock(user, event, monkeypatch):
    pid_queue = Queue()

    initial_time = timezone.now()

    event.starts_at = initial_time + timedelta(minutes=1)

    event.save(update_fields=["starts_at"])

    clock = [initial_time]

    monkeypatch.setattr(
        timezone,
        "now",
        lambda: clock[0],
    )

    with ThreadPoolExecutor(max_workers=1) as executor:
        with transaction.atomic():
            Event.objects.select_for_update().get(pk=event.pk)

            blocker_pid = get_backend_pid()

            future = executor.submit(
                execute_booking,
                user.pk,
                event.pk,
                pid_queue,
            )

            worker_pid = pid_queue.get(timeout=10)

            wait_until_blocked(
                worker_pid,
                blocker_pid,
            )

            assert not future.done()

            # Advance time while the booking is blocked.
            clock[0] = initial_time + timedelta(minutes=2)

        with pytest.raises(EventNotBookableError):
            future.result(timeout=25)

    event.refresh_from_db()

    assert event.seats_available == 100
    assert Booking.objects.count() == 0
