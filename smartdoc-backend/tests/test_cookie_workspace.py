"""Integration checks use the disposable database created by run_tests.py."""
import io
import uuid
from urllib.parse import urlparse, parse_qs
import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from pypdf import PdfWriter
from sqlalchemy import select, update
from app.main import app
from app.db.base import AsyncSessionLocal
from app.core.config import settings
from app.core.security import hash_password
from app.models.user import User
from app.models.auth_session import AuthActionToken, AuthSession


@pytest_asyncio.fixture
async def accounts(monkeypatch):
    assert "/smartdoc_test_" in settings.DATABASE_URL, "Run via python run_tests.py to protect local data"
    sent = []
    monkeypatch.setattr("app.api.auth.send_auth_mail", lambda email, subject, url: sent.append((email,subject,url)))
    rows = []
    async with AsyncSessionLocal() as db:
        for role in ("user", "user", "admin"):
            user = User(id=uuid.uuid4(), username="test_"+uuid.uuid4().hex[:20], email=uuid.uuid4().hex+"@example.com",
                        hashed_password=hash_password("test-password"), role=role, email_verified=True, is_active=True)
            db.add(user); rows.append(user)
        await db.commit()
    yield rows, sent


async def client():
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://test")


async def mutate(c, path, data=None, method="POST", **kwargs):
    if not c.cookies.get("smartdoc_csrf"):
        await c.get("/api/auth/csrf")
    return await c.request(method, path, json=data, headers={"x-csrf-token": c.cookies.get("smartdoc_csrf")}, **kwargs)


async def login(c, account, remember=False):
    path = "/api/auth/admin/login" if account.role == "admin" else "/api/auth/login"
    response = await mutate(c,path,{"email":account.email,"password":"test-password","remember_me":remember})
    assert response.status_code == 200, response.text
    return response


def account_update_body(account, active):
    return {"is_active": active, "expected": {"is_active": account.is_active}}


@pytest.mark.asyncio
@pytest.mark.asyncio
async def test_admin_pages_require_admin_and_do_not_expose_secrets(accounts):
    (owner, _, admin), _sent = accounts
    endpoints = ["/api/admin/overview", "/api/admin/users", "/api/admin/jobs", "/api/admin/health", "/api/admin/audit", "/api/admin/settings"]
    async with await client() as guest, await client() as user_client, await client() as admin_client:
        await login(user_client, owner)
        await login(admin_client, admin)
        for endpoint in endpoints:
            assert (await guest.get(endpoint)).status_code == 401
            assert (await user_client.get(endpoint)).status_code == 403
            response = await admin_client.get(endpoint)
            assert response.status_code == 200, response.text
            assert "JWT_ACCESS_SECRET" not in response.text and "DATABASE_URL" not in response.text
            assert settings.JWT_ACCESS_SECRET not in response.text
        service = (await admin_client.get("/api/admin/settings")).json()["data"]
        assert service["editable"] is False
        assert service["privacy"]["admin_document_access"] is False
        assert service["limits"]["max_pages"] == settings.MAX_PDF_PAGES
        assert service["limits"]["pptx_mb"] == 100
        assert service["limits"]["office_mb"] == 35


