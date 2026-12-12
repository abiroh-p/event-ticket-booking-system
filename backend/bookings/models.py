from decimal import Decimal

from django.conf import settings
from django.core.validators import (
    MaxValueValidator,
    MinValueValidator,
)
from django.db import models

from events.constants import (
    MAX_BOOKING_TOTAL,
    MAX_SEATS,
    MAX_TICKET_PRICE,
)
from events.models import Event


class Booking(models.Model):
    class Status(models.TextChoices):
        CONFIRMED = "confirmed", "Confirmed"
        CANCELLED = "cancelled", "Cancelled"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="bookings",
    )

    event = models.ForeignKey(
        Event,
        on_delete=models.PROTECT,
        related_name="bookings",
    )

    tickets = models.IntegerField(
        validators=[
            MinValueValidator(1),
            MaxValueValidator(MAX_SEATS),
        ],
    )

    unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[
            MinValueValidator(Decimal("0.00")),
        ],
    )

    total_price = models.DecimalField(
        max_digits=20,
        decimal_places=2,
        validators=[
            MinValueValidator(Decimal("0.00")),
        ],
    )

    booked_at = models.DateTimeField(
        auto_now_add=True,
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.CONFIRMED,
    )

    cancelled_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    unit_price__lte=MAX_TICKET_PRICE,
                ),
                name="bookings_unit_price_upper_bound",
            ),
            models.CheckConstraint(
                condition=models.Q(
                    total_price__lte=MAX_BOOKING_TOTAL,
                ),
                name="bookings_total_price_upper_bound",
            ),
            models.CheckConstraint(
                condition=models.Q(tickets__gt=0),
                name="bookings_positive_tickets",
            ),
            models.CheckConstraint(
                condition=models.Q(unit_price__gte=0),
                name="bookings_non_negative_unit_price",
            ),
            models.CheckConstraint(
                condition=models.Q(total_price__gte=0),
                name="bookings_non_negative_total_price",
            ),
            models.CheckConstraint(
                condition=models.Q(
                    total_price=(models.F("tickets") * models.F("unit_price"))
                ),
                name="bookings_consistent_total_price",
            ),
            models.CheckConstraint(
                condition=models.Q(
                    status__in=["confirmed", "cancelled"],
                ),
                name="bookings_valid_status",
            ),
            models.CheckConstraint(
                condition=(
                    ~models.Q(
                        status__in=["confirmed", "cancelled"],
                    )
                    | models.Q(
                        status="confirmed",
                        cancelled_at__isnull=True,
                    )
                    | models.Q(
                        status="cancelled",
                        cancelled_at__isnull=False,
                    )
                ),
                name="bookings_consistent_cancellation_state",
            ),
            models.CheckConstraint(
                condition=(
                    models.Q(cancelled_at__isnull=True)
                    | models.Q(
                        cancelled_at__gte=models.F("booked_at"),
                    )
                ),
                name="bookings_valid_cancellation_time",
            ),
        ]

    def __str__(self):
        return f"Booking {self.pk} - {self.event_id}"
