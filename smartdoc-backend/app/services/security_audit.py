"""Security events contain only allowlisted account metadata, never request content."""
import uuid
from datetime import timedelta

from sqlalchemy import delete
from app.core.datetime_utils import utc_now
from app.models.admin_audit import AdminAudit

ACTIONS = ("auth.user.login", "auth.admin.login", "admin.access", "account.updated", "sessions.revoked")
CODES = {"OK", "INVALID_CREDENTIALS", "ACCOUNT_UNAVAILABLE", "EMAIL_UNVERIFIED", "UNAUTHENTICATED",
         "FORBIDDEN", "NOT_FOUND", "CONFLICT", "STALE_ACCOUNT", "ADMIN_PROTECTED", "INVALID_INPUT",
         "RATE_LIMITED", "INTERNAL_ERROR", "UNAVAILABLE"}


def snapshot(value):
    if value is None:
        return None
    result = {}
    for key in ("is_active", "storage_quota_mb", "active_sessions"):
        item = value.get(key)
        if key == "is_active" and type(item) is bool:
            result[key] = item
        elif key != "is_active" and type(item) is int and item >= 0:
            result[key] = item
    return result


def record(db, request, action, *, actor_id=None, target_id=None, outcome="success", code="OK", before=None, after=None):
    if action not in ACTIONS or code not in CODES or outcome not in {"success", "failure"}:
        raise ValueError("Invalid security event")
    db.add(AdminAudit(id=uuid.uuid4(), actor_id=actor_id, target_id=target_id, action=action,
                     outcome=outcome, code=code, request_id=getattr(request.state, "request_id", None),
                     before_state=snapshot(before), after_state=snapshot(after), created_at=utc_now()))


async def cleanup_security_audit(db):
    await db.execute(delete(AdminAudit).where(AdminAudit.created_at < utc_now() - timedelta(days=90)))
    await db.commit()
