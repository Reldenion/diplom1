"""Serializers and views for the Audit Log."""
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, mixins, serializers, viewsets

from .models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    actor_username = serializers.CharField(
        source="actor.username", read_only=True, allow_null=True
    )
    action_display = serializers.CharField(source="get_action_display", read_only=True)

    class Meta:
        model = AuditLog
        fields = [
            "id",
            "actor",
            "actor_username",
            "action",
            "action_display",
            "entity",
            "entity_id",
            "payload",
            "ip_address",
            "created_at",
        ]
        read_only_fields = fields


class AuditLogViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """
    Read-only viewset for the audit log.
    Supports filtering by entity, action, actor, and date range.
    """

    queryset = AuditLog.objects.select_related("actor").all()
    serializer_class = AuditLogSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ["entity", "action", "actor"]
    search_fields = ["entity", "entity_id", "actor__username"]
    ordering_fields = ["created_at", "entity", "action"]
    ordering = ["-created_at"]
