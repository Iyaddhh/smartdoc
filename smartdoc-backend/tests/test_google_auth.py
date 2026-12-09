"""Google sintetis, RSA nyata dan PostgreSQL disposable; tanpa akun Google pengguna."""
import asyncio
import base64
import hashlib
import time
from datetime import timedelta
from types import SimpleNamespace
from urllib.parse import parse_qs, urlencode, urlsplit
from uuid import UUID, uuid4

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from pydantic import ValidationError
from sqlalchemy import select, func, update

from app.api.google_auth import BINDING_COOKIE
from app.core.auth_cookies import AuthCacheMiddleware, digest
from app.core.config import Settings, settings
from app.core.datetime_utils import utc_now
from app.core.security import verify_password
from app.db.base import AsyncSessionLocal
from app.models.auth_session import AuthSession
from app.models.google_auth import GoogleOAuthAttempt
from app.models.user import User
from app.services import google_auth as provider
from test_cookie_workspace import accounts, client, login, mutate

CLIENT = "synthetic-google.apps.googleusercontent.com"
ROOT = "/api/auth/google"
exchange_code = provider.exchange_code


@pytest.fixture
def google(monkeypatch):
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", CLIENT)
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_SECRET", "synthetic-unused-client-secret")
    monkeypatch.setattr(settings, "GOOGLE_REDIRECT_URI", settings.FRONTEND_URL + ROOT + "/callback")
    data = {"sub": "synthetic-" + uuid4().hex, "email": uuid4().hex + "@example.com", "name": "Synthetic User"}
    calls = []
    async def exchange(code, state, binding):
        calls.append(code)
        return data.copy()
    monkeypatch.setattr(provider, "exchange_code", exchange)
    return data, calls


def configured(**changes):
    values = dict(_env_file=None, FRONTEND_URL="http://127.0.0.1:3001", GOOGLE_CLIENT_ID=CLIENT,
                  GOOGLE_CLIENT_SECRET="synthetic-unused-client-secret",
                  GOOGLE_REDIRECT_URI="http://127.0.0.1:3001/api/auth/google/callback")
    values.update(changes)
    return Settings(**values)


def test_config_is_local_optional_and_secret_hidden():
    value = configured()
    assert value.google_enabled
    assert value.GOOGLE_CLIENT_SECRET not in repr(value)
    assert not Settings(_env_file=None).google_enabled
    assert not configured(APP_ENV="production").google_enabled
    assert not configured(FRONTEND_URL="https://dev-smartdoc.vercel.app",
        GOOGLE_REDIRECT_URI="https://dev-smartdoc.vercel.app/api/auth/google/callback").google_enabled


@pytest.mark.asyncio
async def test_callback_query_hidden_even_when_rejected_before_handler():
    scope = {"type": "http", "method": "GET", "path": ROOT + "/callback", "headers": [],
             "query_string": b"code=synthetic-sensitive-code&state=synthetic-sensitive-state"}
    observed = []
    async def rejected(scope, receive, send):
        await send({"type": "http.response.start", "status": 429, "headers": []})
        await send({"type": "http.response.body", "body": b""})
    async def send(message):
        if message["type"] == "http.response.start": observed.append(scope["query_string"])
    await AuthCacheMiddleware(rejected)(scope, None, send)
    assert observed == [b""]


@pytest.mark.parametrize("changes", [
    {"GOOGLE_CLIENT_SECRET": ""}, {"GOOGLE_REDIRECT_URI": "https://evil.example/api/auth/google/callback"},
    {"GOOGLE_REDIRECT_URI": "http://127.0.0.1:3001/api/auth/google/callback?next=https://evil.example"},
    {"GOOGLE_REDIRECT_URI": "http://127.0.0.1:3001/api/auth/google/callback#token"},
    {"GOOGLE_REDIRECT_URI": "http://127.0.0.1:3001/wrong"},
    {"GOOGLE_REDIRECT_URI": "http://user@127.0.0.1:3001/api/auth/google/callback"},
])
def test_invalid_configuration_rejected(changes):
    with pytest.raises(ValidationError) as caught:
        configured(**changes)
    assert "synthetic-unused-client-secret" not in str(caught.value)


@pytest.fixture(scope="module")
def rsa_key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.mark.parametrize("mutation", [None, "signature", "algorithm", "issuer", "audience", "azp", "expired",
    "future_iat", "missing_nonce", "nonce", "verified", "sub", "email", "aud_list", "bool_exp"])
