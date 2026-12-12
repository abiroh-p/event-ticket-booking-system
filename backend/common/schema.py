from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiResponse

ERROR_DESCRIPTIONS = {
    400: "Invalid input or business rule violation.",
    401: "Authentication required or invalid credentials or token.",
    403: "Insufficient permissions to perform this operation.",
    404: "Requested resource does not exist or is inaccessible.",
    409: "Operation conflicts with business integrity constraints.",
    429: "Request rate limit exceeded. Retry after the indicated delay.",
}


DETAIL_ERROR_SCHEMA = {
    "type": "object",
    "properties": {
        "detail": {"type": "string"},
    },
    "required": ["detail"],
}


def error_responses(*status_codes):
    """Build reusable OpenAPI error response definitions."""

    return {
        code: OpenApiResponse(
            response=(OpenApiTypes.OBJECT if code == 400 else DETAIL_ERROR_SCHEMA),
            description=ERROR_DESCRIPTIONS[code],
        )
        for code in status_codes
    }
