from django.urls import path

from events.views import EventListCreateView, EventSearchView

urlpatterns = [
    path("events", EventListCreateView.as_view(), name="event-list"),
    path("events/search", EventSearchView.as_view(), name="event-search"),
]
