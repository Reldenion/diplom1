"""AppConfig for audit app — registers signals."""
from django.apps import AppConfig


class AuditConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.audit"
    verbose_name = "Журнал аудита"

    def ready(self) -> None:
        import apps.audit.signals  # noqa: F401
