from rest_framework.generics import CreateAPIView
from rest_framework.permissions import IsAdminUser

from events.models import Event
from events.serializers import EventSerializer


class EventCreateView(CreateAPIView):
    queryset = Event.objects.all()
    serializer_class = EventSerializer
    permission_classes = [IsAdminUser]
