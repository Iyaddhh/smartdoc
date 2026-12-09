"""FR-11 MVP: chaining owned temporary results and per-account watermark presets."""
import uuid
from datetime import timedelta

import pytest
from sqlalchemy import select

from app.core.datetime_utils import utc_now
from app.db.base import AsyncSessionLocal
from app.models.document import Document
from app.models.tool_preset import ToolPreset
from history_fixtures import history_documents
from test_cookie_workspace import accounts, client, login, mutate
from test_guest_pdf_pages import source_pdf


async def form(c, path, fields):
    if not c.cookies.get("smartdoc_csrf"):
        await c.get("/api/auth/csrf")
    return await c.post(path, data=fields, headers={"x-csrf-token": c.cookies.get("smartdoc_csrf")})


async def owned_pdf_result(owner):
    ids, paths = await history_documents(owner, count=1, feature="watermark", names=["Laporan bertanda.pdf"], content=source_pdf())
    return str(ids[0]), paths[0]


@pytest.mark.asyncio
async def test_chain_owned_result_into_other_tools_without_changing_source(accounts):
    (owner, _, _), _ = accounts
    source_id, source_path = await owned_pdf_result(owner)
    original = source_path.read_bytes()
    async with await client() as c:
        await login(c, owner)
        info = await form(c, "/api/organizer/info", {"source_result_id": source_id})
        assert info.status_code == 200, info.text
        assert info.json()["data"]["total_pages"] == 3
        for path, fields in [("/api/compressor/process", {}),
                             ("/api/page_numbers/process", {"number_start": "1", "number_position": "bottom-center"}),
                             ("/api/watermark/process", {"watermark_text": "RAHASIA"})]:
            response = await form(c, path, {"source_result_id": source_id, **fields})
            assert response.status_code == 202, (path, response.text)
            created = response.json()["data"]
            assert created["document_id"] != source_id
            job = (await c.get(f"/api/jobs/{created['job_id']}")).json()["data"]
            assert job["status"] == "done", (path, job)
            assert (await c.get(f"/api/documents/{created['document_id']}/download")).status_code == 200
    assert source_path.read_bytes() == original
    async with AsyncSessionLocal() as db:
        source = await db.get(Document, uuid.UUID(source_id))
        assert source.output_file == str(source_path) and source.status == "done"


@pytest.mark.asyncio
@pytest.mark.parametrize("outsider_index", [1, 2])
async def test_chain_rejects_foreign_and_admin_sources(accounts, outsider_index):
    users, _ = accounts
    source_id, _ = await owned_pdf_result(users[0])
    async with await client() as c:
        await login(c, users[outsider_index])
        for path in ["/api/compressor/process", "/api/organizer/info"]:
            response = await form(c, path, {"source_result_id": source_id})
            assert response.status_code in (403, 404), (path, response.text)
        async with AsyncSessionLocal() as db:
            created = (await db.execute(select(Document).where(Document.user_id == users[outsider_index].id))).scalars().all()
            assert created == []


@pytest.mark.asyncio
async def test_chain_rejects_expired_unfinished_and_zip_sources(accounts):
    (owner, _, _), _ = accounts
    expired_id, _ = await owned_pdf_result(owner)
    pending_id, _ = await owned_pdf_result(owner)
    zip_ids, _ = await history_documents(owner, count=1, feature="splitter", names=["halaman.zip"], content=b"PK\x05\x06" + b"\0" * 18, suffix=".zip")
    async with AsyncSessionLocal() as db:
        (await db.get(Document, uuid.UUID(expired_id))).expires_at = utc_now() - timedelta(minutes=1)
        (await db.get(Document, uuid.UUID(pending_id))).status = "processing"
        await db.commit()
    async with await client() as c:
        await login(c, owner)
        assert (await form(c, "/api/compressor/process", {"source_result_id": expired_id})).status_code == 410
        assert (await form(c, "/api/compressor/process", {"source_result_id": pending_id})).status_code == 410
        assert (await form(c, "/api/compressor/process", {"source_result_id": str(zip_ids[0])})).status_code == 422
        assert (await form(c, "/api/compressor/process", {"source_result_id": str(uuid.uuid4())})).status_code == 404
        guest_like = await c.post("/api/guest/compressor", data={"source_result_id": expired_id})
        assert guest_like.status_code != 202


WATERMARK = {"text": "RAHASIA", "opacity": 0.3, "angle": 45, "color_hex": "#64748b"}


@pytest.mark.asyncio
async def test_watermark_presets_are_private_limited_and_strict(accounts):
    (owner, other, admin), _ = accounts
    async with await client() as c, await client() as outsider, await client() as operator, await client() as guest:
        await login(c, owner); await login(outsider, other); await login(operator, admin)
        assert (await guest.get("/api/presets?tool=watermark")).status_code == 401
        created = await mutate(c, "/api/presets", {"tool": "watermark", "name": " Kantor ", "settings": WATERMARK})
        assert created.status_code == 201, created.text
        preset = created.json()["data"]
        assert preset["name"] == "Kantor" and preset["settings"] == WATERMARK
        assert (await mutate(c, "/api/presets", {"tool": "watermark", "name": "kantor", "settings": WATERMARK})).status_code == 409
        for body in [{"tool": "watermark", "name": "Sandi", "settings": {**WATERMARK, "password": "rahasia"}},
                     {"tool": "watermark", "name": "Sudut", "settings": {**WATERMARK, "angle": 30}},
                     {"tool": "watermark", "name": "Kosong", "settings": {**WATERMARK, "text": "   "}},
                     {"tool": "compressor", "name": "Lain", "settings": WATERMARK},
                     {"tool": "watermark", "name": "Extra", "settings": WATERMARK, "owner": str(other.id)}]:
            assert (await mutate(c, "/api/presets", body)).status_code == 422, body
        assert (await outsider.get("/api/presets?tool=watermark")).json()["data"] == []
        assert (await operator.get("/api/presets?tool=watermark")).json()["data"] == []
        assert (await mutate(outsider, f"/api/presets/{preset['id']}", method="DELETE")).status_code == 404
        assert (await mutate(operator, f"/api/presets/{preset['id']}", method="DELETE")).status_code == 404
        assert (await c.delete(f"/api/presets/{preset['id']}")).status_code == 403  # Missing CSRF.
        for index in range(9):
            assert (await mutate(c, "/api/presets", {"tool": "watermark", "name": f"Preset {index}", "settings": WATERMARK})).status_code == 201
        assert (await mutate(c, "/api/presets", {"tool": "watermark", "name": "Kesebelas", "settings": WATERMARK})).status_code == 409
        listed = (await c.get("/api/presets?tool=watermark")).json()["data"]
        assert len(listed) == 10 and all("password" not in item["settings"] for item in listed)
        assert (await mutate(c, f"/api/presets/{preset['id']}", method="DELETE")).status_code == 200
        async with AsyncSessionLocal() as db:
            assert await db.get(ToolPreset, uuid.UUID(preset["id"])) is None