def test_id_token_real_signature_and_claims(google, monkeypatch, rsa_key, mutation):
    now = int(time.time())
    claims = dict(iss="https://accounts.google.com", aud=CLIENT, sub="synthetic-sub", exp=now + 300,
                  iat=now, nonce="synthetic-nonce", email="synthetic@example.com", email_verified=True)
    changes = {"issuer": ("iss", "https://evil.example"), "audience": ("aud", "another-client"),
        "azp": ("azp", "another-client"), "expired": ("exp", now - 1), "future_iat": ("iat", now + 300),
        "nonce": ("nonce", "different"), "verified": ("email_verified", "true"), "sub": ("sub", ""),
        "email": ("email", "invalid"), "aud_list": ("aud", [CLIENT]), "bool_exp": ("exp", True)}
    if mutation in changes:
        key, value = changes[mutation]; claims[key] = value
    if mutation == "missing_nonce": del claims["nonce"]
    monkeypatch.setattr(provider._keys, "get_signing_key_from_jwt", lambda token: SimpleNamespace(key=rsa_key.public_key()))
    if mutation == "algorithm":
        token = jwt.encode(claims, "synthetic-hmac-key-that-is-long-enough", algorithm="HS256", headers={"kid": "test"})
    else:
        signing = rsa.generate_private_key(public_exponent=65537, key_size=2048) if mutation == "signature" else rsa_key
        token = jwt.encode(claims, signing, algorithm="RS256", headers={"kid": "test"})
    if mutation is None:
        assert provider.validate_id_token(token, "synthetic-nonce")["sub"] == "synthetic-sub"
    else:
        with pytest.raises(provider.GoogleAuthError): provider.validate_id_token(token, "synthetic-nonce")


async def begin(browser, **changes):
    payload = dict(intent="login")
    payload.update(changes)
    response = await mutate(browser, ROOT + "/start", payload)
    assert response.status_code == 200, response.status_code
    return parse_qs(urlsplit(response.json()["data"]["authorization_url"]).query)


async def finish(browser, query, **changes):
    params = dict(state=query["state"][0], code="synthetic-code")
    params.update(changes)
    return await browser.get(ROOT + "/callback?" + urlencode(params))


@pytest.mark.asyncio
async def test_direct_start_preserves_csrf_fixed_redirect_and_pkce(accounts, google):
    async with await client() as c:
        assert (await c.get(ROOT + "/config")).json()["data"] == {"enabled": True}
        assert (await c.post(ROOT + "/start", json={})).status_code == 403
        assert (await mutate(c, ROOT + "/start", {})).status_code == 200
        assert (await mutate(c, ROOT + "/start", {"redirect_uri": "https://evil.example"})).status_code == 422
        q = await begin(c)
        assert q["scope"] == ["openid email profile"]
        assert q["redirect_uri"] == [settings.GOOGLE_REDIRECT_URI]
        assert q["code_challenge_method"] == ["S256"]
        raw = c.cookies.get(BINDING_COOKIE)
        verifier = provider.proof("pkce", q["state"][0], raw)
        assert q["code_challenge"] == [base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()]
        assert q["nonce"] == [provider.proof("nonce", q["state"][0], raw)]
        async with AsyncSessionLocal() as db:
            row = (await db.execute(select(GoogleOAuthAttempt).where(GoogleOAuthAttempt.state_hash == digest(q["state"][0])))).scalar_one()
            assert row.binding_hash == digest(raw) and row.state_hash != q["state"][0]
            assert row.accept_terms is False and row.remember_me is False
        # Response URL never exposes a client secret.
        assert settings.GOOGLE_CLIENT_SECRET not in str(q)


