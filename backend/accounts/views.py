from drf_spectacular.utils import (
    extend_schema,
    extend_schema_view,
    inline_serializer,
)
from rest_framework import serializers
from rest_framework.generics import CreateAPIView, RetrieveAPIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from accounts.serializers import (
    RegistrationSerializer,
    UserProfileSerializer,
)
from common.schema import error_responses


@extend_schema_view(
    post=extend_schema(
        summary="Register a customer",
        description=(
            "Create a customer account using a unique email address "
            "and a valid password."
        ),
        responses={
            201: RegistrationSerializer,
            **error_responses(400, 429),
        },
    ),
)
class RegistrationView(CreateAPIView):
    serializer_class = RegistrationSerializer
    permission_classes = [AllowAny]
    authentication_classes = []

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_register"


@extend_schema_view(
    post=extend_schema(
        summary="Authenticate a user",
        description=(
            "Authenticate using email and password and obtain "
            "JWT access and refresh tokens."
        ),
        responses={
            200: inline_serializer(
                name="LoginResponse",
                fields={
                    "access": serializers.CharField(),
                    "refresh": serializers.CharField(),
                },
            ),
            **error_responses(400, 401, 429),
        },
    ),
)
class LoginView(TokenObtainPairView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_login"


@extend_schema_view(
    post=extend_schema(
        summary="Refresh an access token",
        description=("Exchange a valid refresh token for a new access token."),
        responses={
            200: inline_serializer(
                name="RefreshResponse",
                fields={
                    "access": serializers.CharField(),
                },
            ),
            **error_responses(400, 401, 429),
        },
    ),
)
class RefreshView(TokenRefreshView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_refresh"


@extend_schema_view(
    get=extend_schema(
        summary="Retrieve authenticated user",
        description="Return the authenticated user's profile.",
        responses={
            200: UserProfileSerializer,
            **error_responses(401),
        },
    ),
)
class UserProfileView(RetrieveAPIView):
    serializer_class = UserProfileSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user
