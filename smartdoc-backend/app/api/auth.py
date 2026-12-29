"""Email/password authentication with rotating server-side sessions."""
import asyncio
import secrets
import uuid
from datetime import timedelta
from typing import Literal
from urllib.parse import urlencode
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from sqlalchemy import select, update, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.auth_cookies import ACCESS_COOKIE, REFRESH_COOKIE, clear_cookies, digest, issue_csrf, require_csrf
from app.core.config import settings
from app.core.logger import logger
from app.core.datetime_utils import utc_now
from app.core.limiter import limiter
from app.core.client_ip import client_ip
from app.core.login_throttle import account_throttle, login_throttle, mail_throttle
from app.services.security_audit import record
from app.core.response import ok_response
from app.core.security import decode_access_token, get_current_user, hash_password, oauth2_scheme, verify_password
from app.db.base import AsyncSessionLocal, get_db
from app.models.auth_session import AuthActionToken, AuthSession
from app.models.user import User
from app.services.auth_sessions import create_session, lock_account, profile, set_session_cookies, revoke_account_sessions
from app.services.mail import send_auth_mail

router = APIRouter(prefix="/api/auth", tags=["Auth"])


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PasswordInput(Input):
    password: str = Field(min_length=8)

    @field_validator("password")
    @classmethod
    def password_limit(cls, value):
        if len(value.encode()) > 72:
            raise ValueError("Password maksimal 72 byte UTF-8.")
        return value


class RegisterRequest(Input):
    email: EmailStr
    accept_terms: bool


class LoginRequest(Input):
    # Existing local demo accounts can use .local addresses; registration still validates deliverable syntax.
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(max_length=256)
    remember_me: bool = False


class EmailRequest(Input):
    email: str = Field(min_length=3, max_length=254)


class ResetRequest(PasswordInput):
    token: str = Field(min_length=20, max_length=200)


class VerifyRequest(ResetRequest):
    confirm_password: str = Field(max_length=256)


class ProfileRequest(Input):
    display_name: str = Field(min_length=1, max_length=100)
    timezone: Literal["Asia/Jakarta"] = "Asia/Jakarta"
    password: str | None = Field(default=None, min_length=8, max_length=72)
    confirm_password: str | None = Field(default=None, max_length=72)

    @field_validator("password")
    @classmethod
    def initial_password_limit(cls, value):
        return PasswordInput.password_limit(value) if value is not None else value

async def send_action(db, user, purpose):
    await db.execute(update(AuthActionToken).where(AuthActionToken.user_id == user.id,
                     AuthActionToken.purpose == purpose, AuthActionToken.used_at.is_(None)).values(used_at=utc_now()))
    raw = secrets.token_urlsafe(40)
    db.add(AuthActionToken(id=uuid.uuid4(), user_id=user.id, purpose=purpose, token_hash=digest(raw),
                           expires_at=utc_now() + timedelta(minutes=30)))
    route = "verify-email" if purpose == "verify" else "reset-password"
    url = f"{settings.FRONTEND_URL.rstrip('/')}/auth/{route}?{urlencode({'token': raw})}"
    email = user.email
    await db.commit()  # Release the account lock before talking to the mail server.
    await asyncio.to_thread(send_auth_mail, email, purpose, url)


async def deliver_auth_mail(email: str, purpose: str, create: bool = False):
    """T-196: runs after the generic response, so neither timing nor errors reveal the account."""
    try:
        async with AsyncSessionLocal() as db:
            query = select(User).where(func.lower(User.email) == email).with_for_update()
            user = (await db.execute(query.execution_options(populate_existing=True))).scalar_one_or_none()
            if create:
                if user:
                    return
                # T-194: no password until the inbox owner sets one through the verification link.
                user = User(id=uuid.uuid4(), username="user_" + uuid.uuid4().hex[:20], email=email,
                            hashed_password=None, role="user", is_active=True, email_verified=False, token_version=0)
                db.add(user)
                try:
                    await db.flush()
                except IntegrityError:
                    return
            if not user or not user.is_active or (purpose == "verify" and user.email_verified):
                return
            await send_action(db, user, purpose)
    except Exception as error:
        logger.warning("Auth email delivery failed: {}", type(error).__name__)


def queue_auth_mail(background: BackgroundTasks, email: str, purpose: str, create: bool = False):
    address = email.strip().lower()
    try:
        mail_throttle.reserve(address, purpose)
    except HTTPException:
        return  # Silently skipped; the last link sent stays valid.
    background.add_task(deliver_auth_mail, address, purpose, create)


@router.get("/csrf")
async def csrf(request: Request):
    response = ok_response(data={})
    issue_csrf(request, response)
    return response


@router.post("/register", status_code=201, dependencies=[Depends(require_csrf)])
@limiter.limit("5/minute")
async def register(request: Request, body: RegisterRequest, background: BackgroundTasks):
    if not body.accept_terms:
        raise HTTPException(422, "Persetujuan syarat diperlukan.")
    queue_auth_mail(background, str(body.email), "verify", create=True)
    return ok_response(message="Jika alamat ini dapat didaftarkan, instruksi verifikasi akan dikirim.", status_code=201)


