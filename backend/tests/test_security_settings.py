import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent


def load_security_settings(*, debug, overrides=None):
    environment = os.environ.copy()

    environment.update(
        {
            "DJANGO_DEBUG": str(debug).lower(),
            "DJANGO_SECRET_KEY": (
                "test-only-secret-key-for-isolated-settings-verification-123456789"
            ),
            "DJANGO_ALLOWED_HOSTS": "example.com",
            "CORS_ALLOWED_ORIGINS": "https://frontend.example.com",
            "POSTGRES_DB": "test_database",
            "POSTGRES_USER": "test_user",
            "POSTGRES_PASSWORD": "test_password",
            "POSTGRES_HOST": "127.0.0.1",
            "POSTGRES_PORT": "5432",
            "POSTGRES_SSLMODE": "require",
            "DJANGO_HSTS_SECONDS": "0",
            "DJANGO_TRUST_PROXY_HEADERS": "false",
            "CSRF_TRUSTED_ORIGINS": "",
        }
    )

    environment.update(overrides or {})

    script = """
import json

from django.conf import settings

names = [
    "DEBUG",
    "ALLOWED_HOSTS",
    "CORS_ALLOWED_ORIGINS",
    "CSRF_TRUSTED_ORIGINS",
    "SECURE_SSL_REDIRECT",
    "SESSION_COOKIE_SECURE",
    "SESSION_COOKIE_HTTPONLY",
    "CSRF_COOKIE_SECURE",
    "SECURE_HSTS_SECONDS",
    "SECURE_HSTS_INCLUDE_SUBDOMAINS",
    "SECURE_HSTS_PRELOAD",
    "SECURE_PROXY_SSL_HEADER",
    "SECURE_CONTENT_TYPE_NOSNIFF",
    "X_FRAME_OPTIONS",
]

print(json.dumps({
    name: getattr(settings, name)
    for name in names
}))
"""

    environment["DJANGO_SETTINGS_MODULE"] = "config.settings"

    result = subprocess.run(
        [sys.executable, "-c", script],
        cwd=BACKEND_DIR,
        env=environment,
        capture_output=True,
        text=True,
        check=True,
        timeout=15,
    )

    return json.loads(result.stdout)


def test_development_allows_local_http():
    settings = load_security_settings(debug=True)

    assert settings["DEBUG"] is True
    assert settings["SECURE_SSL_REDIRECT"] is False
    assert settings["SESSION_COOKIE_SECURE"] is False
    assert settings["CSRF_COOKIE_SECURE"] is False
    assert settings["SECURE_HSTS_SECONDS"] == 0
    assert settings["SECURE_PROXY_SSL_HEADER"] is None


@pytest.mark.parametrize(
    "setting",
    [
        "SECURE_SSL_REDIRECT",
        "SESSION_COOKIE_SECURE",
        "CSRF_COOKIE_SECURE",
    ],
)
def test_production_enables_transport_security(setting):
    settings = load_security_settings(debug=False)

    assert settings["DEBUG"] is False
    assert settings[setting] is True


@pytest.mark.parametrize("debug", [True, False])
def test_baseline_security_headers_are_enabled(debug):
    settings = load_security_settings(debug=debug)

    assert settings["SESSION_COOKIE_HTTPONLY"] is True
    assert settings["SECURE_CONTENT_TYPE_NOSNIFF"] is True
    assert settings["X_FRAME_OPTIONS"] == "DENY"


def test_production_hsts_can_be_enabled():
    settings = load_security_settings(
        debug=False,
        overrides={
            "DJANGO_HSTS_SECONDS": "300",
        },
    )

    assert settings["SECURE_HSTS_SECONDS"] == 300


def test_development_does_not_enable_hsts():
    settings = load_security_settings(
        debug=True,
        overrides={
            "DJANGO_HSTS_SECONDS": "31536000",
        },
    )

    assert settings["SECURE_HSTS_SECONDS"] == 0


def test_hsts_subdomains_and_preload_are_disabled():
    settings = load_security_settings(
        debug=False,
        overrides={
            "DJANGO_HSTS_SECONDS": "300",
        },
    )

    assert settings["SECURE_HSTS_INCLUDE_SUBDOMAINS"] is False
    assert settings["SECURE_HSTS_PRELOAD"] is False


def test_proxy_headers_are_not_trusted_by_default():
    settings = load_security_settings(debug=False)

    assert settings["SECURE_PROXY_SSL_HEADER"] is None


def test_trusted_reverse_proxy_can_be_configured():
    settings = load_security_settings(
        debug=False,
        overrides={
            "DJANGO_TRUST_PROXY_HEADERS": "true",
        },
    )

    assert settings["SECURE_PROXY_SSL_HEADER"] == [
        "HTTP_X_FORWARDED_PROTO",
        "https",
    ]


def test_csrf_trusted_origins_are_environment_driven():
    settings = load_security_settings(
        debug=False,
        overrides={
            "CSRF_TRUSTED_ORIGINS": (
                "https://api.example.com,https://frontend.example.com"
            ),
        },
    )

    assert settings["CSRF_TRUSTED_ORIGINS"] == [
        "https://api.example.com",
        "https://frontend.example.com",
    ]


def test_csrf_trusted_origins_default_to_empty():
    settings = load_security_settings(debug=False)

    assert settings["CSRF_TRUSTED_ORIGINS"] == []


def test_host_and_cors_allowlists_are_preserved():
    settings = load_security_settings(debug=False)

    assert settings["ALLOWED_HOSTS"] == ["example.com"]

    assert settings["CORS_ALLOWED_ORIGINS"] == ["https://frontend.example.com"]