@pytest.mark.asyncio
@pytest.mark.parametrize("legacy_option", [False, True])
async def test_new_google_user_password_guard_onboarding_and_standard_session(accounts, google, legacy_option):
    data, calls = google
    async with await client() as c:
        q = await begin(c)
        if legacy_option:
            async with AsyncSessionLocal() as db:
                await db.execute(update(GoogleOAuthAttempt).where(GoogleOAuthAttempt.state_hash == digest(q["state"][0])).values(remember_me=True))
                await db.commit()
        r = await finish(c, q)
        assert r.status_code == 303 and r.headers["location"].endswith("/auth/onboarding")
        me = (await c.get("/api/auth/me")).json()["data"]
        assert me["role"] == "user" and me["google_linked"] and not me["onboarding_complete"]
        assert me["needs_password"] is True
        assert "google_sub" not in me and calls == ["synthetic-code"]
        assert c.cookies.get("smartdoc_access") and not c.cookies.get(BINDING_COOKIE)
        assert "httponly" in " ".join(r.headers.get_list("set-cookie")).lower()
        async with AsyncSessionLocal() as db:
            user = (await db.execute(select(User).where(User.google_sub == data["sub"]))).scalar_one()
            assert user.hashed_password is None and user.email_verified
            session = (await db.execute(select(AuthSession).where(AuthSession.user_id == user.id))).scalar_one()
            assert session.remember_me is False
            assert timedelta(days=6) < session.expires_at - utc_now() < timedelta(days=8)
        if legacy_option:
            async with AsyncSessionLocal() as db:
                user = (await db.execute(select(User).where(User.google_sub == data["sub"]))).scalar_one()
                user.onboarding_complete = True
                await db.commit()
            q = await begin(c)
            assert (await finish(c, q)).headers["location"].endswith("/auth/onboarding")
        async with await client() as password_browser:
            r = await mutate(password_browser, "/api/auth/login", {"email": data["email"], "password": "anything"})
            assert r.status_code == 401
        assert (await mutate(c, "/api/auth/refresh")).status_code == 200
        saved = await mutate(c, "/api/auth/profile", {"display_name": "Local User", "timezone": "Asia/Jakarta",
            "password": "synthetic-new-password", "confirm_password": "synthetic-new-password"}, method="PATCH")
        assert saved.status_code == 200 and saved.json()["data"]["needs_password"] is False
        async with await client() as password_browser:
            logged = await mutate(password_browser, "/api/auth/login", {"email": data["email"], "password": "synthetic-new-password"})
            assert logged.status_code == 200 and logged.json()["data"]["id"] == me["id"]
        assert (await mutate(c, "/api/auth/logout")).status_code == 200
        assert (await c.get("/api/auth/me")).status_code == 401
        q = await begin(c)
        assert (await finish(c, q)).headers["location"].endswith("/dashboard")


@pytest.mark.asyncio
@pytest.mark.parametrize("case", ["wrong_state", "other_browser", "expired", "cancelled", "provider", "duplicate"])
async def test_invalid_callback_never_creates_user(accounts, google, monkeypatch, case):
    data, calls = google
    async with await client() as c, await client() as outsider:
        q = await begin(c)
        if case == "expired":
            async with AsyncSessionLocal() as db:
                await db.execute(update(GoogleOAuthAttempt).where(GoogleOAuthAttempt.state_hash == digest(q["state"][0])).values(expires_at=utc_now()-timedelta(seconds=1)))
                await db.commit()
        if case == "provider":
            async def failed(*args): raise provider.GoogleAuthError("unavailable")
            monkeypatch.setattr(provider, "exchange_code", failed)
        if case == "wrong_state": r = await finish(c, q, state="wrong" * 10)
        elif case == "other_browser": r = await finish(outsider, q)
        elif case == "cancelled": r = await finish(c, q, error="access_denied")
        elif case == "duplicate": r = await c.get(ROOT + "/callback?state="+q["state"][0]+"&state=evil&code=synthetic-code")
        else: r = await finish(c, q)
        assert r.status_code == 303 and "google_error=" in r.headers["location"]
        assert not c.cookies.get("smartdoc_access") and not outsider.cookies.get("smartdoc_access")
        async with AsyncSessionLocal() as db:
            assert not (await db.execute(select(User).where(User.google_sub == data["sub"]))).scalar_one_or_none()


@pytest.mark.asyncio
async def test_replay_and_parallel_callback_consume_once(accounts, google):
    data, calls = google
    async with await client() as c, await client() as second:
        q = await begin(c)
        # Independent browser clients carry the same captured cookie, simulating a callback race.
        second.cookies.update(c.cookies)
        first, other = await asyncio.gather(finish(c, q), finish(second, q))
        assert sorted("google_error=" in r.headers["location"] for r in [first, other]) == [False, True]
        assert len(calls) == 1
        again = await finish(second, q)
        assert "google_error=" in again.headers["location"]
        async with AsyncSessionLocal() as db:
            user = (await db.execute(select(User).where(User.google_sub == data["sub"]))).scalar_one()
            assert (await db.scalar(select(func.count()).select_from(AuthSession).where(AuthSession.user_id == user.id))) == 1


