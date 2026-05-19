"""
Audit Trail model.

Every CRUD operation on IPAM entities is automatically recorded via Django signals.
Payload is stored as JSONB for flexible querying.
"""
from django.conf import settings
from django.db import models


class AuditLog(models.Model):
    """
    Immutable audit record.

    Fields:
        actor      — user who performed the action (nullable for system events)
        action     — CREATE | UPDATE | DELETE
        entity     — model class name (e.g. 'Subnet', 'IPAddress')
        entity_id  — PK of the affected object
        payload    — JSONB: {before: {...}, after: {...}, diff: {...}}
        ip_address — client IP for traceability
        created_at — immutable timestamp
    """

    class Action(models.TextChoices):
        CREATE = "CREATE", "Создание"
        UPDATE = "UPDATE", "Изменение"
        DELETE = "DELETE", "Удаление"

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="audit_logs",
        verbose_name="Пользователь",
    )
    action = models.CharField(
        max_length=10,
        choices=Action.choices,
        verbose_name="Действие",
    )
    entity = models.CharField(
        max_length=64,
        verbose_name="Сущность",
        db_index=True,
    )
    entity_id = models.CharField(
        max_length=64,
        verbose_name="ID объекта",
        db_index=True,
    )
    payload = models.JSONField(
        default=dict,
        verbose_name="Полезная нагрузка",
        help_text="JSON-объект с полями before/after/diff",
    )
    ip_address = models.GenericIPAddressField(
        null=True,
        blank=True,
        verbose_name="IP клиента",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        verbose_name = "Запись аудита"
        verbose_name_plural = "Журнал аудита"
        ordering = ["-created_at"]
        # Make log immutable at DB level — no update/delete permissions granted
        default_permissions = ("add", "view")

    def __str__(self) -> str:
        actor = self.actor.username if self.actor else "system"
        return f"[{self.created_at:%Y-%m-%d %H:%M:%S}] {actor} {self.action} {self.entity}#{self.entity_id}"

    def save(self, *args, **kwargs) -> None:
        """Prevent updates — audit logs are immutable."""
        if self.pk:
            raise ValueError("AuditLog records are immutable and cannot be updated.")
        super().save(*args, **kwargs)
