from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models

from events.choices import EventCategory
from events.constants import MAX_TICKET_PRICE
from events.querysets import EventQuerySet

EVENT_CODE_UNIQUE_CONSTRAINT = "events_unique_event_code"


class Event(models.Model):
    objects = EventQuerySet.as_manager()

    Category = EventCategory

    event_code = models.CharField(max_length=50)

    name = models.CharField(max_length=200)
    venue = models.CharField(max_length=255)

    category = models.CharField(
        max_length=20,
        choices=EventCategory.choices,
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
                condition=models.Q(
                    ticket_price__lte=MAX_TICKET_PRICE,
                ),
                name="events_ticket_price_upper_bound",
            ),
            models.UniqueConstraint(
                fields=["event_code"],
                name=EVENT_CODE_UNIQUE_CONSTRAINT,
            ),
            models.CheckConstraint(
                condition=models.Q(ticket_price__gte=0),
                name="events_non_negative_ticket_price",
            ),
            models.CheckConstraint(
                condition=models.Q(category__in=EventCategory.values),
                name="events_valid_category",
            ),
        ]

    def __str__(self):
        return self.name