@pytest.mark.asyncio
async def test_existing_email_requires_explicit_link_and_preserves_account(accounts, google):
    (owner, _, _), _sent = accounts
    data, _ = google; data["email"] = owner.email
    async with await client() as c:
        q = await begin(c)
        r = await finish(c, q)
        assert "account_conflict" in r.headers["location"] and not c.cookies.get("smartdoc_access")
        await login(c, owner)
        old_refresh = c.cookies.get("smartdoc_refresh")
        q = await begin(c, intent="link")
        r = await finish(c, q)
        assert r.headers["location"].endswith("/auth/onboarding?google_linked=1")
        assert c.cookies.get("smartdoc_refresh") == old_refresh
        assert (await c.get("/api/auth/me")).json()["data"]["id"] == str(owner.id)
        async with AsyncSessionLocal() as db:
            user = await db.get(User, owner.id)
            assert user.google_sub == data["sub"] and user.hashed_password == owner.hashed_password
        await mutate(c, "/api/auth/logout")
        q = await begin(c)
        assert "google_error=" not in (await finish(c, q)).headers["location"]
        assert (await c.get("/api/auth/me")).json()["data"]["id"] == str(owner.id)


@pytest.mark.asyncio
@pytest.mark.parametrize("case", ["different_email", "inactive", "unverified", "version", "revoked", "expired_session", "foreign_session", "admin"])
async def test_linking_rechecks_account_and_initiating_session(accounts, google, case):
    (owner, other, admin), _sent = accounts
    data, _ = google; data["email"] = owner.email
    async with await client() as c, await client() as other_c:
        await login(c, admin if case == "admin" else owner)
        if case == "admin":
            assert (await mutate(c, ROOT + "/start", {"intent": "link"})).status_code == 403
            return
        q = await begin(c, intent="link")
        if case == "different_email": data["email"] = other.email
        elif case == "foreign_session":
            await login(other_c, other)
            c.cookies.update({"smartdoc_refresh": other_c.cookies.get("smartdoc_refresh")})
        else:
            async with AsyncSessionLocal() as db:
                user = await db.get(User, owner.id)
                session = (await db.execute(select(AuthSession).where(AuthSession.token_hash == digest(c.cookies.get("smartdoc_refresh"))))).scalar_one()
                if case == "inactive": user.is_active = False
                elif case == "unverified": user.email_verified = False
                elif case == "version": user.token_version += 1
                elif case == "revoked": session.revoked_at = utc_now()
                elif case == "expired_session": session.expires_at = utc_now() - timedelta(seconds=1)
                await db.commit()
        r = await finish(c, q)
        assert "google_error=" in r.headers["location"]
        async with AsyncSessionLocal() as db:
            assert (await db.get(User, owner.id)).google_sub is None


@pytest.mark.asyncio
async def test_disabled_config_and_anonymous_link_fail(accounts, google, monkeypatch):
    async with await client() as c:
        assert (await mutate(c, ROOT + "/start", {"intent": "link"})).status_code == 401
        monkeypatch.setattr(settings, "GOOGLE_CLIENT_SECRET", "")
        assert (await c.get(ROOT + "/config")).json()["data"] == {"enabled": False}
        assert (await mutate(c, ROOT + "/start", {})).status_code == 503


@pytest.mark.asyncio
@pytest.mark.parametrize("payload", [{"accept_terms": True}, {"remember_me": True}])
async def test_google_start_rejects_removed_options(accounts, google, payload):
    async with await client() as c:
        assert (await mutate(c, ROOT + "/start", payload)).status_code == 422


@pytest.mark.asyncio
@pytest.mark.parametrize("case", ["valid", "bad_response", "server_error", "malformed", "timeout"])
async def test_provider_exchange_is_bounded_and_uses_pkce(google, monkeypatch, case):
    captured = []
    class Transport:
        def __init__(self, **options):
            assert options == dict(timeout=10, trust_env=False, follow_redirects=False)
        async def __aenter__(self): return self
        async def __aexit__(self, *args): pass
        async def post(self, url, data):
            captured.append((url, data))
            if case == "timeout": raise httpx.ReadTimeout("synthetic timeout")
            status = 400 if case == "bad_response" else 503 if case == "server_error" else 200
            return httpx.Response(status, json={"id_token": "synthetic-token"} if case == "valid" else {"error": "synthetic-private-error"})
    monkeypatch.setattr(provider.httpx, "AsyncClient", Transport)
    monkeypatch.setattr(provider, "validate_id_token", lambda token, nonce: {"sub": "synthetic", "nonce": nonce})
    if case == "valid":
        result = await exchange_code("synthetic-code", "state", "binding")
        assert result["nonce"] == provider.proof("nonce", "state", "binding")
    else:
        with pytest.raises(provider.GoogleAuthError) as caught:
            await exchange_code("synthetic-code", "state", "binding")
        assert "synthetic-private-error" not in str(caught.value)
    assert captured[0][0] == provider.TOKEN_URL
    assert captured[0][1]["code_verifier"] == provider.proof("pkce", "state", "binding")
    assert captured[0][1]["redirect_uri"] == settings.GOOGLE_REDIRECT_URI


