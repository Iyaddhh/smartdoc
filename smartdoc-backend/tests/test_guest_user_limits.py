"""FR-12: batas berkas Guest lebih kecil dari User dan kuota Riwayat per akun (database/storage disposable)."""
import io
import os
import uuid
from datetime import timedelta

import pytest
from pypdf import PdfWriter
from sqlalchemy import func, select

from app.core.config import settings
from app.core.datetime_utils import utc_now
from app.db.base import AsyncSessionLocal
from app.models.document import Document
from history_fixtures import history_documents
from test_cookie_workspace import accounts, client, login
from test_guest_tools import public_client

MB = 1024 * 1024


def padded_pdf(extra_bytes: int) -> bytes:
    """PDF valid satu halaman dengan lampiran acak agar ukuran berkas dapat diatur."""
    writer = PdfWriter()
    writer.add_blank_page(width=300, height=300)
    if extra_bytes:
        writer.add_attachment("pad.bin", os.urandom(extra_bytes))
    result = io.BytesIO()
    writer.write(result)
    return result.getvalue()


async def private_post(c, path, content, fields=None):
    if not c.cookies.get("smartdoc_csrf"):
        await c.get("/api/auth/csrf")
    return await c.post(path, data=fields or {}, files=[("file", ("synthetic.pdf", content, "application/pdf"))],
                        headers={"x-csrf-token": c.cookies.get("smartdoc_csrf")})


async def document_count(user_id):
    async with AsyncSessionLocal() as db:
        return await db.scalar(select(func.count()).select_from(Document).where(Document.user_id == user_id))


def test_default_limits_follow_option_a():
    assert (settings.GUEST_MAX_FILE_SIZE_PDF_MB, settings.GUEST_MAX_FILE_SIZE_DOCUMENT_MB,
            settings.GUEST_MAX_FILE_SIZE_IMAGE_MB, settings.GUEST_MAX_FILE_SIZE_PPTX_MB,
            settings.GUEST_MAX_TOTAL_UPLOAD_MB) == (10, 10, 5, 25, 10)
    assert (settings.MAX_FILE_SIZE_PDF_MB, settings.MAX_FILE_SIZE_IMAGE_MB, settings.MAX_FILE_SIZE_PPTX_MB,
            settings.MAX_TOTAL_UPLOAD_MB, settings.MAX_REQUEST_SIZE_MB) == (35, 12, 100, 35, 102)
    assert settings.USER_HISTORY_QUOTA_MB == 250
    assert settings.guest_max_size_for_extension(".png") == 5 * MB
    assert settings.guest_max_size_for_extension(".pptx") == 25 * MB


@pytest.mark.parametrize("field,value", [("GUEST_MAX_TOTAL_UPLOAD_MB", 36), ("GUEST_MAX_FILE_SIZE_PPTX_MB", 101),
                                         ("GUEST_MAX_FILE_SIZE_IMAGE_MB", 13)])
def test_guest_limit_above_user_limit_is_rejected(field, value):
    with pytest.raises(ValueError):
        settings.model_copy(update={field: value}).validate_upload_limits()


@pytest.mark.asyncio
async def test_guest_rejects_over_guest_limit_and_cleans_temp(public_client, monkeypatch):
    client_, root = public_client
    monkeypatch.setattr(settings, "GUEST_MAX_FILE_SIZE_PDF_MB", 1)
    monkeypatch.setattr(settings, "GUEST_MAX_TOTAL_UPLOAD_MB", 1)
    small, large = padded_pdf(0), padded_pdf(int(1.5 * MB))
    assert len(small) < MB < len(large)
    accepted = await client_.post("/api/guest/watermark", data={"watermark_text": "DRAFT"},
                                  files=[("files", ("small.pdf", small, "application/pdf"))])
    assert accepted.status_code == 200, accepted.text[:300]
    rejected = await client_.post("/api/guest/watermark", data={"watermark_text": "DRAFT"},
                                  files=[("files", ("large.pdf", large, "application/pdf"))])
    assert rejected.status_code == 413, rejected.text[:300]
    preview = await client_.post("/api/guest/preview", files={"file": ("large.pdf", large, "application/pdf")})
    assert preview.status_code == 413, preview.text[:300]
    leftovers = [path for path in (root / "temp" / "guest").rglob("*") if path.is_file()]
    assert leftovers == []


