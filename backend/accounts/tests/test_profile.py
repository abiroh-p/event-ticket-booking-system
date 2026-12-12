from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

PROFILE_URL = "/api/auth/me"


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return get_user_model().objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
        first_name="John",
        last_name="Doe",
    )


@pytest.mark.django_db
def test_authenticated_user_can_view_profile(api_client, user):
    token = AccessToken.for_user(user)

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    response = api_client.get(PROFILE_URL)

    assert response.status_code == status.HTTP_200_OK

    assert response.data == {
        "id": user.pk,
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "is_staff": False,
    }


@pytest.mark.django_db
def test_unauthenticated_user_cannot_view_profile(api_client):
    response = api_client.get(PROFILE_URL)

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
def test_invalid_token_cannot_access_profile(api_client):
    api_client.credentials(HTTP_AUTHORIZATION="Bearer invalid-token")

    response = api_client.get(PROFILE_URL)

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
def test_expired_token_cannot_access_profile(api_client, user):
    token = AccessToken.for_user(user)
    token.set_exp(lifetime=timedelta(seconds=-1))

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    response = api_client.get(PROFILE_URL)

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
def test_admin_profile_exposes_staff_status(api_client):
    admin = get_user_model().objects.create_superuser(
        email="admin@example.com",
        password="AdminPassword123!",
    )

    token = AccessToken.for_user(admin)

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    response = api_client.get(PROFILE_URL)

    assert response.status_code == status.HTTP_200_OK
    assert response.data["is_staff"] is True


@pytest.mark.django_db
def test_inactive_user_cannot_access_profile(api_client, user):
    token = AccessToken.for_user(user)

    user.is_active = False
    user.save(update_fields=["is_active"])

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    response = api_client.get(PROFILE_URL)

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
