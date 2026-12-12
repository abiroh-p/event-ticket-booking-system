from types import SimpleNamespace

import pytest
from django.contrib.auth import get_user_model
from django.db import IntegrityError
from rest_framework.exceptions import ValidationError

from accounts.serializers import RegistrationSerializer

pytestmark = pytest.mark.django_db

User = get_user_model()


@pytest.fixture
def existing_user():
    return User.objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )


def registration_data():
    return {
        "email": "customer@example.com",
        "password": "SecurePassword123!",
    }


def simulate_integrity_error(
    monkeypatch,
    *,
    sqlstate,
    constraint_name,
):
    database_error = Exception("Simulated PostgreSQL error")

    database_error.sqlstate = sqlstate
    database_error.diag = SimpleNamespace(constraint_name=constraint_name)

    error = IntegrityError("Simulated integrity failure")

    def fail_create_user(**kwargs):
        raise error from database_error

    monkeypatch.setattr(
        User.objects,
        "create_user",
        fail_create_user,
    )

    return error


@pytest.mark.parametrize(
    "constraint_name",
    [
        "accounts_user_email_key",
        "accounts_user_email_ci_unique",
    ],
)
def test_duplicate_email_becomes_validation_error(
    existing_user, monkeypatch, constraint_name
):
    simulate_integrity_error(
        monkeypatch,
        sqlstate="23505",
        constraint_name=constraint_name,
    )

    serializer = RegistrationSerializer()

    with pytest.raises(ValidationError) as captured:
        serializer.create(registration_data())

    assert "email" in captured.value.detail

    assert User.objects.count() == 1


def test_unrelated_unique_violation_is_not_duplicate_email(existing_user, monkeypatch):
    original_error = simulate_integrity_error(
        monkeypatch,
        sqlstate="23505",
        constraint_name="accounts_user_pkey",
    )

    serializer = RegistrationSerializer()

    with pytest.raises(IntegrityError) as captured:
        serializer.create(registration_data())

    assert captured.value is original_error
    assert User.objects.count() == 1


def test_check_constraint_violation_is_not_duplicate_email(existing_user, monkeypatch):
    original_error = simulate_integrity_error(
        monkeypatch,
        sqlstate="23514",
        constraint_name="accounts_example_check",
    )

    serializer = RegistrationSerializer()

    with pytest.raises(IntegrityError) as captured:
        serializer.create(registration_data())

    assert captured.value is original_error
    assert User.objects.count() == 1


def test_unidentified_integrity_error_is_not_duplicate_email(
    existing_user, monkeypatch
):
    original_error = IntegrityError("Unknown integrity failure")

    def fail_create_user(**kwargs):
        raise original_error

    monkeypatch.setattr(
        User.objects,
        "create_user",
        fail_create_user,
    )

    serializer = RegistrationSerializer()

    with pytest.raises(IntegrityError) as captured:
        serializer.create(registration_data())

    assert captured.value is original_error
    assert User.objects.count() == 1


def test_unrelated_integrity_error_without_existing_email(
    monkeypatch,
):
    original_error = simulate_integrity_error(
        monkeypatch,
        sqlstate="23514",
        constraint_name="accounts_example_check",
    )

    serializer = RegistrationSerializer()

    with pytest.raises(IntegrityError) as captured:
        serializer.create(registration_data())

    assert captured.value is original_error
    assert User.objects.count() == 0


def test_real_duplicate_email_violation_is_handled(
    existing_user,
):
    serializer = RegistrationSerializer()

    with pytest.raises(ValidationError) as captured:
        serializer.create(registration_data())

    assert "email" in captured.value.detail

    assert User.objects.count() == 1