@pytest.mark.asyncio
async def test_google_only_can_set_password_by_existing_reset_flow(accounts, google):
    _, sent = accounts
    data, _ = google
    async with await client() as c:
        q = await begin(c); await finish(c, q)
        assert (await mutate(c, "/api/auth/forgot-password", {"email": data["email"]})).status_code == 200
        token = parse_qs(urlsplit(sent[-1][2]).query)["token"][0]
        assert (await mutate(c, "/api/auth/reset-password", {"token": token, "password": "new-test-password"})).status_code == 200
        assert (await c.get("/api/auth/me")).status_code == 401
        assert (await mutate(c, "/api/auth/login", {"email": data["email"], "password": "new-test-password"})).status_code == 200


@pytest.mark.asyncio
@pytest.mark.parametrize("case", ["inactive", "unverified", "admin", "owned_identity"])
async def test_existing_google_identity_cannot_bypass_policy_or_be_transferred(accounts, google, case):
    (owner, other, _), _sent = accounts
    data, _ = google
    async with AsyncSessionLocal() as db:
        user = await db.get(User, owner.id); user.google_sub = data["sub"]
        if case == "inactive": user.is_active = False
        if case == "unverified": user.email_verified = False
        if case == "admin": user.role = "admin"
        await db.commit()
    async with await client() as c:
        if case == "owned_identity":
            await login(c, other); data["email"] = other.email
            q = await begin(c, intent="link")
        else:
            q = await begin(c)
        assert "google_error=" in (await finish(c, q)).headers["location"]
        async with AsyncSessionLocal() as db:
            assert (await db.get(User, owner.id)).google_sub == data["sub"]
            assert (await db.get(User, other.id)).google_sub is None


@pytest.mark.asyncio
async def test_two_new_identities_with_same_email_do_not_create_orphan_session(accounts, google, monkeypatch):
    data, _ = google
    async def exchange(code, *_):
        return {**data, "sub": code}
    monkeypatch.setattr(provider, "exchange_code", exchange)
    async with await client() as first, await client() as second:
        a, b = await begin(first), await begin(second)
        results = await asyncio.gather(finish(first, a, code="synthetic-first"), finish(second, b, code="synthetic-second"))
        assert sorted("google_error=" in r.headers["location"] for r in results) == [False, True]
        async with AsyncSessionLocal() as db:
            users = (await db.execute(select(User).where(User.email == data["email"]))).scalars().all()
            assert len(users) == 1
            assert (await db.scalar(select(func.count()).select_from(AuthSession).where(AuthSession.user_id == users[0].id))) == 1


@pytest.mark.asyncio
@pytest.mark.parametrize("fields", [{}, {"password": "synthetic-password"},
    {"password": "synthetic-password", "confirm_password": "different-password"},
    {"password": "short", "confirm_password": "short"},
    {"password": "x" * 73, "confirm_password": "x" * 73},
    {"password": "€" * 25, "confirm_password": "€" * 25}, {"confirm_password": "synthetic-password"}])
async def test_google_onboarding_requires_valid_confirmed_password_without_partial_save(accounts, google, fields):
    data, _ = google
    async with await client() as c:
        q = await begin(c); await finish(c, q)
        old_refresh = c.cookies.get("smartdoc_refresh")
        r = await mutate(c, "/api/auth/profile", {"display_name": "Changed Name", "timezone": "Asia/Jakarta", **fields}, method="PATCH")
        assert r.status_code == 422
        assert c.cookies.get("smartdoc_refresh") == old_refresh
        async with AsyncSessionLocal() as db:
            user = (await db.execute(select(User).where(User.google_sub == data["sub"]))).scalar_one()
            assert user.hashed_password is None and not user.onboarding_complete and user.display_name == data["name"]


