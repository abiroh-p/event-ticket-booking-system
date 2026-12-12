import pytest
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

LOGIN_URL = "/api/auth/login"
PASSWORD = "SecurePassword123!"


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return get_user_model().objects.create_user(
        email="customer@example.com",
        password=PASSWORD,
    )


@pytest.mark.django_db
def test_user_can_login_with_valid_credentials(api_client, user):
    response = api_client.post(
        LOGIN_URL,
        {
            "email": user.email,
            "password": PASSWORD,
        },
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK
    assert "access" in response.data
    assert "refresh" in response.data


@pytest.mark.django_db
def test_login_returns_valid_jwt_tokens(api_client, user):
    response = api_client.post(
        LOGIN_URL,
        {
            "email": user.email,
            "password": PASSWORD,
        },
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK

    access = AccessToken(response.data["access"])
    refresh = RefreshToken(response.data["refresh"])

    assert str(access["user_id"]) == str(user.pk)
    assert str(refresh["user_id"]) == str(user.pk)

    assert access["token_type"] == "access"
    assert refresh["token_type"] == "refresh"


@pytest.mark.django_db
def test_login_rejects_incorrect_password(api_client, user):
    response = api_client.post(
        LOGIN_URL,
        {
            "email": user.email,
            "password": "IncorrectPassword123!",
        },
        format="json",
    )

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert "access" not in response.data
    assert "refresh" not in response.data


@pytest.mark.django_db
def test_login_rejects_unknown_email(api_client):
    response = api_client.post(
        LOGIN_URL,
        {
            "email": "unknown@example.com",
            "password": PASSWORD,
        },
        format="json",
    )

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert "access" not in response.data


@pytest.mark.django_db
def test_inactive_user_cannot_login(api_client, user):
    user.is_active = False
    user.save(update_fields=["is_active"])

    response = api_client.post(
        LOGIN_URL,
        {
            "email": user.email,
            "password": PASSWORD,
        },
        format="json",
    )

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert "access" not in response.data


@pytest.mark.django_db
@pytest.mark.parametrize("field", ["email", "password"])
def test_login_requires_mandatory_fields(api_client, user, field):
    credentials = {
        "email": user.email,
        "password": PASSWORD,
    }

    credentials.pop(field)

    response = api_client.post(
        LOGIN_URL,
        credentials,
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert field in response.data


@pytest.mark.django_db
@pytest.mark.parametrize(
    "email",
    [
        "CUSTOMER@EXAMPLE.COM",
        "Customer@Example.com",
        " customer@example.com ",
    ],
)
def test_login_accepts_normalized_email(api_client, user, email):
    response = api_client.post(
        LOGIN_URL,
        {
            "email": email,
            "password": PASSWORD,
        },
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK

    access = AccessToken(response.data["access"])

    assert str(access["user_id"]) == str(user.pk)


@pytest.mark.django_db
def test_case_insensitive_login_still_requires_correct_password(api_client, user):
    response = api_client.post(
        LOGIN_URL,
        {
            "email": "CUSTOMER@EXAMPLE.COM",
            "password": "IncorrectPassword123!",
        },
        format="json",
    )

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert "access" not in response.data
