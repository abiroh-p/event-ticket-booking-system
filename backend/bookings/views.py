from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.generics import GenericAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from bookings.serializers import (
    BookEventSerializer,
    BookingSerializer,
)
from bookings.services import (
    EventNotBookableError,
    InsufficientSeatsError,
    book_event,
)
from events.models import Event


class BookEventView(GenericAPIView):
    serializer_class = BookEventSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["post", "options"]

    @extend_schema(
        request=BookEventSerializer,
        responses={201: BookingSerializer},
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
