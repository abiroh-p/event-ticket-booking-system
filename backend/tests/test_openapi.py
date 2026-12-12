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


EXPECTED_RESPONSES = [
    ("/api/auth/register", "post", {"201", "400", "429"}),
    ("/api/auth/login", "post", {"200", "400", "401", "429"}),
    ("/api/auth/refresh", "post", {"200", "400", "401", "429"}),
    ("/api/auth/me", "get", {"200", "401"}),
    ("/api/events", "get", {"200", "401"}),
    ("/api/events", "post", {"201", "400", "401", "403"}),
    ("/api/events/search", "get", {"200", "400", "401"}),
    (
        "/api/events/{id}",
        "put",
        {"200", "400", "401", "403", "404"},
    ),
    (
        "/api/events/{id}",
        "delete",
        {"204", "401", "403", "404", "409"},
    ),
    (
        "/api/events/{id}/add-seats",
        "post",
        {"200", "400", "401", "403", "404"},
    ),
    (
        "/api/events/{id}/book",
        "post",
        {"201", "400", "401", "404"},
    ),
    ("/api/bookings/me", "get", {"200", "401"}),
    (
        "/api/bookings/{id}/cancel",
        "post",
        {"200", "400", "401", "404", "409"},
    ),
]


@pytest.mark.parametrize(
    ("path", "method", "expected_responses"),
    EXPECTED_RESPONSES,
)
def test_operation_documents_expected_responses(
    schema, path, method, expected_responses
):
    responses = schema["paths"][path][method]["responses"]

    missing = expected_responses - set(responses)

    assert not missing, (
        f"{method.upper()} {path} is missing responses: {sorted(missing)}"
    )


@pytest.mark.parametrize(
    ("path", "status_code", "component"),
    [
        (
            "/api/events/{id}/add-seats",
            "200",
            "Event",
        ),
        (
            "/api/events/{id}/book",
            "201",
            "Booking",
        ),
    ],
)
def test_action_response_returns_correct_resource(schema, path, status_code, component):
    response_schema = schema["paths"][path]["post"]["responses"][status_code][
        "content"
    ]["application/json"]["schema"]

    assert response_schema["$ref"] == (f"#/components/schemas/{component}")


def test_cancellation_does_not_require_request_body(schema):
    operation = schema["paths"]["/api/bookings/{id}/cancel"]["post"]

    assert "requestBody" not in operation

    response_schema = operation["responses"]["200"]["content"]["application/json"][
        "schema"
    ]

    assert response_schema["$ref"] == ("#/components/schemas/Booking")


@pytest.mark.parametrize(
    ("component", "field"),
    [
        ("BookEvent", "tickets"),
        ("AddSeats", "seats"),
    ],
)
def test_quantity_fields_are_documented_as_integers(schema, component, field):
    component_schema = schema["components"]["schemas"][component]

    quantity = component_schema["properties"][field]

    assert quantity["type"] == "integer"
    assert quantity["minimum"] == 1
    assert quantity["maximum"] == 2147483647
    assert field in component_schema["required"]


@pytest.mark.parametrize(
    ("path", "method"),
    [
        ("/api/events", "post"),
        ("/api/events/{id}", "put"),
        ("/api/events/{id}", "delete"),
        ("/api/events/{id}/add-seats", "post"),
    ],
)
def test_administrator_operations_document_access_requirement(schema, path, method):
    operation = schema["paths"][path][method]

    description = operation.get("description", "").lower()

    assert "administrator" in description


def test_cancellation_documents_ownership_requirement(schema):
    operation = schema["paths"]["/api/bookings/{id}/cancel"]["post"]

    description = operation.get("description", "").lower()

    assert "owner" in description
