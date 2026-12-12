import pytest
from django.core.cache import cache
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle

pytestmark = pytest.mark.django_db

LOGIN_URL = "/api/auth/login"
REGISTER_URL = "/api/auth/register"
REFRESH_URL = "/api/auth/refresh"


@pytest.fixture(autouse=True)
def isolated_throttle_cache(settings, monkeypatch):
    settings.CACHES = {
        "default": {
            "BACKEND": ("django.core.cache.backends.locmem.LocMemCache"),
            "LOCATION": "authentication-throttle-tests",
        }
    }

    settings.REST_FRAMEWORK = {
        **settings.REST_FRAMEWORK,
        "NUM_PROXIES": 0,
    }

    monkeypatch.setattr(
        ScopedRateThrottle,
        "THROTTLE_RATES",
        {
            "auth_login": "2/min",
            "auth_register": "2/min",
            "auth_refresh": "2/min",
        },
    )

    cache.clear()

    yield

    cache.clear()


@pytest.fixture
def api_client():
    return APIClient()


def submit_request(client, url, ip="192.0.2.10"):
    return client.post(
        url,
        {},
        format="json",
        REMOTE_ADDR=ip,
    )


@pytest.mark.parametrize(
    "url",
    [
        LOGIN_URL,
        REGISTER_URL,
        REFRESH_URL,
    ],
    ids=["login", "register", "refresh"],
)
def test_authentication_endpoint_enforces_rate_limit(api_client, url):
    for _ in range(2):
        response = submit_request(api_client, url)

        # Invalid input is processed normally within the limit.
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    response = submit_request(api_client, url)

    assert response.status_code == status.HTTP_429_TOO_MANY_REQUESTS

    assert "detail" in response.data
    assert "Retry-After" in response.headers

    assert 0 < int(response.headers["Retry-After"]) <= 60


def test_authentication_endpoints_have_independent_limits(
    api_client,
):
    for _ in range(2):
        response = submit_request(api_client, LOGIN_URL)

        assert response.status_code == status.HTTP_400_BAD_REQUEST

    blocked = submit_request(api_client, LOGIN_URL)

    assert blocked.status_code == status.HTTP_429_TOO_MANY_REQUESTS

    for url in (REGISTER_URL, REFRESH_URL):
        response = submit_request(api_client, url)

        assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_throttle_limits_are_independent_per_client_ip(
    api_client,
):
    for _ in range(2):
        response = submit_request(
            api_client,
            LOGIN_URL,
            ip="192.0.2.10",
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST

    blocked = submit_request(
        api_client,
        LOGIN_URL,
        ip="192.0.2.10",
    )

    assert blocked.status_code == status.HTTP_429_TOO_MANY_REQUESTS

    another_client = submit_request(
        api_client,
        LOGIN_URL,
        ip="192.0.2.20",
    )

    assert another_client.status_code == status.HTTP_400_BAD_REQUEST
