from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest
from django.contrib.auth import get_user_model
from django.db import connections
from rest_framework import status
from rest_framework.test import APIClient

from accounts.serializers import RegistrationSerializer


@pytest.mark.concurrency
@pytest.mark.django_db(transaction=True)
def test_concurrent_registration_creates_only_one_user(
    monkeypatch,
):
    barrier = Barrier(2)
    original_create = RegistrationSerializer.create

    def synchronized_create(self, validated_data):
        barrier.wait(timeout=10)
        return original_create(self, validated_data)

    monkeypatch.setattr(
        RegistrationSerializer,
        "create",
        synchronized_create,
    )

    def register(email):
        try:
            client = APIClient()

            response = client.post(
                "/api/auth/register",
                {
                    "email": email,
                    "password": "SecurePassword123!",
                },
                format="json",
            )

            return response.status_code
        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as executor:
        results = list(
            executor.map(
                register,
                [
                    "customer@example.com",
                    "CUSTOMER@example.com",
                ],
            )
        )

    assert sorted(results) == [
        status.HTTP_201_CREATED,
        status.HTTP_400_BAD_REQUEST,
    ]

    assert (
        get_user_model().objects.filter(email__iexact="customer@example.com").count()
        == 1
    )
