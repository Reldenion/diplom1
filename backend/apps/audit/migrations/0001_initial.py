"""
Initial migration for the Audit app.
Creates the AuditLog table with JSONB payload field.
"""
import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="AuditLog",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("actor", models.ForeignKey(
                    blank=True, null=True,
                    on_delete=django.db.models.deletion.SET_NULL,
                    related_name="audit_logs",
                    to=settings.AUTH_USER_MODEL,
                    verbose_name="Пользователь",
                )),
                ("action", models.CharField(
                    choices=[("CREATE", "Создание"), ("UPDATE", "Изменение"), ("DELETE", "Удаление")],
                    max_length=10,
                    verbose_name="Действие",
                )),
                ("entity", models.CharField(db_index=True, max_length=64, verbose_name="Сущность")),
                ("entity_id", models.CharField(db_index=True, max_length=64, verbose_name="ID объекта")),
                ("payload", models.JSONField(default=dict, verbose_name="Полезная нагрузка")),
                ("ip_address", models.GenericIPAddressField(blank=True, null=True, verbose_name="IP клиента")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
            ],
            options={
                "verbose_name": "Запись аудита",
                "verbose_name_plural": "Журнал аудита",
                "ordering": ["-created_at"],
                "default_permissions": ("add", "view"),
            },
        ),
    ]
