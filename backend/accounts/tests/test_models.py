import pytest
from django.contrib.auth import get_user_model


def test_email_is_the_authentication_identifier():
    user_model = get_user_model()

    assert user_model.USERNAME_FIELD == "email"


@pytest.mark.django_db
def test_create_user_with_email_and_password():
    user_model = get_user_model()

    user = user_model.objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )

    assert user.pk is not None
    assert user.email == "customer@example.com"
    assert user.check_password("SecurePassword123!")
    assert user.password != "SecurePassword123!"
    assert user.is_active is True
    assert user.is_staff is False
    assert user.is_superuser is False
