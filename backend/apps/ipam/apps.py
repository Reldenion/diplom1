"""ipam AppConfig."""
from django.apps import AppConfig


class IpamConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.ipam"
    verbose_name = "IPAM — IP-адресное пространство"
