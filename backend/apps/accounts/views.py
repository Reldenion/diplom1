"""Views for accounts app — user management + auth."""
import logging

from django.contrib.auth import update_session_auth_hash
from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .models import User
from .permissions import IsAdminRole
from .serializers import (
    ChangePasswordSerializer,
    CustomTokenObtainPairSerializer,
    UserCreateSerializer,
    UserSerializer,
    UserUpdateSerializer,
)

logger = logging.getLogger(__name__)


class CustomTokenObtainPairView(TokenObtainPairView):
    """JWT login — returns access + refresh tokens with user info."""

    serializer_class = CustomTokenObtainPairSerializer


class UserViewSet(viewsets.ModelViewSet):
    """
    CRUD for users.
    - Admin: all operations
    - NetworkEng: can read users, update own profile
    - ReadOnly: can read users only
    """

    queryset = User.objects.all().order_by("username")
    filter_fields = ["role", "is_active", "department"]
    search_fields = ["username", "email", "first_name", "last_name", "department"]
    ordering_fields = ["username", "date_joined"]

    def get_serializer_class(self):
        if self.action == "create":
            return UserCreateSerializer
        if self.action in ("update", "partial_update"):
            return UserUpdateSerializer
        return UserSerializer

    def get_permissions(self):
        if self.action in ("create", "destroy"):
            return [IsAdminRole()]
        if self.action in ("update", "partial_update"):
            return [permissions.IsAuthenticated()]
        return [permissions.IsAuthenticated()]

    def update(self, request: Request, *args, **kwargs) -> Response:
        """Non-admins can only update their own profile."""
        instance = self.get_object()
        if not request.user.is_admin and instance != request.user:
            return Response(
                {"detail": "Вы не можете редактировать других пользователей."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().update(request, *args, **kwargs)

    @action(detail=False, methods=["get"], url_path="me")
    def me(self, request: Request) -> Response:
        """Return current authenticated user's profile."""
        serializer = UserSerializer(request.user)
        return Response(serializer.data)

    @action(detail=False, methods=["post"], url_path="change-password")
    def change_password(self, request: Request) -> Response:
        """Allow user to change their own password."""
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = request.user
        if not user.check_password(serializer.validated_data["old_password"]):
            return Response(
                {"old_password": "Неверный текущий пароль."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(serializer.validated_data["new_password"])
        user.save()
        logger.info("User %s changed their password.", user.username)
        return Response({"detail": "Пароль успешно изменён."})
