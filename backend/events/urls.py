from django.urls import path

from events.views import EventCreateView

urlpatterns = [
    path("", EventCreateView.as_view(), name="event-list"),
]
