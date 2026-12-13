import subprocess
import sys
from pathlib import Path

from django.conf import settings


def test_whitenoise_follows_security_middleware():
    middleware = settings.MIDDLEWARE

    security_index = middleware.index("django.middleware.security.SecurityMiddleware")

    assert middleware[security_index + 1] == (
        "whitenoise.middleware.WhiteNoiseMiddleware"
    )


def test_static_root_is_configured():
    assert Path(settings.STATIC_ROOT).name == "staticfiles"


def test_debug_uses_standard_static_storage(monkeypatch):
    monkeypatch.setenv("DJANGO_DEBUG", "True")

    result = subprocess.run(
        [
            sys.executable,
            "-c",
            (
                "from config.settings import STORAGES; "
                "print(STORAGES['staticfiles']['BACKEND'])"
            ),
        ],
        capture_output=True,
        text=True,
        check=True,
    )

    assert result.stdout.strip() == (
        "django.contrib.staticfiles.storage.StaticFilesStorage"
    )


def test_production_uses_compressed_manifest_storage(monkeypatch):
    monkeypatch.setenv("DJANGO_DEBUG", "False")

    result = subprocess.run(
        [
            sys.executable,
            "-c",
            (
                "from config.settings import STORAGES; "
                "print(STORAGES['staticfiles']['BACKEND'])"
            ),
        ],
        capture_output=True,
        text=True,
        check=True,
    )

    assert result.stdout.strip() == (
        "whitenoise.storage.CompressedManifestStaticFilesStorage"
    )
