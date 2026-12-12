import pytest
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APIClient

REGISTER_URL = "/api/auth/register"


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def registration_data():
    return {
        "email": "customer@example.com",
        "password": "SecurePassword123!",
        "first_name": "John",
        "last_name": "Doe",
    }


@pytest.mark.django_db
def test_user_can_register(api_client, registration_data):
    response = api_client.post(
        REGISTER_URL,
        registration_data,
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED

    user = get_user_model().objects.get(email=registration_data["email"])

    assert user.first_name == registration_data["first_name"]
    assert user.last_name == registration_data["last_name"]
    assert response.data["id"] == user.pk
    assert response.data["email"] == user.email


@pytest.mark.django_db
def test_registration_hashes_password(api_client, registration_data):
    response = api_client.post(
        REGISTER_URL,
        registration_data,
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED

    user = get_user_model().objects.get(email=registration_data["email"])

    assert user.check_password(registration_data["password"])
    assert user.password != registration_data["password"]


@pytest.mark.django_db
def test_registration_does_not_expose_password(api_client, registration_data):
    response = api_client.post(
        REGISTER_URL,
        registration_data,
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED
    assert "password" not in response.data


@pytest.mark.django_db
def test_registration_creates_regular_user(api_client, registration_data):
    response = api_client.post(
        REGISTER_URL,
        registration_data,
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED

    user = get_user_model().objects.get(email=registration_data["email"])

    assert user.is_staff is False
    assert user.is_superuser is False
    assert user.is_active is True


@pytest.mark.django_db
@pytest.mark.parametrize("field", ["email", "password"])
def test_registration_requires_mandatory_fields(api_client, registration_data, field):
    registration_data.pop(field)

    response = api_client.post(
        REGISTER_URL,
        registration_data,
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert field in response.data
    assert get_user_model().objects.count() == 0


@pytest.mark.django_db
@pytest.mark.parametrize(
    "email",
    ["", "invalid-email", "customer@", "   "],
)
def test_registration_rejects_invalid_email(api_client, registration_data, email):
    registration_data["email"] = email

    response = api_client.post(
        REGISTER_URL,
        registration_data,
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "email" in response.data
    assert get_user_model().objects.count() == 0


@pytest.mark.django_db
@pytest.mark.parametrize(
    "password",
    ["", "abc", "password", "123456789012"],
)
def test_registration_rejects_weak_password(api_client, registration_data, password):
    registration_data["password"] = password

    response = api_client.post(
        REGISTER_URL,
        registration_data,
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "password" in response.data
    assert get_user_model().objects.count() == 0


@pytest.mark.django_db
@pytest.mark.parametrize(
    "email",
    ["customer@example.com", "CUSTOMER@EXAMPLE.COM"],
)
def test_registration_rejects_duplicate_email(api_client, registration_data, email):
    user_model = get_user_model()

    user_model.objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )

    registration_data["email"] = email

    response = api_client.post(
        REGISTER_URL,
        registration_data,
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "email" in response.data
    assert user_model.objects.count() == 1


@pytest.mark.django_db
def test_registration_prevents_privilege_escalation(api_client, registration_data):
    registration_data.update(
        {
            "is_staff": True,
            "is_superuser": True,
        }
    )

    response = api_client.post(
        REGISTER_URL,
        registration_data,
        format="json",
    )

    assert response.status_code == status.HTTP_201_CREATED

    user = get_user_model().objects.get(email=registration_data["email"])

    assert user.is_staff is False
    assert user.is_superuser is False
