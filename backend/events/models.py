from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models


class Event(models.Model):
    class Category(models.TextChoices):
        CONCERT = "concert", "Concert"
        CONFERENCE = "conference", "Conference"
        SPORTS = "sports", "Sports"
        THEATRE = "theatre", "Theatre"
        OTHER = "other", "Other"

    event_code = models.CharField(
        max_length=50,
        unique=True,
    )

    name = models.CharField(max_length=200)
    venue = models.CharField(max_length=255)

    category = models.CharField(
        max_length=20,
        choices=Category.choices,
    )

    starts_at = models.DateTimeField()

    ticket_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.00"))],
    )

    seats_available = models.PositiveIntegerField()

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(ticket_price__gte=0),
                name="events_non_negative_ticket_price",
            ),
            models.CheckConstraint(
                condition=models.Q(
                    category__in=[
                        "concert",
                        "conference",
                        "sports",
                        "theatre",
                        "other",
                    ]
                ),
                name="events_valid_category",
            ),
        ]

    def __str__(self):
        return self.name
