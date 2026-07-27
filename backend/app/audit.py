import time

from flask import g, request

from .extensions import db
from .models import AuditLog
from .utils.logger import logger

SENSITIVE_KEYS = {"password", "token", "creditCard"}


def sanitize_body(body):
    if not body:
        return None
    return {k: v for k, v in body.items() if k not in SENSITIVE_KEYS}


def start_timer():
    g._request_start = time.time()


def record_audit(response):
    """Called from an `after_request` hook on every /api/* request, mirroring
    the Node `auditLog` middleware which logged every request's outcome."""
    try:
        if not request.path.startswith("/api"):
            return response

        user = getattr(g, "current_user", None)
        duration = int((time.time() - getattr(g, "_request_start", time.time())) * 1000)

        body = None
        if request.is_json:
            body = sanitize_body(request.get_json(silent=True))

        entity_type = request.path.strip("/").split("/")[1] if len(request.path.strip("/").split("/")) > 1 else None

        entry = AuditLog(
            user_id=user.id if user else None,
            user_email=user.email if user else None,
            action=f"{request.method} {request.path}",
            entity_type=entity_type,
            method=request.method,
            endpoint=request.full_path.rstrip("?"),
            status_code=response.status_code,
            ip_address=request.remote_addr,
            user_agent=request.headers.get("User-Agent"),
            request_body=body,
            response_status="success" if response.status_code < 400 else "error",
            duration=duration,
        )
        db.session.add(entry)
        db.session.commit()
    except Exception as e:
        logger.error(f"Audit log creation failed: {e}")
        db.session.rollback()

    return response
