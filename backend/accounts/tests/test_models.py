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


@pytest.mark.django_db
def test_email_is_normalized_to_lowercase():
    user_model = get_user_model()

    user = user_model.objects.create_user(
        email="CUSTOMER@EXAMPLE.COM",
        password="SecurePassword123!",
    )

    assert user.email == "customer@example.com"


@pytest.mark.django_db
def test_duplicate_email_is_rejected_regardless_of_case():
    from django.db import IntegrityError, transaction

    user_model = get_user_model()

    user_model.objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )

    with pytest.raises(IntegrityError), transaction.atomic():
        user_model.objects.create_user(
            email="CUSTOMER@example.com",
            password="AnotherPassword123!",
        )


@pytest.mark.django_db
def test_database_enforces_case_insensitive_email_uniqueness():
    from django.db import IntegrityError, transaction

    user_model = get_user_model()

    user_model.objects.create(
        email="customer@example.com",
    )

    with pytest.raises(IntegrityError), transaction.atomic():
        user_model.objects.create(
            email="CUSTOMER@example.com",
        )


@pytest.mark.django_db
@pytest.mark.parametrize("email", ["", None, "   "])
def test_create_user_requires_email(email):
    user_model = get_user_model()

    with pytest.raises(ValueError, match="email"):
        user_model.objects.create_user(
            email=email,
            password="SecurePassword123!",
        )


@pytest.mark.django_db
def test_create_superuser_has_admin_privileges():
    user_model = get_user_model()

    user = user_model.objects.create_superuser(
        email="admin@example.com",
        password="AdminPassword123!",
    )

    assert user.is_staff is True
    assert user.is_superuser is True
    assert user.is_active is True
    assert user.check_password("AdminPassword123!")


@pytest.mark.django_db
@pytest.mark.parametrize("field", ["is_staff", "is_superuser"])
def test_create_superuser_rejects_invalid_permissions(field):
    user_model = get_user_model()

    with pytest.raises(ValueError, match=field):
        user_model.objects.create_superuser(
            email="admin@example.com",
            password="AdminPassword123!",
            **{field: False},
        )
