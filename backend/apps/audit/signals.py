"""
Django signals for automatic audit trail creation.

Hooks into post_save and post_delete signals for all IPAM models.
Stores before/after diffs in AuditLog.payload (JSONB).

Thread-local storage is used to capture the current HTTP request context
(user, IP address) without passing it explicitly through the call stack.
"""
import json
import logging
import threading
from typing import Any

from django.db.models.signals import post_delete, post_save, pre_save
from django.dispatch import receiver

from apps.ipam.models import IPAddress, Subnet, VLAN, VRF

from .models import AuditLog

logger = logging.getLogger(__name__)

# Thread-local store for request context (set by middleware)
_request_context = threading.local()

# Models to audit
AUDITED_MODELS = (VRF, VLAN, Subnet, IPAddress)


# ---------------------------------------------------------------------------
# Public API: set/get request context
# ---------------------------------------------------------------------------

def set_audit_context(user=None, ip_address: str | None = None) -> None:
    """Called from DRF views or middleware to set the audit context."""
    _request_context.user = user
    _request_context.ip_address = ip_address


def get_audit_user():
    return getattr(_request_context, "user", None)


def get_audit_ip() -> str | None:
    return getattr(_request_context, "ip_address", None)


# ---------------------------------------------------------------------------
# Serialization helper
# ---------------------------------------------------------------------------

def _serialize_instance(instance: Any) -> dict:
    """Convert a model instance to a JSON-serializable dict."""
    from django.forms.models import model_to_dict
    try:
        data = model_to_dict(instance)
        # Convert non-serializable types
        return json.loads(json.dumps(data, default=str))
    except Exception as exc:
        logger.warning("Audit serialization failed for %s: %s", instance, exc)
        return {"pk": str(instance.pk)}


def _compute_diff(before: dict, after: dict) -> dict:
    """Compute field-level diff between two state dicts."""
    diff = {}
    all_keys = set(before.keys()) | set(after.keys())
    for key in all_keys:
        old_val = before.get(key)
        new_val = after.get(key)
        if old_val != new_val:
            diff[key] = {"before": old_val, "after": new_val}
    return diff


# ---------------------------------------------------------------------------
# Snapshot storage (pre_save → post_save)
# ---------------------------------------------------------------------------

_pre_save_snapshots: dict[str, dict] = {}


def _snapshot_key(instance: Any) -> str:
    return f"{type(instance).__name__}_{instance.pk}"


# ---------------------------------------------------------------------------
# Signal receivers
# ---------------------------------------------------------------------------

@receiver(pre_save)
def capture_pre_save_snapshot(sender, instance, **kwargs) -> None:
    """Store the before-state of an instance before it is saved."""
    if sender not in AUDITED_MODELS:
        return
    if instance.pk:
        try:
            old_instance = sender.objects.get(pk=instance.pk)
            _pre_save_snapshots[_snapshot_key(instance)] = _serialize_instance(old_instance)
        except sender.DoesNotExist:
            pass


@receiver(post_save)
def handle_post_save(sender, instance, created: bool, **kwargs) -> None:
    """Create AuditLog after save (CREATE or UPDATE)."""
    if sender not in AUDITED_MODELS:
        return

    after = _serialize_instance(instance)
    key = _snapshot_key(instance)
    before = _pre_save_snapshots.pop(key, {})

    action = AuditLog.Action.CREATE if created else AuditLog.Action.UPDATE
    payload = {"before": before, "after": after}
    if not created:
        payload["diff"] = _compute_diff(before, after)

    _write_audit_log(
        action=action,
        entity=sender.__name__,
        entity_id=str(instance.pk),
        payload=payload,
    )


@receiver(post_delete)
def handle_post_delete(sender, instance, **kwargs) -> None:
    """Create AuditLog after deletion."""
    if sender not in AUDITED_MODELS:
        return

    _write_audit_log(
        action=AuditLog.Action.DELETE,
        entity=sender.__name__,
        entity_id=str(instance.pk),
        payload={"before": _serialize_instance(instance), "after": None},
    )


def _write_audit_log(
    action: str,
    entity: str,
    entity_id: str,
    payload: dict,
) -> None:
    """Persist an AuditLog record safely (never raise exceptions)."""
    try:
        AuditLog.objects.create(
            actor=get_audit_user(),
            action=action,
            entity=entity,
            entity_id=entity_id,
            payload=payload,
            ip_address=get_audit_ip(),
        )
    except Exception as exc:
        # Audit must never break the main flow
        logger.error("Failed to write audit log: %s", exc, exc_info=True)
