"""Correlate requests and record failed login/admin operations after request rollback."""
import uuid
from starlette.middleware.base import BaseHTTPMiddleware
from app.core.logger import logger
from app.core.response import fail_response
from app.db.base import AsyncSessionLocal
from app.services.security_audit import record


class SecurityEventsMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        request.state.request_id = str(uuid.uuid4())
        path = request.url.path.rstrip("/")
        login = path in {"/api/auth/login", "/api/auth/admin/login"} and request.method == "POST"
        admin = path.startswith("/api/admin/") or path == "/api/admin"
        try:
            response = await call_next(request)
        except Exception:
            if not (login or admin):
                raise
            logger.error("Security operation failed; request_id={}", request.state.request_id)
            response = fail_response("Terjadi kesalahan internal server", status_code=500)
        if (login or admin) and response.status_code >= 400:
            if login:
                action = "auth.admin.login" if path.endswith("/admin/login") else "auth.user.login"
            else:
                route = request.scope.get("route")
                template = getattr(route, "path", "")
                action = ("account.updated" if template == "/api/admin/users/{user_id}" and request.method == "PATCH"
                          else "sessions.revoked" if template.endswith("/{user_id}/revoke-sessions") and request.method == "POST"
                          else "admin.access")
            codes = {401: "INVALID_CREDENTIALS" if login else "UNAUTHENTICATED", 403: "FORBIDDEN",
                     404: "NOT_FOUND", 409: "CONFLICT", 422: "INVALID_INPUT", 429: "RATE_LIMITED", 503: "UNAVAILABLE"}
            try:
                async with AsyncSessionLocal() as db:
                    record(db, request, action, actor_id=getattr(request.state, "audit_actor_id", None),
                           target_id=getattr(request.state, "audit_target_id", None), outcome="failure",
                           code=getattr(request.state, "audit_code", codes.get(response.status_code, "INTERNAL_ERROR")))
                    await db.commit()
            except Exception:
                logger.error("Security audit unavailable; request_id={}", request.state.request_id)
                response = fail_response("Journal keamanan belum tersedia. Coba kembali nanti.", status_code=503)
        response.headers["X-Request-ID"] = request.state.request_id
        if path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["X-Frame-Options"] = "SAMEORIGIN"
        response.headers["Content-Security-Policy"] = "frame-ancestors 'self'; object-src 'none'; base-uri 'self'"
        return response
