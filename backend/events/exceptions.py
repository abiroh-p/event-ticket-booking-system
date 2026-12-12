from rest_framework import status
from rest_framework.exceptions import APIException


class EventDeletionConflict(APIException):
    status_code = status.HTTP_409_CONFLICT

    default_detail = "Events with booking history cannot be deleted."

    default_code = "event_has_bookings"
