from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.generics import ListAPIView, ListCreateAPIView
from rest_framework.permissions import IsAdminUser, IsAuthenticated

from events.filters import EventFilter
from events.models import Event
from events.serializers import EventSerializer


class EventListCreateView(ListCreateAPIView):
    queryset = Event.objects.all()
    serializer_class = EventSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdminUser()]

        return [IsAuthenticated()]

    def get_queryset(self):
        return (
            super()
            .get_queryset()
            .filter(starts_at__gt=timezone.now())
            .order_by("starts_at", "id")
        )


class EventSearchView(ListAPIView):
    queryset = Event.objects.all()
    serializer_class = EventSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend]
    filterset_class = EventFilter

    def get_queryset(self):
        return (
            super()
            .get_queryset()
            .filter(starts_at__gt=timezone.now())
            .order_by("starts_at", "id")
        )
