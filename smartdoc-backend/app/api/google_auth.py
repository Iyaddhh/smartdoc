"""Google login/linking lokal; sesi akhir tetap milik SmartDoc."""
import hmac
import secrets
import uuid
from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict
from sqlalchemy import delete, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.responses import RedirectResponse

from app.core.auth_cookies import REFRESH_COOKIE, cookie_options, digest, require_csrf
from app.core.config import settings
from app.core.datetime_utils import utc_now
from app.core.limiter import limiter
from app.core.response import ok_response
from app.core.security import get_current_user
from app.db.base import get_db
from app.models.auth_session import AuthSession
from app.models.google_auth import GoogleOAuthAttempt
from app.models.user import User
from app.services import google_auth as provider
from app.services.auth_sessions import create_session, lock_account, set_session_cookies

router = APIRouter(prefix="/api/auth/google", tags=["Auth"])
BINDING_COOKIE = "smartdoc_google_oauth"
TTL_SECONDS = 300


class GoogleStart(BaseModel):
    model_config = ConfigDict(extra="forbid")
    intent: Literal["login", "link"] = "login"


def redirect(path: str):
    response = RedirectResponse(settings.FRONTEND_URL.rstrip("/") + path, status_code=303,
                                headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"})
    response.delete_cookie(BINDING_COOKIE, **cookie_options())
    return response


def failure(code="invalid", intent="login"):
    # Hanya kode internal tetap; tidak pernah merender error/URL dari provider.
    route = "/auth/onboarding" if intent == "link" and code not in {"expired", "denied"} else "/login"
    allowed = {"invalid", "expired", "cancelled", "unavailable", "account_conflict", "denied", "retry"}
    return redirect(f"{route}?google_error={code if code in allowed else 'invalid'}")


@router.get("/config")
async def config():
    return ok_response(data={"enabled": settings.google_enabled})


@router.post("/start", dependencies=[Depends(require_csrf)])
@limiter.limit("10/minute")
async def start(request: Request, body: GoogleStart, db: AsyncSession = Depends(get_db)):
    if not settings.google_enabled:
        raise HTTPException(503, "Login Google lokal belum dikonfigurasi.")
    user, session = None, None
    if body.intent == "link":
        user = await get_current_user(request=request, token=None, db=db)
        user = await lock_account(db, user.id)
        if user.role != "user" or not user.is_active or not user.email_verified:
            raise HTTPException(403, "Google hanya dapat dihubungkan oleh akun User aktif dan terverifikasi.")
        session = (await db.execute(select(AuthSession).where(AuthSession.user_id == user.id,
            AuthSession.token_hash == digest(request.cookies.get(REFRESH_COOKIE, ""))).with_for_update())).scalar_one_or_none()
        if not session or session.revoked_at or session.expires_at <= utc_now():
            raise HTTPException(401, "Masuk kembali sebelum menghubungkan Google.")
        if user.google_sub:
            raise HTTPException(409, "Akun Google sudah terhubung.")
    state, binding = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    previous = request.cookies.get(BINDING_COOKIE, "")
    await db.execute(delete(GoogleOAuthAttempt).where(GoogleOAuthAttempt.expires_at <= utc_now()))
    if previous:
        await db.execute(delete(GoogleOAuthAttempt).where(GoogleOAuthAttempt.binding_hash == digest(previous)))
    db.add(GoogleOAuthAttempt(state_hash=digest(state), binding_hash=digest(binding), intent=body.intent,
        accept_terms=False, remember_me=False,
        user_id=user.id if user else None, session_id=session.id if session else None,
        token_version=user.token_version if user else None, expires_at=utc_now() + timedelta(seconds=TTL_SECONDS)))
    await db.commit()
    response = ok_response(data={"authorization_url": provider.authorization_url(state, binding)})
    response.set_cookie(BINDING_COOKIE, binding, httponly=True, max_age=TTL_SECONDS, **cookie_options())
    return response


async def complete(db, request, attempt, claims):
    subject, email = claims["sub"], claims["email"]
    if attempt.intent == "link":
        user = await lock_account(db, attempt.user_id)
        if (not user or user.role != "user" or not user.is_active or not user.email_verified
                or user.token_version != attempt.token_version):
            raise provider.GoogleAuthError("denied")
        session = (await db.execute(select(AuthSession).where(AuthSession.id == attempt.session_id)
                                   .with_for_update().execution_options(populate_existing=True))).scalar_one_or_none()
        if (not session or session.user_id != user.id or session.revoked_at or session.expires_at <= utc_now()
                or not hmac.compare_digest(session.token_hash, digest(request.cookies.get(REFRESH_COOKIE, "")))):
            raise provider.GoogleAuthError("expired")
        if user.email.lower() != email or (user.google_sub and user.google_sub != subject):
            raise provider.GoogleAuthError("account_conflict")
        user.google_sub = subject
        await db.commit()
        return redirect("/auth/onboarding?google_linked=1")

    user = (await db.execute(select(User).where(User.google_sub == subject).with_for_update()
                            .execution_options(populate_existing=True))).scalar_one_or_none()
    if not user:
        existing = (await db.execute(select(User.id).where(func.lower(User.email) == email))).scalar_one_or_none()
        if existing:
            raise provider.GoogleAuthError("account_conflict")
        name = claims.get("name")
        user = User(id=uuid.uuid4(), username="user_" + uuid.uuid4().hex[:20], email=email,
            google_sub=subject, hashed_password=None, role="user", email_verified=True, is_active=True,
            token_version=0, display_name=name.strip()[:100] if isinstance(name, str) else "",
            onboarding_complete=False)
        db.add(user)
        await db.flush()
    if user.role != "user" or not user.is_active or not user.email_verified:
        raise provider.GoogleAuthError("denied")
    session, raw = create_session(db, user)
    await db.commit()
    response = redirect("/dashboard" if user.onboarding_complete and user.hashed_password else "/auth/onboarding")
    set_session_cookies(response, user, session, raw)
    return response


@router.get("/callback")
@limiter.limit("20/minute")
async def callback(request: Request, db: AsyncSession = Depends(get_db)):
    params = request.query_params
    # Uvicorn access logging mengambil query dari scope saat response dikirim.
    request.scope["query_string"] = b""
    if not settings.google_enabled:
        return failure("unavailable")
    state, code, error = params.get("state", ""), params.get("code", ""), params.get("error", "")
    binding = request.cookies.get(BINDING_COOKIE, "")
    if (not 20 <= len(state) <= 128 or not 20 <= len(binding) <= 128
            or any(len(params.getlist(key)) > 1 for key in ("state", "code", "error"))):
        return failure()
    # RETURNING memakai conditional UPDATE agar callback paralel tidak mengonsumsi dua kali.
    attempt = (await db.execute(update(GoogleOAuthAttempt).where(
        GoogleOAuthAttempt.state_hash == digest(state), GoogleOAuthAttempt.binding_hash == digest(binding),
        GoogleOAuthAttempt.used_at.is_(None), GoogleOAuthAttempt.expires_at > utc_now())
        .values(used_at=utc_now()).returning(GoogleOAuthAttempt))).scalar_one_or_none()
    await db.commit()
    if not attempt:
        return failure("expired")
    intent = attempt.intent
    if error:
        return failure("cancelled" if error == "access_denied" else "invalid", intent)
    if not 1 <= len(code) <= 4096:
        return failure("invalid", intent)
    try:
        claims = await provider.exchange_code(code, state, binding)
        return await complete(db, request, attempt, claims)
    except provider.GoogleAuthError as exc:
        await db.rollback()
        return failure(exc.code, intent)
    except IntegrityError:
        await db.rollback()
        return failure("account_conflict", intent)
