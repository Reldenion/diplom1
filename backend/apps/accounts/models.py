"""
Custom User model with RBAC roles for IPAM.

Roles:
- ADMIN        — full access to all resources
- NETWORK_ENG  — can read/create/update network objects
- READ_ONLY    — read-only access to all network objects
"""
from django.contrib.auth.models import AbstractUser
from django.db import models


class Role(models.TextChoices):
    ADMIN = "admin", "Администратор"
    NETWORK_ENG = "network_eng", "Сетевой инженер"
    READ_ONLY = "read_only", "Только чтение"


class User(AbstractUser):
    """
    Extended user model with explicit role field.
    Inherits username/password/email from AbstractUser.
    """

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.READ_ONLY,
        verbose_name="Роль",
    )
    department = models.CharField(
        max_length=128,
        blank=True,
        verbose_name="Отдел",
    )
    phone = models.CharField(
        max_length=20,
        blank=True,
        verbose_name="Телефон",
    )

    class Meta:
        verbose_name = "Пользователь"
        verbose_name_plural = "Пользователи"
        ordering = ["username"]

    def __str__(self) -> str:
        return f"{self.username} ({self.get_role_display()})"

    # ------------------------------------------------------------------
    # Permission helpers
    # ------------------------------------------------------------------

    @property
    def is_admin(self) -> bool:
        return self.role == Role.ADMIN or self.is_superuser

    @property
    def is_network_eng(self) -> bool:
        return self.role in (Role.ADMIN, Role.NETWORK_ENG) or self.is_superuser

    @property
    def is_read_only(self) -> bool:
        return self.role == Role.READ_ONLY and not self.is_superuser
