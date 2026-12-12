from django import forms
from django_filters import rest_framework as filters

from events.models import Event


class EventFilterForm(forms.Form):
    def clean(self):
        cleaned_data = super().clean()

        min_price = cleaned_data.get("min_price")
        max_price = cleaned_data.get("max_price")

        if min_price is not None and max_price is not None and min_price > max_price:
            self.add_error(
                "max_price",
                "Maximum price must be greater than or equal to minimum price.",
            )

        date_from = cleaned_data.get("date_from")
        date_to = cleaned_data.get("date_to")

        if date_from is not None and date_to is not None and date_from > date_to:
            self.add_error(
                "date_to",
                "End date must be greater than or equal to start date.",
            )

        return cleaned_data


class EventFilter(filters.FilterSet):
    name = filters.CharFilter(
        field_name="name",
        lookup_expr="icontains",
    )

    venue = filters.CharFilter(
        field_name="venue",
        lookup_expr="icontains",
    )

    category = filters.ChoiceFilter(
        field_name="category",
        choices=Event.Category.choices,
    )

    min_price = filters.NumberFilter(
        field_name="ticket_price",
        lookup_expr="gte",
        min_value=0,
    )

    max_price = filters.NumberFilter(
        field_name="ticket_price",
        lookup_expr="lte",
        min_value=0,
    )

    date_from = filters.IsoDateTimeFilter(
        field_name="starts_at",
        lookup_expr="gte",
    )

    date_to = filters.IsoDateTimeFilter(
        field_name="starts_at",
        lookup_expr="lte",
    )

    class Meta:
        model = Event
        fields = (
            "name",
            "venue",
            "category",
            "min_price",
            "max_price",
            "date_from",
            "date_to",
        )
        form = EventFilterForm
