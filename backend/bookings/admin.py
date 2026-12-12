from django.contrib import admin

from bookings.models import Booking
from common.admin import ReadOnlyModelAdmin


@admin.register(Booking)
class BookingAdmin(ReadOnlyModelAdmin):
    list_display = (
        "id",
        "user",
        "event",
        "tickets",
        "unit_price",
        "total_price",
        "status",
        "booked_at",
    )

    list_filter = (
        "status",
        "booked_at",
    )

    search_fields = (
        "user__email",
        "event__event_code",
        "event__name",
    )

    list_select_related = (
        "user",
        "event",
    )

    ordering = (
        "-booked_at",
        "-id",
    )

    list_per_page = 50
