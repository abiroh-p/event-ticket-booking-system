import pytest
import yaml
from django.urls import reverse
from rest_framework.test import APIClient

EXPECTED_OPERATIONS = {
    ("/api/auth/register", "post"),
    ("/api/auth/login", "post"),
    ("/api/auth/refresh", "post"),
    ("/api/auth/me", "get"),
    ("/api/events", "get"),
    ("/api/events", "post"),
    ("/api/events/search", "get"),
    ("/api/events/{id}", "put"),
    ("/api/events/{id}", "delete"),
    ("/api/events/{id}/add-seats", "post"),
    ("/api/events/{id}/book", "post"),
    ("/api/bookings/me", "get"),
    ("/api/bookings/{id}/cancel", "post"),
}

PUBLIC_OPERATIONS = {
    ("/api/auth/register", "post"),
    ("/api/auth/login", "post"),
    ("/api/auth/refresh", "post"),
}

HTTP_METHODS = {
    "get",
    "post",
    "put",
    "patch",
    "delete",
}


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def schema(api_client):
    response = api_client.get(
        reverse("api-schema"),
        HTTP_ACCEPT="application/vnd.oai.openapi",
    )

    assert response.status_code == 200

    return yaml.safe_load(response.content)


@pytest.mark.parametrize(
    ("name", "expected_path"),
    [
        ("api-schema", "/api/schema/"),
        ("api-docs", "/api/docs/"),
        ("api-redoc", "/api/redoc/"),
    ],
)
def test_documentation_routes(name, expected_path):
    assert reverse(name) == expected_path


@pytest.mark.parametrize(
    "url",
    [
        "/api/schema/",
        "/api/docs/",
        "/api/redoc/",
    ],
)
def test_documentation_is_publicly_accessible(api_client, url):
    response = api_client.get(url)

    assert response.status_code == 200


def test_schema_contains_api_metadata(schema):
    assert schema["openapi"].startswith("3.")

    assert schema["info"]["title"] == ("Event Ticket Booking API")

    assert schema["info"]["version"] == "1.0.0"


def test_schema_contains_all_expected_operations(schema):
    actual_operations = {
        (path, method)
        for path, operations in schema["paths"].items()
        for method in operations
        if method in HTTP_METHODS
    }

    assert actual_operations == EXPECTED_OPERATIONS


def test_schema_defines_jwt_bearer_authentication(schema):
    security = schema["components"]["securitySchemes"]

    assert security["jwtAuth"]["type"] == "http"
    assert security["jwtAuth"]["scheme"] == "bearer"
    assert security["jwtAuth"]["bearerFormat"] == "JWT"


@pytest.mark.parametrize(
    ("path", "method"),
    sorted(EXPECTED_OPERATIONS - PUBLIC_OPERATIONS),
)
def test_protected_operations_require_jwt(schema, path, method):
    operation = schema["paths"][path][method]

    assert {"jwtAuth": []} in operation["security"]

    assert {} not in operation["security"]


@pytest.mark.parametrize(
    ("path", "method"),
    sorted(PUBLIC_OPERATIONS),
)
def test_public_operations_do_not_require_jwt(schema, path, method):
    operation = schema["paths"][path][method]

    security = operation.get(
        "security",
        schema.get("security", []),
    )

    assert not security or {} in security


def test_operation_ids_are_unique(schema):
    operation_ids = [
        operation["operationId"]
        for operations in schema["paths"].values()
        for method, operation in operations.items()
        if method in HTTP_METHODS
    ]

    assert len(operation_ids) == len(set(operation_ids))


def test_schema_contains_booking_components(schema):
    components = schema["components"]["schemas"]

    assert {
        "Booking",
        "BookingHistory",
        "BookEvent",
        "BookingEvent",
    }.issubset(components)


def test_schema_contains_event_components(schema):
    components = schema["components"]["schemas"]

    assert {
        "Event",
        "EventUpdate",
        "AddSeats",
    }.issubset(components)