_DUMMY_PASSWORD_HASH = "$2b$12$7YKdR9NBtWOFJkSzUY29QO40u8ui25s/xX.BTesWFOMEKa.S6wyn6"


async def authenticate(body, db, role, request):
    login_throttle.reserve(str(body.email), client_ip(request))
    account_throttle.reserve(str(body.email))
    user = (await db.execute(select(User).where(func.lower(User.email) == str(body.email).lower().strip())
                            .with_for_update().execution_options(populate_existing=True))).scalar_one_or_none()
    usable = len(body.password.encode()) <= 72 and bool(user) and bool(user.hashed_password)
    checked = await asyncio.to_thread(verify_password, body.password if usable else "invalid-login-input",
                                      user.hashed_password if usable else _DUMMY_PASSWORD_HASH)
    valid = usable and checked
    if not valid:
        raise HTTPException(401, "Email atau password salah.")
    account_throttle.clear(str(body.email))
    if not user.is_active or user.role != role:
        request.state.audit_code = "ACCOUNT_UNAVAILABLE"
        raise HTTPException(403, "Akun tidak aktif atau halaman login tidak sesuai role.")
    if not user.email_verified:
        request.state.audit_code = "EMAIL_UNVERIFIED"
        raise HTTPException(403, "Verifikasi email sebelum masuk.")
    session, raw = create_session(db, user, body.remember_me)
    record(db, request, f"auth.{role}.login", actor_id=user.id, target_id=user.id)
    await db.commit()
    response = ok_response(data=profile(user), message="Login berhasil.")
    set_session_cookies(response, user, session, raw)
    return response


@router.post("/login", dependencies=[Depends(require_csrf)])
@limiter.shared_limit("15/minute", scope="auth-login", key_func=client_ip)
async def login(request: Request, body: LoginRequest, db: AsyncSession = Depends(get_db)):
    return await authenticate(body, db, "user", request)


@router.post("/admin/login", dependencies=[Depends(require_csrf)])
@limiter.shared_limit("15/minute", scope="auth-login", key_func=client_ip)
async def admin_login(request: Request, body: LoginRequest, db: AsyncSession = Depends(get_db)):
    return await authenticate(body, db, "admin", request)


@router.get("/me")
async def me(user: User = Depends(get_current_user)):
    return ok_response(data=profile(user))


@router.patch("/profile")
async def edit_profile(body: ProfileRequest, request: Request, user: User = Depends(get_current_user),
                       db: AsyncSession = Depends(get_db), token: str | None = Depends(oauth2_scheme)):
    user = await lock_account(db, user.id)
    token_data = decode_access_token(token or request.cookies.get(ACCESS_COOKIE, ""))
    if not user or not user.is_active or not user.email_verified:
        raise HTTPException(403, "Akun tidak dapat diperbarui.")
    if not token_data or token_data.token_version != user.token_version:
        raise HTTPException(401, "Sesi telah berakhir. Silakan masuk kembali.")
    current = (await db.execute(select(AuthSession).where(AuthSession.id == uuid.UUID(token_data.session_id))
                               .with_for_update().execution_options(populate_existing=True))).scalar_one_or_none()
    if not current or current.user_id != user.id or current.revoked_at or current.expires_at <= utc_now():
        raise HTTPException(401, "Sesi telah berakhir. Silakan masuk kembali.")
    needs_password = bool(user.role == "user" and user.google_sub and not user.hashed_password)
    if needs_password and (body.password is None or body.password != body.confirm_password):
        raise HTTPException(422, "Buat password SmartDoc dan isi konfirmasi yang sama untuk menyelesaikan profil.")
    if not needs_password and (body.password is not None or body.confirm_password is not None):
        raise HTTPException(422, "Password sudah tersedia. Gunakan fitur lupa password untuk memperbaruinya.")
    user.display_name = body.display_name.strip()
    if not user.display_name:
        raise HTTPException(422, "Nama tampilan wajib diisi.")
    user.timezone = body.timezone
    replacement = None
    if needs_password:
        user.hashed_password = await asyncio.to_thread(hash_password, body.password)
        if current.expires_at <= utc_now():
            raise HTTPException(401, "Sesi telah berakhir. Silakan masuk kembali.")
        await revoke_account_sessions(db, user)
        replacement = create_session(db, user, current.remember_me, current.expires_at)
    user.onboarding_complete = True
    await db.commit()
    response = ok_response(data=profile(user))
    if replacement:
        session, raw = replacement
        set_session_cookies(response, user, session, raw)
    return response


