"""Zona akun tetap pada API dan database disposable."""
import importlib.util
import uuid
from pathlib import Path

import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from alembic.migration import MigrationContext
from alembic.operations import Operations

from app.db.base import engine
from test_cookie_workspace import accounts, client, login, mutate


@pytest.mark.asyncio
@pytest.mark.parametrize("account_index", [0, 2])
async def test_profile_timezone_fixed_without_partial_save(accounts, account_index):
    rows, _ = accounts
    async with await client() as c:
        await login(c, rows[account_index])
        before = (await c.get("/api/auth/me")).json()["data"]
        for zone in ["UTC", "Asia/Makassar", "Asia/Jayapura", "Europe/London", None, ""]:
            r = await mutate(c, "/api/auth/profile", {"display_name": "Must not save", "timezone": zone}, method="PATCH")
            assert r.status_code == 422
            after = (await c.get("/api/auth/me")).json()["data"]
            assert after["display_name"] == before["display_name"]
            assert after["timezone"] == "Asia/Jakarta"
            assert after["onboarding_complete"] == before["onboarding_complete"]
        for fields in [{}, {"timezone": "Asia/Jakarta"}]:
            r = await mutate(c, "/api/auth/profile", {"display_name": "Nama baru", **fields}, method="PATCH")
            assert r.status_code == 200 and r.json()["data"]["timezone"] == "Asia/Jakarta"


@pytest.mark.asyncio
async def test_fixed_timezone_migration_preserves_instants(accounts):
    spec = importlib.util.spec_from_file_location("fixed_timezone_migration", Path(__file__).resolve().parents[1] / "alembic/versions/019_fixed_timezone.py")
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    schema = "timezone_test_" + uuid.uuid4().hex
    async with engine.begin() as db:
        await db.execute(text(f'CREATE SCHEMA "{schema}"'))
        await db.execute(text(f'SET LOCAL search_path TO "{schema}"'))
        await db.execute(text("CREATE TABLE users (id int, timezone text NOT NULL DEFAULT 'Asia/Jakarta')"))
        await db.execute(text("CREATE TABLE workspace_items (id int, starts_at timestamptz, ends_at timestamptz)"))
        await db.execute(text("INSERT INTO users VALUES (1,'UTC'),(2,'Asia/Makassar'),(3,'Asia/Jayapura'),(4,'Asia/Jakarta')"))
        await db.execute(text("INSERT INTO workspace_items VALUES (1,'2026-11-11T09:00+09:00','2026-11-11T10:00+09:00')"))
        before = (await db.execute(text("SELECT * FROM workspace_items"))).all()
        async def run(function):
            def apply(sync):
                with Operations.context(MigrationContext.configure(sync)):
                    function()
            await db.run_sync(apply)
        await run(migration.upgrade)
        assert (await db.execute(text("SELECT timezone FROM users ORDER BY id"))).scalars().all() == ["Asia/Jakarta"] * 4
        assert (await db.execute(text("SELECT * FROM workspace_items"))).all() == before
        with pytest.raises(IntegrityError):
            async with db.begin_nested():
                await db.execute(text("UPDATE users SET timezone='UTC' WHERE id=1"))
        await run(migration.downgrade)
        await db.execute(text("UPDATE users SET timezone='UTC' WHERE id=1"))
        await run(migration.upgrade)
        assert (await db.execute(text("SELECT * FROM workspace_items"))).all() == before
        await db.execute(text("SET LOCAL search_path TO public"))
        await db.execute(text(f'DROP SCHEMA "{schema}" CASCADE'))