@pytest.mark.asyncio
async def test_admin_operational_metadata_never_contains_document_or_error_content(accounts):
    from app.core.datetime_utils import utc_now
    from app.models.document import Document
    from app.models.job import Job
    from app.models.admin_audit import AdminAudit
    from datetime import timedelta

    (owner, _, admin), _sent = accounts
    private = "PRIVATE-document-password-" + uuid.uuid4().hex
    doc_id, job_id = uuid.uuid4(), uuid.uuid4()
    now = utc_now()
    async with AsyncSessionLocal() as db:
        db.add(Document(id=doc_id, user_id=owner.id, feature="watermark", custom_name=private + ".pdf",
                        original_file="/private/" + private, original_size=10, status="failed"))
        await db.flush()
        db.add(Job(id=job_id, document_id=doc_id, feature="watermark", status="failed", progress=40,
                   error=private, created_at=now, started_at=now - timedelta(seconds=7), finished_at=now))
        db.add(AdminAudit(id=uuid.uuid4(), actor_id=admin.id, target_id=owner.id, action=private, created_at=now))
        await db.commit()
    async with await client() as c:
        await login(c, admin)
        for endpoint in ["overview", "jobs", "users", "health", "audit", "settings"]:
            response = await c.get("/api/admin/" + endpoint)
            assert response.status_code == 200, response.text
            assert private not in response.text and str(doc_id) not in response.text
        processes = (await c.get("/api/admin/jobs?feature=watermark&status=failed")).json()["data"]
        job = next(row for row in processes["items"] if row["id"] == str(job_id))
        assert set(job) == {"id", "feature", "status", "progress", "created_at", "duration_seconds", "error_code"}
        assert job["error_code"] == "PROCESS_FAILED" and job["duration_seconds"] == 7
        assert processes["total"] >= 1
        overview = (await c.get("/api/admin/overview")).json()["data"]
        assert overview["failed_24h"] >= 1 and overview["scope"] == "workspace"
        assert (await c.get(f"/api/documents/{doc_id}/download")).status_code == 404
        assert (await c.get(f"/api/jobs/{job_id}")).status_code == 404
        assert (await c.get(f"/api/admin/documents/{doc_id}/download")).status_code == 404
        assert (await c.get("/api/admin/jobs?status=invalid")).status_code == 422
        assert (await c.get("/api/admin/jobs?page=0")).status_code == 422


@pytest.mark.asyncio
async def test_admin_account_groups_and_name_search(accounts):
    (owner, _, admin), _sent = accounts
    name = f"Nama_{uuid.uuid4().hex[:8]}%"
    async with AsyncSessionLocal() as db:
        await db.execute(update(User).where(User.id == owner.id).values(display_name=name, is_active=False, email_verified=False))
        await db.commit()
    async with await client() as c:
        await login(c, admin)
        found = (await c.get("/api/admin/users", params={"search": name.lower()})).json()["data"]
        assert [row["id"] for row in found["items"]] == [str(owner.id)] and found["items"][0]["display_name"] == name
        assert found["counts"] == {"all": 1, "inactive": 1, "unverified": 1}
        # Wildcards in the search are literal characters.
        assert (await c.get("/api/admin/users", params={"search": name.replace("_", "%")})).json()["data"]["total"] == 0
        for group in ("inactive", "unverified"):
            data = (await c.get("/api/admin/users", params={"search": name, "group": group})).json()["data"]
            assert data["total"] == 1 and data["items"][0]["id"] == str(owner.id)
        empty = (await c.get("/api/admin/users", params={"search": admin.email, "group": "inactive"})).json()["data"]
        assert empty["total"] == 0 and empty["items"] == [] and empty["counts"]["all"] == 1
        assert (await c.get("/api/admin/users?group=other")).status_code == 422


@pytest.mark.asyncio
async def test_admin_account_pagination_and_mutation_audit(accounts):
    (owner, _, admin), _sent = accounts
    async with await client() as c:
        await login(c, admin)
        response = await c.get("/api/admin/users", params={"search": owner.email})
        data = response.json()["data"]
        assert data["total"] == 1 and len(data["items"]) == 1
        assert set(data["items"][0]) == {"id", "email", "display_name", "role", "is_active", "email_verified", "created_at"}
        assert data["counts"] == {"all": 1, "inactive": 0, "unverified": 0}
        response = await mutate(c, f"/api/admin/users/{owner.id}", account_update_body(owner, True), method="PATCH")
        assert response.status_code == 200
        assert (await mutate(c, f"/api/admin/users/{admin.id}", account_update_body(admin, False), method="PATCH")).status_code == 409
        assert (await mutate(c, f"/api/admin/users/{owner.id}", {**account_update_body(owner, True), "storage_quota_mb": 100}, method="PATCH")).status_code == 422
        assert (await mutate(c, f"/api/admin/users/{owner.id}/revoke-sessions")).status_code == 200
        entries = (await c.get("/api/admin/audit")).json()["data"]["items"]
        changed = next(row for row in entries if row["target_id"] == str(owner.id) and row["action"] == "account.updated" and row["outcome"] == "success")
        assert changed["is_active"] is True and changed.get("storage_quota_mb") is None
        assert any(row["target_id"] == str(owner.id) and row["action"] == "sessions.revoked" for row in entries)


