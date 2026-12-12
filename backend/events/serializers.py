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