@pytest.mark.asyncio
async def test_initial_password_rotates_session_without_extending_expiry_and_keeps_google_login(accounts, google):
    data, _ = google
    async with await client() as c, await client() as other:
        for browser in [c, other]:
            q = await begin(browser); await finish(browser, q)
        old = c.cookies.get("smartdoc_refresh")
        async with AsyncSessionLocal() as db:
            row = (await db.execute(select(AuthSession).where(AuthSession.token_hash == digest(old)))).scalar_one()
            expiry = row.expires_at
        password = "€" * 24  # Batas tepat 72 byte UTF-8.
        r = await mutate(c, "/api/auth/profile", {"display_name": "New Name", "timezone": "Asia/Jakarta", "password": password,
            "confirm_password": password}, method="PATCH")
        assert r.status_code == 200 and r.json()["data"]["needs_password"] is False
        assert c.cookies.get("smartdoc_refresh") != old
        assert (await c.get("/api/auth/me")).status_code == 200
        assert (await other.get("/api/auth/me")).status_code == 401
        async with AsyncSessionLocal() as db:
            user = (await db.execute(select(User).where(User.google_sub == data["sub"]))).scalar_one()
            assert user.onboarding_complete and verify_password(password, user.hashed_password)
            assert user.hashed_password != password and user.token_version == 1
            live = (await db.execute(select(AuthSession).where(AuthSession.user_id == user.id, AuthSession.revoked_at.is_(None)))).scalars().all()
            assert len(live) == 1 and live[0].expires_at == expiry
        async with await client() as login_browser:
            r = await mutate(login_browser, "/api/auth/login", {"email": data["email"], "password": password})
            assert r.status_code == 200 and not r.json()["data"]["needs_password"]
            await mutate(login_browser, "/api/auth/logout")
            q = await begin(login_browser)
            assert (await finish(login_browser, q)).headers["location"].endswith("/dashboard")


@pytest.mark.asyncio
@pytest.mark.parametrize("linked", [False, True])
async def test_profile_cannot_overwrite_existing_password_and_normal_edit_keeps_session(accounts, linked):
    (owner, _, _), _sent = accounts
    if linked:
        async with AsyncSessionLocal() as db:
            user = await db.get(User, owner.id); user.google_sub = "synthetic-linked-" + uuid4().hex
            await db.commit()
    async with await client() as c:
        await login(c, owner)
        old = c.cookies.get("smartdoc_refresh")
        r = await mutate(c, "/api/auth/profile", {"display_name": "Do not save", "timezone": "Asia/Jakarta",
            "password": "different-password", "confirm_password": "different-password"}, method="PATCH")
        assert r.status_code == 422
        async with AsyncSessionLocal() as db:
            user = await db.get(User, owner.id)
            assert user.hashed_password == owner.hashed_password and not user.onboarding_complete
        r = await mutate(c, "/api/auth/profile", {"display_name": "Normal Edit", "timezone": "Asia/Jakarta"}, method="PATCH")
        assert r.status_code == 200 and not r.json()["data"]["needs_password"]
        assert c.cookies.get("smartdoc_refresh") == old


@pytest.mark.asyncio
@pytest.mark.parametrize("first", [0, 1])
async def test_concurrent_initial_password_only_one_can_succeed(accounts, google, first):
    from test_auth_lifecycle import wait_for_lock_waiters
    data, _ = google
    async with await client() as a, await client() as b:
        browsers = [a, b]
        for browser in browsers:
            q = await begin(browser); await finish(browser, q)
        user_id = UUID((await a.get("/api/auth/me")).json()["data"]["id"])
        passwords = ["first-synthetic-password", "second-synthetic-password"]
        async def save(index):
            return await mutate(browsers[index], "/api/auth/profile", {"display_name": "Synthetic User", "timezone": "Asia/Jakarta",
                "password": passwords[index], "confirm_password": passwords[index]}, method="PATCH")
        async with AsyncSessionLocal() as guard:
            await guard.execute(select(User).where(User.id == user_id).with_for_update())
            tasks = {first: asyncio.create_task(save(first))}
            try:
                await wait_for_lock_waiters(guard, 1)
                tasks[1-first] = asyncio.create_task(save(1-first))
                await wait_for_lock_waiters(guard, 2)
            finally:
                await guard.rollback()
        results = await asyncio.wait_for(asyncio.gather(tasks[first], tasks[1-first]), timeout=15)
        assert [r.status_code for r in results] == [200, 401]
        async with AsyncSessionLocal() as db:
            user = await db.get(User, user_id)
            assert verify_password(passwords[first], user.hashed_password)
            assert not verify_password(passwords[1-first], user.hashed_password)
