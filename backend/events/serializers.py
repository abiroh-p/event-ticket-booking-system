from django.db import IntegrityError, transaction
from rest_framework import serializers

from events.models import Event


class EventSerializer(serializers.ModelSerializer):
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
            if Event.objects.filter(event_code=validated_data["event_code"]).exists():
                raise serializers.ValidationError(
                    {"event_code": ("An event with this event code already exists.")}
                ) from exc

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
            event_code = validated_data.get(
                "event_code",
                instance.event_code,
            )

            if (
                Event.objects.filter(event_code=event_code)
                .exclude(pk=instance.pk)
                .exists()
            ):
                raise serializers.ValidationError(
                    {"event_code": ("An event with this event code already exists.")}
                ) from exc

            raise
