from django.urls import path

from events.views import EventListCreateView, EventSearchView

urlpatterns = [
    path("", EventListCreateView.as_view(), name="event-list"),
    path("/search", EventSearchView.as_view(), name="event-search"),
]