@pytest.mark.asyncio
async def test_guest_total_limit_applies_across_batch(public_client, monkeypatch):
    client_, _ = public_client
    monkeypatch.setattr(settings, "GUEST_MAX_TOTAL_UPLOAD_MB", 1)
    part = padded_pdf(int(0.6 * MB))
    response = await client_.post("/api/guest/merger", files=[("files", (f"part-{i}.pdf", part, "application/pdf")) for i in range(2)])
    assert response.status_code == 413, response.text[:300]


@pytest.mark.asyncio
async def test_user_accepts_file_that_guest_rejects(accounts, monkeypatch):
    (owner, _, _), _ = accounts
    monkeypatch.setattr(settings, "GUEST_MAX_FILE_SIZE_PDF_MB", 1)
    monkeypatch.setattr(settings, "GUEST_MAX_TOTAL_UPLOAD_MB", 1)
    large = padded_pdf(int(1.5 * MB))
    async with await client() as c:
        await login(c, owner)
        response = await private_post(c, "/api/watermark/process", large, {"watermark_text": "RAHASIA"})
        assert response.status_code == 202, response.text[:300]


@pytest.mark.asyncio
async def test_history_quota_blocks_new_jobs_until_space_is_freed(accounts, monkeypatch):
    (owner, other, _), _ = accounts
    monkeypatch.setattr(settings, "USER_HISTORY_QUOTA_MB", 1)
    ids, _ = await history_documents(owner, count=1, content=b"%PDF-1.4\n" + b"0" * MB)
    async with await client() as c:
        await login(c, owner)
        listing = (await c.get("/api/documents")).json()["data"]["history_quota"]
        assert listing == {"used_bytes": MB + 9, "limit_bytes": MB}
        before = await document_count(owner.id)
        rejected = await private_post(c, "/api/watermark/process", padded_pdf(0), {"watermark_text": "RAHASIA"})
        assert rejected.status_code == 409, rejected.text[:300]
        assert "Kuota Riwayat Dokumen penuh" in rejected.json()["message"]
        assert await document_count(owner.id) == before

        async with await client() as outsider:
            await login(outsider, other)
            assert (await outsider.get("/api/documents")).json()["data"]["history_quota"]["used_bytes"] == 0
            allowed = await private_post(outsider, "/api/watermark/process", padded_pdf(0), {"watermark_text": "RAHASIA"})
            assert allowed.status_code == 202, allowed.text[:300]

        async with AsyncSessionLocal() as db:
            (await db.get(Document, uuid.UUID(str(ids[0])))).expires_at = utc_now() - timedelta(minutes=1)
            await db.commit()
        assert (await c.get("/api/documents")).json()["data"]["history_quota"]["used_bytes"] == 0
        accepted = await private_post(c, "/api/watermark/process", padded_pdf(0), {"watermark_text": "RAHASIA"})
        assert accepted.status_code == 202, accepted.text[:300]


@pytest.mark.asyncio
async def test_history_quota_frees_after_permanent_delete(accounts, monkeypatch):
    (owner, _, _), _ = accounts
    monkeypatch.setattr(settings, "USER_HISTORY_QUOTA_MB", 1)
    ids, _ = await history_documents(owner, count=1, content=b"%PDF-1.4\n" + b"0" * MB)
    async with await client() as c:
        await login(c, owner)
        assert (await private_post(c, "/api/watermark/process", padded_pdf(0), {"watermark_text": "A"})).status_code == 409
        deleted = await c.delete(f"/api/documents/{ids[0]}/permanent", headers={"x-csrf-token": c.cookies.get("smartdoc_csrf")})
        assert deleted.status_code == 200, deleted.text[:300]
        assert (await c.get("/api/documents")).json()["data"]["history_quota"]["used_bytes"] == 0
        assert (await private_post(c, "/api/watermark/process", padded_pdf(0), {"watermark_text": "A"})).status_code == 202
