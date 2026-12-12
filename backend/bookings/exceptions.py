from rest_framework import status
from rest_framework.exceptions import APIException


class CancellationInventoryConflict(APIException):
    status_code = status.HTTP_409_CONFLICT

    default_detail = (
        "Cancelling this booking would exceed the maximum supported seat inventory."
    )

    default_code = "cancellation_inventory_conflict"
