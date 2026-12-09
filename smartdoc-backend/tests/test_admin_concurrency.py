"""Account preconditions must preserve suspension and reject stale administrative writes."""
import asyncio

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import func, select

from app.db.base import AsyncSessionLocal
from app.main import app
from app.models.admin_audit import AdminAudit
from app.models.user import User
from test_cookie_workspace import accounts, client, login, mutate


def change(snapshot, *, active=None):
    return {"is_active": snapshot["is_active"] if active is None else active,
            "expected": {"is_active": snapshot["is_active"]}}


async def state(user_id):
    async with AsyncSessionLocal() as db:
        user = await db.get(User, user_id)
        audits = (await db.execute(select(func.count()).select_from(AdminAudit).where(
            AdminAudit.target_id == user_id, AdminAudit.outcome == "success",
            AdminAudit.action.in_(["account.updated", "sessions.revoked"])))).scalar_one()
        return user.is_active, user.token_version, audits


@pytest.mark.asyncio
async def test_stale_snapshot_cannot_reactivate_suspended_account(accounts):
    (owner, _, admin), _ = accounts
    path = f"/api/admin/users/{owner.id}"
    async with await client() as first, await client() as stale, await client() as customer:
        await login(first, admin)
        await login(stale, admin)
        await login(customer, owner)
        original = (await stale.get(path)).json()["data"]
        assert (await mutate(first, path, change(original, active=False), method="PATCH")).status_code == 200
        suspended = await state(owner.id)
        assert suspended[0] is False
        response = await mutate(stale, path, change(original, active=True), method="PATCH")
        assert response.status_code == 409
        assert await state(owner.id) == suspended  # No account/session write or successful administrative event.
        assert (await customer.get("/api/auth/me")).status_code in {401, 403}
        assert (await mutate(customer, "/api/auth/login", {"email": owner.email, "password": "test-password"})).status_code == 403
        latest = (await stale.get(path)).json()["data"]
        assert (await mutate(stale, path, change(latest), method="PATCH")).status_code == 200
        current = (await stale.get(path)).json()["data"]
        assert current["is_active"] is False and "storage_quota_mb" not in current


@pytest.mark.asyncio
async def test_two_writers_using_same_snapshot_have_one_winner(accounts):
    (owner, _, admin), _ = accounts
    path = f"/api/admin/users/{owner.id}"
    async with await client() as first, await client() as second:
        await login(first, admin)
        await login(second, admin)
        original = (await first.get(path)).json()["data"]
        before = await state(owner.id)
        replies = await asyncio.gather(
            mutate(first, path, change(original, active=False), method="PATCH"),
            mutate(second, path, change(original, active=False), method="PATCH"),
        )
        assert sorted(response.status_code for response in replies) == [200, 409]
        current = await state(owner.id)
        assert current[0] is False and current[2] == before[2] + 1


@pytest.mark.asyncio
@pytest.mark.parametrize("expected", [None, {}, {"is_active": True, "role": "admin"}, {"is_active": True, "storage_quota_mb": 500}])
async def test_missing_or_extra_snapshot_fields_fail_closed(accounts, expected):
    (owner, _, admin), _ = accounts
    async with await client() as operator:
        await login(operator, admin)
        body = {"is_active": False}
        if expected is not None:
            body["expected"] = expected
        before = await state(owner.id)
        assert (await mutate(operator, f"/api/admin/users/{owner.id}", body, method="PATCH")).status_code == 422
        assert await state(owner.id) == before


@pytest.mark.asyncio
async def test_failed_audit_rolls_back_accepted_snapshot_change(accounts, monkeypatch):
    (owner, _, admin), _ = accounts
    path = f"/api/admin/users/{owner.id}"

    def unavailable_audit(*_args):
        raise RuntimeError("synthetic-audit-write-failure")

    async with await client() as operator, await client() as customer:
        await login(operator, admin)
        await login(customer, owner)
        original = (await operator.get(path)).json()["data"]
        before = await state(owner.id)
        monkeypatch.setattr("app.api.admin.audit", unavailable_audit)
        async with AsyncClient(transport=ASGITransport(app, raise_app_exceptions=False), base_url="http://test") as failed:
            failed.cookies.update(operator.cookies)
            response = await mutate(failed, path, change(original, active=False), method="PATCH")
            assert response.status_code == 500
            assert "synthetic-audit-write-failure" not in response.text
        assert await state(owner.id) == before
        assert (await customer.get("/api/auth/me")).status_code == 200
