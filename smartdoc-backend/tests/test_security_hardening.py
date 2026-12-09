"""Security checks use disposable PostgreSQL and synthetic identities only."""
import asyncio
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import pytest
from httpx import AsyncClient, ASGITransport
from fastapi import HTTPException
from sqlalchemy import select, func
from app.core.datetime_utils import utc_now
from app.core.login_throttle import LoginThrottle
from app.db.base import AsyncSessionLocal
from app.models.admin_audit import AdminAudit
from app.models.auth_session import AuthSession
from app.main import app
from app.services.security_audit import cleanup_security_audit
from test_cookie_workspace import accounts, client, login, mutate, account_update_body


def test_pair_throttle_normalization_expiry_capacity_and_independent_ips():
    clock = [100.0]
    throttle = LoginThrottle(limit=2, capacity=2, clock=lambda: clock[0])
    throttle.reserve(" Person@Example.com ", "one")
    throttle.reserve("person@example.com", "one")
    with pytest.raises(HTTPException) as blocked:
        throttle.reserve("person@example.com", "one")
    assert blocked.value.status_code == 429 and blocked.value.headers["Retry-After"] == "60"
    throttle.reserve("person@example.com", "two")  # Victim on another IP remains able to log in.
    with pytest.raises(HTTPException):
        throttle.reserve("new@example.com", "three")  # Capacity cannot evict live entries.
    assert len(throttle.entries) == 2
    assert all(isinstance(key, bytes) and len(key) == 32 for key in throttle.entries)
    clock[0] += 60
    throttle.reserve("new@example.com", "three")
    assert len(throttle.entries) == 1


def test_pair_throttle_reserves_concurrent_attempts():
    throttle = LoginThrottle()
    def attempt(_):
        try:
            throttle.reserve("synthetic@example.com", "127.0.0.1")
            return 200
        except HTTPException as error:
            return error.status_code
    with ThreadPoolExecutor(max_workers=10) as pool:
        results = list(pool.map(attempt, range(20)))
    assert results.count(200) == 5 and results.count(429) == 15


async def event(request_id):
    async with AsyncSessionLocal() as db:
        return (await db.execute(select(AdminAudit).where(AdminAudit.request_id == uuid.UUID(request_id)))).scalar_one()


@pytest.mark.asyncio
@pytest.mark.parametrize("kind", ["known", "unknown", "passwordless", "overlong"])
async def test_invalid_login_always_checks_one_cost_12_hash(accounts, monkeypatch, kind):
    from app.api import auth
    (owner, _, _), _sent = accounts
    if kind == "passwordless":
        async with AsyncSessionLocal() as db:
            user = await db.get(type(owner), owner.id)
            user.hashed_password = None
            await db.commit()
    calls = []
    original = auth.verify_password
    def verify(password, hashed):
        calls.append((len(password.encode()), int(hashed.split("$")[2])))
        return original(password, hashed)
    monkeypatch.setattr(auth, "verify_password", verify)
    email = "missing-" + uuid.uuid4().hex + "@example.com" if kind == "unknown" else owner.email
    async with await client() as browser:
        response = await mutate(browser, "/api/auth/login", {"email": email, "password": "x" * (73 if kind == "overlong" else 10)})
    assert response.status_code == 401 and response.json()["message"] == "Email atau password salah."
    assert len(calls) == 1 and calls[0][0] <= 72 and calls[0][1] == 12
    saved = await event(response.headers["x-request-id"])
    assert saved.outcome == "failure" and saved.code == "INVALID_CREDENTIALS"
    assert saved.actor_id is None and saved.target_id is None
    assert email not in str(saved.__dict__) and "xxxxxxxxxx" not in str(saved.__dict__)


@pytest.mark.asyncio
async def test_pair_limit_shared_across_portals_and_never_trusts_forwarded_ip(accounts):
    (owner, _, _), _ = accounts
    async with await client() as browser:
        for i in range(5):
            browser.headers["X-Forwarded-For"] = f"192.0.2.{i + 1}"
            path = "/api/auth/admin/login" if i % 2 else "/api/auth/login"
            assert (await mutate(browser, path, {"email": owner.email.upper(), "password": "wrong"})).status_code == 401
        response = await mutate(browser, "/api/auth/login", {"email": owner.email, "password": "test-password"})
        assert response.status_code == 429 and int(response.headers["Retry-After"]) > 0
        assert (await event(response.headers["x-request-id"])).code == "RATE_LIMITED"
    async with AsyncClient(transport=ASGITransport(app=app, client=("192.0.2.200", 1234)), base_url="http://test") as victim:
        assert (await login(victim, owner)).status_code == 200


