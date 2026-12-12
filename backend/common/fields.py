from rest_framework import serializers


class StrictIntegerField(serializers.IntegerField):
    """Accept integer values without implicit type coercion."""

    def to_internal_value(self, data):
        if isinstance(data, bool) or not isinstance(data, int):
            raise serializers.ValidationError(
                "A valid integer is required.",
                code="invalid",
            )

        return super().to_internal_value(data)
