from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.generics import GenericAPIView, ListAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from bookings.exceptions import CancellationInventoryConflict
from bookings.models import Booking
from bookings.serializers import (
    BookEventSerializer,
    BookingHistorySerializer,
    BookingSerializer,
)
from bookings.services import (
    BookingAlreadyCancelledError,
    BookingNotCancellableError,
    CancellationInventoryOverflowError,
    EventNotBookableError,
    InsufficientSeatsError,
    book_event,
    cancel_booking,
)
from common.schema import error_responses
from events.models import Event


class BookEventView(GenericAPIView):
    serializer_class = BookEventSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["post", "options"]

    @extend_schema(
        summary="Book event tickets",
        description=(
            "Book a positive integer number of tickets for "
            "an upcoming event. Inventory is reduced atomically "
            "and the ticket price is preserved in the booking."
        ),
        request=BookEventSerializer,
        responses={
            201: BookingSerializer,
            **error_responses(400, 401, 404),
        },
    )
    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)

        serializer.is_valid(raise_exception=True)

        try:
            booking = book_event(
                user=request.user,
                event_id=self.kwargs["pk"],
                tickets=serializer.validated_data["tickets"],
            )

        except Event.DoesNotExist as exc:
            raise NotFound("Event not found.") from exc

        except EventNotBookableError as exc:
            raise ValidationError({"event": str(exc)}) from exc

        except InsufficientSeatsError as exc:
            raise ValidationError({"tickets": str(exc)}) from exc

        return Response(
            BookingSerializer(
                booking,
                context=self.get_serializer_context(),
            ).data,
            status=status.HTTP_201_CREATED,
        )


@extend_schema_view(
    get=extend_schema(
        summary="Retrieve personal booking history",
        description=(
            "Return the authenticated user's bookings, including "
            "confirmed and cancelled records, ordered from newest "
            "to oldest."
        ),
        responses={
            200: BookingHistorySerializer(many=True),
            **error_responses(401),
        },
    ),
)
class BookingHistoryView(ListAPIView):
    serializer_class = BookingHistorySerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "head", "options"]
    pagination_class = None
    filter_backends = []

    def get_queryset(self):
        return (
            Booking.objects.filter(user=self.request.user)
            .select_related("event")
            .order_by("-booked_at", "-id")
        )


class BookingCancelView(GenericAPIView):
    serializer_class = BookingSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["post", "options"]

    @extend_schema(
        summary="Cancel a booking",
        description=(
            "Only the booking owner can cancel a confirmed booking "
            "before the event starts. Cancellation restores ticket "
            "inventory atomically and cannot be repeated."
        ),
        request=None,
        responses={
            200: BookingSerializer,
            **error_responses(400, 401, 404, 409),
        },
    )
    def post(self, request, *args, **kwargs):
        try:
            booking = cancel_booking(
                user=request.user,
                booking_id=self.kwargs["pk"],
            )

        except Booking.DoesNotExist as exc:
            raise NotFound("Booking not found.") from exc

        except BookingAlreadyCancelledError as exc:
            raise ValidationError({"detail": str(exc)}) from exc

        except BookingNotCancellableError as exc:
            raise ValidationError({"detail": str(exc)}) from exc

        except CancellationInventoryOverflowError as exc:
            raise CancellationInventoryConflict() from exc

        return Response(
            BookingSerializer(
                booking,
                context=self.get_serializer_context(),
            ).data,
            status=status.HTTP_200_OK,
        )
