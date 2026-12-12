from django.urls import path

from events.views import (
    EventAddSeatsView,
    EventDetailView,
    EventListCreateView,
    EventSearchView,
)

urlpatterns = [
    path(
        "events",
        EventListCreateView.as_view(),
        name="event-list",
    ),
    path(
        "events/search",
        EventSearchView.as_view(),
        name="event-search",
    ),
    path(
        "events/<int:pk>",
        EventDetailView.as_view(),
        name="event-detail",
    ),
    path(
        "events/<int:pk>/add-seats",
        EventAddSeatsView.as_view(),
        name="event-add-seats",
    ),
]