@router.post("/refresh", dependencies=[Depends(require_csrf)])
@limiter.limit("30/minute")
async def refresh(request: Request, db: AsyncSession = Depends(get_db)):
    raw = request.cookies.get(REFRESH_COOKIE, "")
    user = (await db.execute(select(User).join(AuthSession, AuthSession.user_id == User.id)
        .where(AuthSession.token_hash == digest(raw)).with_for_update(of=User)
        .execution_options(populate_existing=True))).scalar_one_or_none()
    if not user:
        raise HTTPException(401, "Sesi tidak valid.")
    old = (await db.execute(select(AuthSession).where(AuthSession.token_hash == digest(raw)).with_for_update()
                           .execution_options(populate_existing=True))).scalar_one()
    if old.expires_at <= utc_now() or not user.is_active or not user.email_verified:
        raise HTTPException(401, "Sesi telah berakhir.")
    if old.revoked_at:
        await revoke_account_sessions(db, user)
        await db.commit()
        raise HTTPException(401, "Token sesi sudah dipakai. Silakan masuk kembali.")
    old.revoked_at = utc_now()
    new, token = create_session(db, user, old.remember_me, old.expires_at)
    await db.commit()
    response = ok_response(data=profile(user))
    set_session_cookies(response, user, new, token)
    return response


@router.post("/logout", dependencies=[Depends(require_csrf)])
async def logout(request: Request, db: AsyncSession = Depends(get_db)):
    token_hash = digest(request.cookies.get(REFRESH_COOKIE, ""))
    user = (await db.execute(select(User).join(AuthSession, AuthSession.user_id == User.id)
                            .where(AuthSession.token_hash == token_hash).with_for_update(of=User)
                            .execution_options(populate_existing=True))).scalar_one_or_none()
    revoked = False
    if user:
        old = (await db.execute(select(AuthSession).where(AuthSession.token_hash == token_hash)
                               .with_for_update().execution_options(populate_existing=True))).scalar_one()
        # A refresh that won the account lock must not escape a pending logout.
        # Unknown/expired tokens cannot authorize revocation of a newer login.
        if old.expires_at > utc_now():
            await revoke_account_sessions(db, user)
            revoked = True
        await db.commit()
    response = ok_response(data={"scope": "account" if revoked else "browser", "revoked": revoked},
                           message="Seluruh perangkat berhasil dikeluarkan." if revoked else "Sesi pada browser ini telah dibersihkan.")
    clear_cookies(response)
    return response


@router.post("/resend-verification", dependencies=[Depends(require_csrf)])
@limiter.limit("3/minute")
async def resend(request: Request, body: EmailRequest, background: BackgroundTasks):
    queue_auth_mail(background, body.email, "verify")
    return ok_response(message="Jika akun memerlukan verifikasi, email akan dikirim.")


@router.post("/forgot-password", dependencies=[Depends(require_csrf)])
@limiter.limit("3/minute")
async def forgot(request: Request, body: EmailRequest, background: BackgroundTasks):
    queue_auth_mail(background, body.email, "reset")
    return ok_response(message="Jika akun terdaftar, instruksi reset akan dikirim.")


async def consume_action(db, raw, purpose):
    user = (await db.execute(select(User).join(AuthActionToken, AuthActionToken.user_id == User.id)
                            .where(AuthActionToken.token_hash == digest(raw), AuthActionToken.purpose == purpose)
                            .with_for_update(of=User).execution_options(populate_existing=True))).scalar_one_or_none()
    if not user:
        raise HTTPException(400, "Tautan tidak valid, kedaluwarsa, atau sudah digunakan.")
    action = (await db.execute(select(AuthActionToken).where(AuthActionToken.token_hash == digest(raw),
                              AuthActionToken.purpose == purpose).with_for_update()
                              .execution_options(populate_existing=True))).scalar_one()
    if action.used_at or action.expires_at <= utc_now():
        raise HTTPException(400, "Tautan tidak valid, kedaluwarsa, atau sudah digunakan.")
    if not user.is_active:
        raise HTTPException(403, "Akun tidak aktif.")
    action.used_at = utc_now()
    return user


@router.post("/verify-email", dependencies=[Depends(require_csrf)])
@limiter.limit("10/minute")
async def verify_email(request: Request, body: VerifyRequest, db: AsyncSession = Depends(get_db)):
    if body.password != body.confirm_password:
        raise HTTPException(422, "Konfirmasi password tidak sama.")
    user = await consume_action(db, body.token, "verify")
    user.hashed_password = await asyncio.to_thread(hash_password, body.password)
    user.email_verified = True
    await revoke_account_sessions(db, user)
    session, raw = create_session(db, user)
    await db.commit()
    response = ok_response(data=profile(user), message="Email berhasil diverifikasi.")
    set_session_cookies(response, user, session, raw)
    return response


@router.post("/reset-password", dependencies=[Depends(require_csrf)])
@limiter.limit("10/minute")
async def reset_password(request: Request, body: ResetRequest, db: AsyncSession = Depends(get_db)):
    user = await consume_action(db, body.token, "reset")
    user.hashed_password = await asyncio.to_thread(hash_password, body.password)
    user.email_verified = True  # The reset link proves ownership of the inbox.
    await revoke_account_sessions(db, user)
    await db.commit()
    account_throttle.clear(user.email)
    response = ok_response(message="Password diperbarui. Silakan masuk kembali.")
    clear_cookies(response)
    return response
