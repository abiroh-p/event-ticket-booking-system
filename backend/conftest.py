from uuid import uuid4

import pytest


@pytest.fixture(autouse=True)
def isolated_test_cache(settings):
    """Prevent cached state from leaking between test cases."""

    settings.CACHES = {
        "default": {
            "BACKEND": ("django.core.cache.backends.locmem.LocMemCache"),
            "LOCATION": f"test-cache-{uuid4().hex}",
        }
    }

    from django.core.cache import cache

    yield

    cache.clear()
