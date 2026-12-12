from django.db import IntegrityError, transaction
from rest_framework import serializers
from rest_framework.validators import UniqueValidator

from events.constants import MAX_SEATS
from events.db_errors import is_duplicate_event_code_error
from events.models import Event

DUPLICATE_EVENT_CODE_MESSAGE = "An event with this event code already exists."


def duplicate_event_code_validation_error():
    return serializers.ValidationError(
        {"event_code": DUPLICATE_EVENT_CODE_MESSAGE},
        code="unique",
    )


class EventSerializer(serializers.ModelSerializer):
    event_code = serializers.CharField(
        max_length=50,
        validators=[
            UniqueValidator(
                queryset=Event.objects.all(),
                message=DUPLICATE_EVENT_CODE_MESSAGE,
            )
        ],
    )

    class Meta:
        model = Event
        fields = (
            "id",
            "event_code",
            "name",
            "venue",
            "category",
            "starts_at",
            "ticket_price",
            "seats_available",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "created_at",
            "updated_at",
        )

    def create(self, validated_data):
        try:
            with transaction.atomic():
                return super().create(validated_data)

        except IntegrityError as exc:
            if is_duplicate_event_code_error(exc):
                raise duplicate_event_code_validation_error() from exc

            raise


class EventUpdateSerializer(EventSerializer):
    seats_available = serializers.IntegerField(
        min_value=0,
        required=False,
    )

    def validate_seats_available(self, value):
        if value != self.instance.seats_available:
            raise serializers.ValidationError(
                "Seat inventory cannot be modified directly. "
                "Use the add-seats endpoint."
            )

        return value

    def update(self, instance, validated_data):
        validated_data.pop("seats_available", None)

        try:
            with transaction.atomic():
                for field, value in validated_data.items():
                    setattr(instance, field, value)

                instance.save(
                    update_fields=[
                        *validated_data.keys(),
                        "updated_at",
                    ]
                )

                return instance

        except IntegrityError as exc:
            if is_duplicate_event_code_error(exc):
                raise duplicate_event_code_validation_error() from exc

            raise


class AddSeatsSerializer(serializers.Serializer):
    seats = serializers.IntegerField(
        min_value=1,
        max_value=MAX_SEATS,
    )

    def to_internal_value(self, data):
        if isinstance(data, dict) and isinstance(data.get("seats"), bool):
            raise serializers.ValidationError(
                {"seats": "Seat quantity must be an integer."}
            )

        return super().to_internal_value(data)