@pytest.mark.asyncio
async def test_shared_ip_limit_applies_across_portals_and_different_targets(accounts):
    async with await client() as browser:
        for index in range(15):
            path = "/api/auth/admin/login" if index % 2 else "/api/auth/login"
            response = await mutate(browser, path, {"email": f"unknown-{index}@example.invalid", "password": "invalid"})
            assert response.status_code == 401
        response = await mutate(browser, "/api/auth/login", {"email": "last@example.invalid", "password": "invalid"})
        assert response.status_code == 429 and response.headers["Retry-After"] == "60"


@pytest.mark.asyncio
async def test_security_audit_success_conflict_denied_and_correlation(accounts):
    (owner, _, admin), _ = accounts
    path = f"/api/admin/users/{owner.id}"
    async with await client() as operator, await client() as customer, await client() as guest:
        success = await login(operator, admin)
        saved = await event(success.headers["x-request-id"])
        assert saved.action == "auth.admin.login" and saved.actor_id == admin.id and saved.outcome == "success"
        await login(customer, owner)
        denied = await customer.get("/api/admin/overview", headers={"X-Request-ID": "untrusted-client-id"})
        saved = await event(denied.headers["x-request-id"])
        assert denied.status_code == 403 and saved.actor_id == owner.id and saved.code == "FORBIDDEN"
        assert saved.request_id != "untrusted-client-id"
        anonymous = await guest.get("/api/admin/overview")
        assert anonymous.status_code == 401 and (await event(anonymous.headers["x-request-id"])).actor_id is None
        body = account_update_body(owner, False)
        changed = await mutate(operator, path, body, method="PATCH")
        saved = await event(changed.headers["x-request-id"])
        assert saved.before_state == {"is_active": True}
        assert saved.after_state == {"is_active": False}
        stale = await mutate(operator, path, body, method="PATCH")
        assert stale.status_code == 409
        saved = await event(stale.headers["x-request-id"])
        assert saved.outcome == "failure" and saved.code == "STALE_ACCOUNT" and saved.target_id == owner.id
        assert (await operator.get(path)).json()["data"]["is_active"] is False
        reactivated = await mutate(operator, path, {"is_active": True, "expected": {"is_active": False}}, method="PATCH")
        assert reactivated.status_code == 200, reactivated.text
        await login(customer, owner)
        revoked = await mutate(operator, path + "/revoke-sessions")
        saved = await event(revoked.headers["x-request-id"])
        assert saved.before_state["active_sessions"] == 1 and saved.after_state == {"active_sessions": 0}
        bad = await operator.patch(path, json=body)  # Missing CSRF.
        assert bad.status_code == 403 and (await event(bad.headers["x-request-id"])).outcome == "failure"


@pytest.mark.asyncio
async def test_security_audit_filters_legacy_redaction_and_retention(accounts):
    from app.services.admin_reporting import audit_metadata
    (owner, _, admin), _ = accounts
    legacy_id, expired_id = uuid.uuid4(), uuid.uuid4()
    now = utc_now()
    async with AsyncSessionLocal() as db:
        db.add_all([AdminAudit(id=legacy_id, actor_id=admin.id, target_id=owner.id,
            action="account.active=True;quota_mb=444", created_at=now),
            AdminAudit(id=expired_id, actor_id=admin.id, target_id=owner.id,
            action="sessions.revoked", created_at=now - timedelta(days=91))])
        await db.commit()
    async with await client() as operator:
        await login(operator, admin)
        query = {"actor_id": str(admin.id), "target_id": str(owner.id), "action": "account.updated",
                 "outcome": "success", "since": (now - timedelta(seconds=1)).isoformat() + "Z", "until": (now + timedelta(seconds=1)).isoformat() + "Z"}
        data = (await operator.get("/api/admin/audit", params=query)).json()["data"]
        assert data["total"] == 1 and data["items"][0]["id"] == str(legacy_id)
        assert data["items"][0]["before"] is None and data["items"][0]["after"]["storage_quota_mb"] == 444
        for invalid in ({"actor_id": "invalid"}, {"action": "arbitrary"}, {"since": "2026-01-01T00:00"},
                        {"since": "2026-02-01T00:00Z", "until": "2026-01-01T00:00Z"}):
            assert (await operator.get("/api/admin/audit", params=invalid)).status_code == 422
    async with AsyncSessionLocal() as db:
        await cleanup_security_audit(db)
        assert await db.get(AdminAudit, expired_id) is None
        row = await db.get(AdminAudit, legacy_id)
        assert row is not None
        row.after_state = {"password": "synthetic-secret", "document": "private", "storage_quota_mb": 555}
        serialized = str(audit_metadata(row))
        assert "synthetic-secret" not in serialized and "private" not in serialized