@pytest.mark.asyncio
async def test_admin_users_are_paginated_in_groups_of_ten(accounts):
    (owner, _, admin), _sent = accounts
    prefix = "pagination_" + uuid.uuid4().hex
    async with AsyncSessionLocal() as db:
        for index in range(11):
            db.add(User(id=uuid.uuid4(), username=f"{prefix}_{index}", email=f"{prefix}_{index}@example.com",
                        hashed_password=owner.hashed_password, role="user", email_verified=True, is_active=True))
        await db.commit()
    async with await client() as c:
        await login(c, admin)
        pages = []
        for page in (1, 2, 3):
            response = await c.get("/api/admin/users", params={"search": prefix, "page": page})
            assert response.status_code == 200
            data = response.json()["data"]
            assert data["total"] == 11 and data["page_size"] == 10 and data["page"] == page
            pages.append({row["id"] for row in data["items"]})
        assert len(pages[0]) == 10 and len(pages[1]) == 1 and not pages[2]
        assert not pages[0].intersection(pages[1]) and len(pages[0] | pages[1]) == 11


@pytest.mark.asyncio
async def test_admin_user_detail_is_private_metadata_with_working_account_actions(accounts):
    from app.models.document import Document
    (owner, _, admin), _sent = accounts
    secret = "PRIVATE-file-" + uuid.uuid4().hex
    async with AsyncSessionLocal() as db:
        db.add(Document(id=uuid.uuid4(), user_id=owner.id, feature="upload", original_file=secret + ".pdf", custom_name=secret, original_size=1, status="done"))
        await db.commit()
    path = f"/api/admin/users/{owner.id}"
    async with await client() as guest, await client() as customer, await client() as administrator:
        assert (await guest.get(path)).status_code == 401
        await login(customer, owner)
        assert (await customer.get(path)).status_code == 403
        await login(administrator, admin)
        response = await administrator.get(path)
        assert response.status_code == 200
        data = response.json()["data"]
        assert set(data) == {"id", "email", "display_name", "role", "is_active", "email_verified", "created_at", "onboarding_complete"}
        assert data["email"] == owner.email and data["id"] == str(owner.id)
        assert data["created_at"].endswith("Z")
        assert secret not in response.text and owner.hashed_password not in response.text
        assert (await administrator.get(f"/api/admin/users/{uuid.uuid4()}")).status_code == 404
        assert (await administrator.get("/api/admin/users/invalid-id")).status_code == 422
        update = account_update_body(owner, True)
        assert (await mutate(administrator, path, update, method="PATCH")).status_code == 200
        assert (await mutate(administrator, path, {**update, "role": "admin"}, method="PATCH")).status_code == 422
        assert (await mutate(administrator, path + "/revoke-sessions")).status_code == 200
        assert (await customer.get("/api/auth/me")).status_code == 401
        assert (await administrator.get(path)).json()["data"]["is_active"] is True


