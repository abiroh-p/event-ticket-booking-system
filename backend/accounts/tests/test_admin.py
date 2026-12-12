import pytest
from django.contrib.auth import get_user_model
from django.urls import reverse


@pytest.fixture
def admin_client(client):
    user = get_user_model().objects.create_superuser(
        email="admin@example.com",
        password="AdminPassword123!",
    )
    client.force_login(user)
    return client


@pytest.mark.django_db
def test_admin_can_access_user_list(admin_client):
    response = admin_client.get(reverse("admin:accounts_user_changelist"))

    assert response.status_code == 200


@pytest.mark.django_db
def test_admin_can_access_user_creation_form(admin_client):
    response = admin_client.get(reverse("admin:accounts_user_add"))

    assert response.status_code == 200

    form = response.context["adminform"].form

    assert "email" in form.fields
    assert "username" not in form.fields


@pytest.mark.django_db
def test_admin_can_access_user_edit_form(admin_client):
    user = get_user_model().objects.create_user(
        email="customer@example.com",
        password="SecurePassword123!",
    )

    response = admin_client.get(reverse("admin:accounts_user_change", args=[user.pk]))

    assert response.status_code == 200

    form = response.context["adminform"].form

    assert "email" in form.fields
    assert "username" not in form.fields