@pytest.mark.asyncio
async def test_login_audit_failure_never_commits_session(accounts, monkeypatch):
    (owner, _, _), _ = accounts
    def unavailable(*_args, **_kwargs):
        raise RuntimeError("synthetic-secret-error")
    monkeypatch.setattr("app.api.auth.record", unavailable)
    async with await client() as browser:
        response = await mutate(browser, "/api/auth/login", {"email": owner.email, "password": "test-password"})
        assert response.status_code == 500 and "synthetic-secret-error" not in response.text
        assert not browser.cookies.get("smartdoc_access")
    async with AsyncSessionLocal() as db:
        count = (await db.execute(select(func.count()).select_from(AuthSession).where(AuthSession.user_id == owner.id))).scalar_one()
        assert count == 0


@pytest.mark.asyncio
async def test_failed_event_storage_still_denies_access(accounts, monkeypatch):
    def unavailable(*_args, **_kwargs):
        raise RuntimeError("synthetic-secret-error")
    monkeypatch.setattr("app.core.security_events.record", unavailable)
    async with await client() as browser:
        response = await browser.get("/api/admin/overview")
        assert response.status_code == 503 and "synthetic-secret-error" not in response.text
        assert response.headers["Cache-Control"] == "no-store"
        assert response.headers["X-Content-Type-Options"] == "nosniff"


@pytest.mark.asyncio
async def test_admin_invalid_input_and_missing_target_are_audited(accounts):
    (_, _, admin), _ = accounts
    async with await client() as operator:
        await login(operator, admin)
        invalid = await mutate(operator, f"/api/admin/users/{admin.id}", {"role": "admin"}, method="PATCH")
        saved = await event(invalid.headers["x-request-id"])
        assert invalid.status_code == 422 and saved.code == "INVALID_INPUT" and saved.action == "account.updated"
        missing = await mutate(operator, f"/api/admin/users/{uuid.uuid4()}/revoke-sessions")
        saved = await event(missing.headers["x-request-id"])
        assert missing.status_code == 404 and saved.code == "NOT_FOUND" and saved.target_id is None


@pytest.mark.asyncio
async def test_migration_preserves_legacy_rows_and_supports_anonymous_events(accounts):
    import importlib.util
    from pathlib import Path
    from alembic.migration import MigrationContext
    from alembic.operations import Operations
    from sqlalchemy import text
    from app.db.base import engine
    migration_path = Path(__file__).resolve().parents[1] / "alembic/versions/013_security_audit.py"
    module = importlib.util.module_from_spec(spec := importlib.util.spec_from_file_location("audit_migration", migration_path))
    spec.loader.exec_module(module)
    legacy = uuid.uuid4()
    (owner, _, admin), _ = accounts
    # A connection-local table shadows admin_audit; no downgrade or historical migration rewrite.
    async with engine.begin() as connection:
        await connection.execute(text("CREATE TEMP TABLE admin_audit (id uuid PRIMARY KEY, actor_id uuid NOT NULL, "
                                      "target_id uuid NOT NULL, action varchar(200) NOT NULL, created_at timestamp NOT NULL) ON COMMIT DROP"))
        await connection.execute(text("INSERT INTO admin_audit VALUES (:id,:actor,:target,'sessions.revoked',now())"),
                                 {"id": legacy, "actor": admin.id, "target": owner.id})
        def upgrade(sync_connection):
            with Operations.context(MigrationContext.configure(sync_connection)):
                module.upgrade()
        await connection.run_sync(upgrade)
        row = (await connection.execute(text("SELECT * FROM admin_audit WHERE id=:id"), {"id": legacy})).mappings().one()
        assert row["action"] == "sessions.revoked" and row["actor_id"] == admin.id and row["target_id"] == owner.id
        assert row["outcome"] == "success" and row["before_state"] is None and row["after_state"] is None
        await connection.execute(text("INSERT INTO admin_audit (id,action,outcome,created_at) VALUES (:id,'auth.admin.login','failure',now())"), {"id": uuid.uuid4()})
        assert (await connection.execute(text("SELECT count(*) FROM admin_audit"))).scalar_one() == 2