@pytest.mark.asyncio
async def test_admin_monitor_defaults_to_active_and_limits_history_period(accounts):
    from datetime import timedelta
    from app.core.datetime_utils import utc_now
    from app.models.document import Document
    from app.models.job import Job
    (owner, _, admin), _sent = accounts
    now = utc_now()
    records = [("pending", 15), ("processing", 15), ("done", 0), ("failed", 3), ("done", 30)]
    ids = []
    async with AsyncSessionLocal() as db:
        for status, days in records:
            document_id, job_id = uuid.uuid4(), uuid.uuid4()
            db.add(Document(id=document_id, user_id=owner.id, feature="converter", original_file="owned.pdf", original_size=1, status=status))
            await db.flush()
            db.add(Job(id=job_id, document_id=document_id, feature="converter", status=status, created_at=now - timedelta(days=days)))
            ids.append(str(job_id))
        await db.commit()
    async with await client() as c:
        await login(c, admin)
        async def listed(params):
            response = await c.get("/api/admin/jobs", params={"feature": "converter", **params})
            assert response.status_code == 200
            return {item["id"] for item in response.json()["data"]["items"]}
        assert set(ids[:2]).issubset(await listed({}))
        assert not set(ids[2:]).intersection(await listed({}))
        recent = await listed({"status": "", "period": "24h"})
        assert ids[2] in recent and not {ids[0], ids[1], ids[3], ids[4]}.intersection(recent)
        week = await listed({"status": "", "period": "7d"})
        assert {ids[2], ids[3]}.issubset(week) and ids[4] not in week
        assert set(ids).issubset(await listed({"status": "", "period": "all"}))
        assert (await c.get("/api/admin/jobs?period=invalid")).status_code == 422


@pytest.mark.asyncio
async def test_history_excludes_legacy_upload_and_ocr_records(accounts):
    from app.models.document import Document
    from app.services.documents import list_owned_documents

    (owner, other, _), _sent = accounts
    async with AsyncSessionLocal() as db:
        for account, name, feature in [(owner, "Owned report", "compressor"),
                                        (owner, "Other report", "converter"),
                                        (owner, "Legacy report", "ocr"),
                                        (owner, "Old upload report", "upload"),
                                        (other, "Private report", "converter")]:
            db.add(Document(id=uuid.uuid4(), user_id=account.id, feature=feature,
                            custom_name=name, original_file=name+".pdf", original_size=1, status="done"))
        await db.commit()
        total, first = await list_owned_documents(db, owner.id, page=1, limit=1, search=" report ")
        _, second = await list_owned_documents(db, owner.id, page=2, limit=1, search="report")
        assert total == 2 and first[0].id != second[0].id
    async with await client() as c:
        await login(c, owner)
        history = (await c.get("/api/documents?search=report")).json()["data"]
        assert history["total_items"] == 2 and history["feature_counts"]["total"] == 2
        assert {row["custom_name"] for row in history["items"]} == {"Owned report", "Other report"}
        assert (await c.get("/api/workspace/documents")).status_code == 404


@pytest.mark.asyncio
async def test_registration_verification_and_reset(accounts):
    _, sent = accounts
    email = uuid.uuid4().hex+"@example.com"
    async with await client() as c:
        response = await mutate(c,"/api/auth/register",{"email":email,"accept_terms":True})
        assert response.status_code == 201
        token = parse_qs(urlparse(sent[-1][2]).query)["token"][0]
        async with AsyncSessionLocal() as db:
            action = (await db.execute(select(AuthActionToken).where(AuthActionToken.purpose=="verify").order_by(AuthActionToken.expires_at.desc()))).scalars().first()
            assert action.token_hash != token and len(action.token_hash)==64
        assert (await mutate(c,"/api/auth/login",{"email":email,"password":"test-password"})).status_code == 401
        chosen = {"token":token,"password":"test-password","confirm_password":"test-password"}
        response = await mutate(c,"/api/auth/verify-email",chosen)
        assert response.status_code==200
        assert "access_token" not in response.text
        assert any("smartdoc_access=" in header and "HttpOnly" in header for header in response.headers.get_list("set-cookie"))
        assert (await c.get("/api/auth/me")).status_code==200
        assert (await mutate(c,"/api/auth/verify-email",chosen)).status_code==400
        assert (await mutate(c,"/api/auth/profile",{"display_name":"Nama saya","timezone":"Asia/Jakarta"},method="PATCH")).status_code==200
        assert (await mutate(c,"/api/auth/forgot-password",{"email":email})).status_code==200
        reset = parse_qs(urlparse(sent[-1][2]).query)["token"][0]
        response = await mutate(c,"/api/auth/reset-password",{"token":reset,"password":"new-password"})
        assert response.status_code==200
        assert (await c.get("/api/auth/me")).status_code==401
        assert (await mutate(c,"/api/auth/reset-password",{"token":reset,"password":"new-password"})).status_code==400
        assert (await mutate(c,"/api/auth/login",{"email":email,"password":"test-password"})).status_code==401
        assert (await mutate(c,"/api/auth/login",{"email":email,"password":"new-password"})).status_code==200


