from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

REFRESH_URL = "/api/auth/refresh"


@pytest.fixture
def user(db):
    return get_user_model().objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
def test_refresh_returns_new_access_token(api_client, user):
    refresh = RefreshToken.for_user(user)

    response = api_client.post(
        REFRESH_URL,
        {"refresh": str(refresh)},
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK

    access = AccessToken(response.data["access"])

    assert str(access["user_id"]) == str(user.pk)
    assert access["token_type"] == "access"


@pytest.mark.django_db
def test_refresh_rejects_invalid_token(api_client):
    response = api_client.post(
        REFRESH_URL,
        {"refresh": "invalid-token"},
        format="json",
    )

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
def test_refresh_rejects_expired_token(api_client, user):
    refresh = RefreshToken.for_user(user)
    refresh.set_exp(lifetime=timedelta(seconds=-1))

    response = api_client.post(
        REFRESH_URL,
        {"refresh": str(refresh)},
        format="json",
    )

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
def test_refresh_rejects_access_token(api_client, user):
    access = AccessToken.for_user(user)

    response = api_client.post(
        REFRESH_URL,
        {"refresh": str(access)},
        format="json",
    )

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
def test_refresh_requires_token(api_client):
    response = api_client.post(
        REFRESH_URL,
        {},
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
