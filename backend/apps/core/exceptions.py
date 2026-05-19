"""Custom DRF exception handler — returns consistent error envelopes."""
import logging

from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def custom_exception_handler(exc: Exception, context: dict) -> Response | None:
    """
    Wrap DRF errors in a unified JSON envelope:
    {
        "success": false,
        "error": {
            "code": "validation_error",
            "message": "...",
            "details": {...}
        }
    }
    """
    response = exception_handler(exc, context)

    if response is not None:
        logger.warning(
            "API error: %s | path=%s | user=%s",
            exc,
            context.get("request").path if context.get("request") else "unknown",
            getattr(context.get("request"), "user", "anonymous"),
        )
        response.data = {
            "success": False,
            "error": {
                "code": _resolve_code(response.status_code),
                "message": _flatten_errors(response.data),
                "details": response.data,
            },
        }

    return response


def _resolve_code(status_code: int) -> str:
    mapping = {
        400: "validation_error",
        401: "authentication_required",
        403: "permission_denied",
        404: "not_found",
        405: "method_not_allowed",
        409: "conflict",
        500: "server_error",
    }
    return mapping.get(status_code, "error")


def _flatten_errors(data: dict | list | str) -> str:
    if isinstance(data, str):
        return data
    if isinstance(data, list):
        return " ".join(str(e) for e in data)
    if isinstance(data, dict):
        messages = []
        for key, value in data.items():
            if isinstance(value, list):
                messages.append(f"{key}: {' '.join(str(v) for v in value)}")
            else:
                messages.append(f"{key}: {value}")
        return "; ".join(messages)
    return str(data)