@pytest.mark.asyncio
async def test_csrf_rotation_replay_and_logout_all_devices(accounts):
    rows,_ = accounts
    async with await client() as a, await client() as b:
        response = await login(a,rows[0],True)
        assert "Max-Age=259" in ";".join(response.headers.get_list("set-cookie"))  # approx. 30 days
        await login(b,rows[0])
        assert (await a.patch("/api/auth/profile",json={"display_name":"Blocked","timezone":"UTC"})).status_code==403
        assert (await a.post("/api/auth/refresh",headers={"x-csrf-token":a.cookies.get("smartdoc_csrf"),"origin":"https://attacker.invalid"})).status_code==403
        old_refresh, old_csrf = a.cookies.get("smartdoc_refresh"), a.cookies.get("smartdoc_csrf")
        assert (await mutate(a,"/api/auth/refresh")).status_code==200
        assert old_refresh != a.cookies.get("smartdoc_refresh")
        async with await client() as attacker:
            attacker.cookies.set("smartdoc_refresh",old_refresh)
            attacker.cookies.set("smartdoc_csrf",old_csrf)
            assert (await attacker.post("/api/auth/refresh",headers={"x-csrf-token":old_csrf})).status_code==401
        assert (await b.get("/api/auth/me")).status_code==401
        await login(a,rows[0]); await login(b,rows[0])
        assert (await mutate(a,"/api/auth/logout")).status_code==200
        assert (await b.get("/api/auth/me")).status_code==401
        assert (await mutate(b,"/api/auth/refresh")).status_code==401


@pytest.mark.asyncio
async def test_private_results_removed_routes_and_admin_boundaries(accounts):
    from history_fixtures import history_documents
    rows,_ = accounts
    ids, _paths = await history_documents(rows[0], count=1)
    doc = str(ids[0])
    async with await client() as a, await client() as b, await client() as admin:
        await login(a,rows[0]); await login(b,rows[1]); await login(admin,rows[2])
        assert (await a.get(f"/api/documents/{doc}/download")).status_code==200
        assert (await b.get(f"/api/documents/{doc}/download")).status_code==404
        assert (await admin.get(f"/api/documents/{doc}/download")).status_code==404
        for path in ["/api/workspace/summary", "/api/workspace/folders", "/api/workspace/documents", "/api/workspace/items", "/api/workspace/categories"]:
            assert (await a.get(path)).status_code==404, path
        assert (await mutate(a,f"/api/documents/{doc}/save")).status_code in (404, 405)
        assert (await a.get("/api/admin/users")).status_code==403
        assert (await admin.get("/api/admin/overview")).status_code==200
        response=await mutate(admin,f"/api/admin/users/{rows[0].id}",account_update_body(rows[0],False),method="PATCH")
        assert response.status_code==200,response.text
        assert (await a.get("/api/documents")).status_code==403
        audit=(await admin.get("/api/admin/audit")).json()["data"]["items"]
        assert any(entry["target_id"]==str(rows[0].id) for entry in audit)
