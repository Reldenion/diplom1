"""
Audit middleware — injects request context (user, IP) into
the thread-local store before each request, so signals can
access them without explicit argument passing.
"""
import logging

from apps.audit.signals import set_audit_context

logger = logging.getLogger(__name__)


def _get_client_ip(request) -> str | None:
    """Extract real client IP, respecting X-Forwarded-For for reverse proxies."""
    x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
    if x_forwarded_for:
        return x_forwarded_for.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


class AuditMiddleware:
    """
    Django middleware that sets the audit context on each request.
    Must be placed after AuthenticationMiddleware in MIDDLEWARE.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        user = getattr(request, "user", None)
        if user and not user.is_authenticated:
            user = None

        ip = _get_client_ip(request)
        set_audit_context(user=user, ip_address=ip)

        response = self.get_response(request)

        # Clear context after response (important for thread safety)
        set_audit_context(user=None, ip_address=None)
        return response
