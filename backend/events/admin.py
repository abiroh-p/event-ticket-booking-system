from django.contrib import admin

from common.admin import ReadOnlyModelAdmin
from events.models import Event


@admin.register(Event)
class EventAdmin(ReadOnlyModelAdmin):
    list_display = (
        "event_code",
        "name",
        "category",
        "venue",
        "starts_at",
        "ticket_price",
        "seats_available",
    )

    list_filter = (
        "category",
        "starts_at",
    )

    search_fields = (
        "event_code",
        "name",
        "venue",
    )

    ordering = (
        "starts_at",
        "id",
    )

    list_per_page = 50
