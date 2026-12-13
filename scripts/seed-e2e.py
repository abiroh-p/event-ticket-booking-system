from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.db import connection
from django.utils import timezone

from events.models import Event


# Destructive operations must never reach the development database.
settings = connection.settings_dict

assert settings["NAME"] == "evently_e2e"
assert settings["USER"] == "evently_e2e"
assert str(settings["PORT"]) == "5433"
assert settings["HOST"] == "127.0.0.1"

with connection.cursor() as cursor:
    cursor.execute("SELECT current_database(), current_user")
    database, user = cursor.fetchone()

assert database == "evently_e2e"
assert user == "evently_e2e"

call_command("flush", interactive=False)

User = get_user_model()

accounts = [
    ("customer@evently.test", False),
    ("customer2@evently.test", False),
    ("admin@evently.test", True),
]

for email, is_admin in accounts:
    User.objects.create_user(
        email=email,
        password="EventlyE2ETest!2026",
        first_name="E2E",
        last_name="Tester",
        is_staff=is_admin,
        is_superuser=is_admin,
    )

now = timezone.now()

events = [
    (
        "E2E-001",
        "Technology Conference",
        "Convention Centre",
        "conference",
        "499.99",
        100,
        7,
    ),
    (
        "E2E-002",
        "Live Music Festival",
        "City Arena",
        "concert",
        "999.00",
        5,
        10,
    ),
    (
        "E2E-003",
        "Football Championship",
        "City Stadium",
        "sports",
        "299.00",
        0,
        14,
    ),
    (
        "E2E-004",
        "Community Meetup",
        "Community Hall",
        "other",
        "0.00",
        25,
        20,
    ),
    (
        "E2E-005",
        "Past Music Event",
        "City Arena",
        "concert",
        "399.00",
        50,
        -7,
    ),
]

for code, name, venue, category, price, seats, days in events:
    Event.objects.create(
        event_code=code,
        name=name,
        venue=venue,
        category=category,
        starts_at=now + timedelta(days=days),
        ticket_price=Decimal(price),
        seats_available=seats,
    )

print("E2E fixtures initialized.")
print("Users:", User.objects.count())
print("Events:", Event.objects.count())
