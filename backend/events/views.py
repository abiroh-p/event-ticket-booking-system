from django.db import transaction
from django.db.models.deletion import ProtectedError
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.generics import (
    GenericAPIView,
    ListAPIView,
    ListCreateAPIView,
    UpdateAPIView,
)
from rest_framework.mixins import DestroyModelMixin
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response

from common.schema import error_responses
from events.exceptions import EventDeletionConflict
from events.filters import EventFilter
from events.models import Event
from events.serializers import (
    AddSeatsSerializer,
    EventSerializer,
    EventUpdateSerializer,
)
from events.services import InventoryOverflowError, add_event_seats


@extend_schema_view(
    get=extend_schema(
        summary="List upcoming events",
        description=("Return upcoming events ordered by their start time."),
        responses={
            200: EventSerializer(many=True),
            **error_responses(401),
        },
    ),
    post=extend_schema(
        summary="Create an event",
        description=(
            "Requires an authenticated administrator. "
            "Create an event with a unique event code and "
            "initial ticket inventory."
        ),
        request=EventSerializer,
        responses={
            201: EventSerializer,
            **error_responses(400, 401, 403),
        },
    ),
)
class EventListCreateView(ListCreateAPIView):
    queryset = Event.objects.all()
    serializer_class = EventSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdminUser()]

        return [IsAuthenticated()]

    def get_queryset(self):
        return super().get_queryset().upcoming()


@extend_schema_view(
    get=extend_schema(
        summary="Search upcoming events",
        description=(
            "Filter upcoming events by name, venue, category, "
            "date range or ticket price range."
        ),
        responses={
            200: EventSerializer(many=True),
            **error_responses(400, 401),
        },
    ),
)
class EventSearchView(ListAPIView):
    queryset = Event.objects.all()
    serializer_class = EventSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend]
    filterset_class = EventFilter

    def get_queryset(self):
        return super().get_queryset().upcoming()


class EventDetailView(DestroyModelMixin, UpdateAPIView):
    queryset = Event.objects.all()
    serializer_class = EventUpdateSerializer
    permission_classes = [IsAdminUser]
    http_method_names = ["put", "delete", "options"]

    def get_queryset(self):
        return super().get_queryset().select_for_update()

    @extend_schema(
        summary="Update an event",
        description=(
            "Requires an authenticated administrator. "
            "Update event details without directly changing "
            "available seat inventory. Use the add-seats "
            "operation to increase inventory."
        ),
        request=EventUpdateSerializer,
        responses={
            200: EventUpdateSerializer,
            **error_responses(400, 401, 403, 404),
        },
    )
    @transaction.atomic
    def put(self, request, *args, **kwargs):
        return super().put(request, *args, **kwargs)

    @extend_schema(
        summary="Delete an event",
        description=(
            "Requires an authenticated administrator. "
            "Delete an event only if it has no booking history."
        ),
        responses={
            204: None,
            **error_responses(401, 403, 404, 409),
        },
    )
    @transaction.atomic
    def delete(self, request, *args, **kwargs):
        try:
            return self.destroy(request, *args, **kwargs)

        except ProtectedError as exc:
            raise EventDeletionConflict() from exc


class EventAddSeatsView(GenericAPIView):
    queryset = Event.objects.all()
    serializer_class = AddSeatsSerializer
    permission_classes = [IsAdminUser]
    http_method_names = ["post", "options"]

    @extend_schema(
        summary="Add seats to an event",
        description=(
            "Requires an authenticated administrator. "
            "Increase available seat inventory transactionally "
            "using a positive integer quantity. "
            "Return the updated event resource."
        ),
        request=AddSeatsSerializer,
        responses={
            200: EventSerializer,
            **error_responses(400, 401, 403, 404),
        },
    )
    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            event = add_event_seats(
                event_id=self.kwargs["pk"],
                seats=serializer.validated_data["seats"],
            )

        except Event.DoesNotExist as exc:
            raise NotFound("Event not found.") from exc

        except InventoryOverflowError as exc:
            raise ValidationError({"seats": str(exc)}) from exc

        return Response(
            EventSerializer(
                event,
                context=self.get_serializer_context(),
            ).data,
            status=status.HTTP_200_OK,
        )
