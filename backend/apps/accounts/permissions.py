"""Custom DRF permissions for IPAM RBAC."""
from rest_framework.permissions import BasePermission
from rest_framework.request import Request
from rest_framework.views import View


class IsAdminRole(BasePermission):
    """Only users with role=admin or superusers."""

    message = "Доступ разрешён только администраторам."

    def has_permission(self, request: Request, view: View) -> bool:
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_admin
        )


class IsNetworkEngineerOrAdmin(BasePermission):
    """Admins and Network Engineers can write; Read-Only cannot."""

    message = "Недостаточно прав для изменения сетевых объектов."

    def has_permission(self, request: Request, view: View) -> bool:
        if not (request.user and request.user.is_authenticated):
            return False
        # Safe methods are allowed for all authenticated users
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        return request.user.is_network_eng


class IsReadOnlyOrNetworkEngineer(BasePermission):
    """All authenticated users can read; only NetworkEng+ can write."""

    def has_permission(self, request: Request, view: View) -> bool:
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        return request.user.is_network_eng
