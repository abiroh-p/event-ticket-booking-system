from rest_framework import serializers

from bookings.models import Booking
from events.constants import MAX_SEATS
from events.models import Event


class StrictIntegerField(serializers.IntegerField):
    def to_internal_value(self, data):
        if isinstance(data, bool) or not isinstance(data, int):
            raise serializers.ValidationError(
                "A valid integer is required.",
                code="invalid",
            )

        return super().to_internal_value(data)


class BookEventSerializer(serializers.Serializer):
    tickets = StrictIntegerField(
        min_value=1,
        max_value=MAX_SEATS,
    )


class BookingSerializer(serializers.ModelSerializer):
    class Meta:
        model = Booking

        fields = (
            "id",
            "user",
            "event",
            "tickets",
            "unit_price",
            "total_price",
            "status",
            "booked_at",
            "cancelled_at",
        )

        read_only_fields = fields


class BookingEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event

        fields = (
            "id",
            "event_code",
            "name",
            "venue",
            "category",
            "starts_at",
        )

        read_only_fields = fields


class BookingHistorySerializer(BookingSerializer):
    event_details = BookingEventSerializer(
        source="event",
        read_only=True,
    )

    class Meta(BookingSerializer.Meta):
        fields = BookingSerializer.Meta.fields + ("event_details",)

        read_only_fields = fields
