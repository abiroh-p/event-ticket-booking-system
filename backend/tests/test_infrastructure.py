from django.conf import settings
from django.db import connection


def test_database_backend_is_postgresql():
    assert connection.vendor == "postgresql"


def test_timezone_support_is_enabled():
    assert settings.USE_TZ is True


def test_rest_api_requires_authentication_by_default():
    permissions = settings.REST_FRAMEWORK["DEFAULT_PERMISSION_CLASSES"]

    assert permissions == ["rest_framework.permissions.IsAuthenticated"]


def test_jwt_authentication_is_configured():
    authentication = settings.REST_FRAMEWORK["DEFAULT_AUTHENTICATION_CLASSES"]

    assert "rest_framework_simplejwt.authentication.JWTAuthentication" in authentication
