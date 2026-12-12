from django.urls import path

from events.views import (
    EventListCreateView,
    EventSearchView,
    EventUpdateView,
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
        EventUpdateView.as_view(),
        name="event-detail",
    ),
]
