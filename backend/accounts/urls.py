from django.urls import path

from accounts.views import (
    LoginView,
    RefreshView,
    RegistrationView,
    UserProfileView,
)

urlpatterns = [
    path(
        "register",
        RegistrationView.as_view(),
        name="register",
    ),
    path(
        "login",
        LoginView.as_view(),
        name="login",
    ),
    path(
        "refresh",
        RefreshView.as_view(),
        name="refresh",
    ),
    path(
        "me",
        UserProfileView.as_view(),
        name="profile",
    ),
]
