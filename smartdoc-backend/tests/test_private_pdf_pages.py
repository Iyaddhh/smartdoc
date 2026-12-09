"""Output nyata, ownership dan lifecycle tools PDF privat pada database disposable."""
import io
import uuid
from pathlib import Path

import pytest
from pypdf import PdfReader
from sqlalchemy import func, select

from app.core.config import settings
from app.db.base import AsyncSessionLocal
from app.models.analytics import AnalyticsDaily
from app.models.document import Document
from app.models.job import Job
from test_cookie_workspace import accounts, client, login
from test_guest_pdf_pages import source_pdf


async def form(c, path, fields=None, upload=False, csrf=True):
    if not c.cookies.get("smartdoc_csrf"):
        await c.get("/api/auth/csrf")
    return await c.post(path, data=fields or {}, files={"file": ("synthetic.pdf", source_pdf(), "application/pdf")} if upload else None,
                        headers={"x-csrf-token": c.cookies.get("smartdoc_csrf")} if csrf else {})


async def metric(feature, name):
    async with AsyncSessionLocal() as db:
        return await db.scalar(select(func.coalesce(func.sum(AnalyticsDaily.count), 0)).where(
            AnalyticsDaily.feature == feature, AnalyticsDaily.channel == "workspace", AnalyticsDaily.metric == name))


@pytest.mark.asyncio
@pytest.mark.parametrize("feature", ["organizer", "page_numbers"])
async def test_private_pdf_output_history_analytics_and_owner(accounts, feature):
    (owner, other, admin), _ = accounts
    options = {"page_order": "[3,1,2]", "page_rotations": "[90,0,180]"} if feature == "organizer" \
        else {"number_start": "42", "number_position": "top-right"}
    before = {name: await metric(feature, name) for name in ["process_total", "process_succeeded"]}
    async with await client() as c, await client() as outsider, await client() as operator:
        await login(c, owner); await login(outsider, other); await login(operator, admin)
        preview = await form(c, f"/api/{feature}/info", upload=True)
        assert preview.status_code == 200 and preview.json()["data"]["total_pages"] == 3
        assert len(preview.json()["data"]["thumbnails"]) == 3
        response = await form(c, f"/api/{feature}/process", options, upload=True)
        assert response.status_code == 202, response.text
        ids = response.json()["data"]
        job = (await c.get("/api/jobs/" + ids["job_id"])).json()["data"]
        assert job["status"] == "done" and job["progress"] == 100
        output = await c.get("/api/documents/" + ids["document_id"] + "/download")
        assert output.status_code == 200
        pdf = PdfReader(io.BytesIO(output.content)); assert len(pdf.pages) == 3
        for index, page in enumerate(pdf.pages):
            original = [3, 1, 2][index] if feature == "organizer" else index + 1
            assert "SOURCE-" + "ABC"[original - 1] in page.extract_text()
            if feature == "page_numbers": assert str(42 + index) in page.extract_text()
            else: assert page.rotation % 360 == ([0, 90, 0][original - 1] + [90, 0, 180][index]) % 360
        doc = (await c.get("/api/documents/" + ids["document_id"])).json()["data"]
        assert "is_saved" not in doc and doc["download_available"] and doc["expires_at"]
        async with AsyncSessionLocal() as db:
            record = await db.get(Document, uuid.UUID(ids["document_id"]))
            assert not record.source_paths and not record.original_file
        history = (await c.get("/api/documents?feature=" + feature)).json()["data"]
        assert history["total_items"] == history["feature_counts"][feature] == 1
        for browser in [outsider, operator]:
            assert (await browser.get("/api/jobs/" + ids["job_id"])).status_code == 404
            assert (await browser.get("/api/documents/" + ids["document_id"] + "/download")).status_code == 404
        monitoring = await operator.get("/api/admin/jobs?feature=" + feature + "&status=&period=all")
        assert monitoring.status_code == 200
        for name in before: assert await metric(feature, name) == before[name] + 1


@pytest.mark.asyncio
async def test_invalid_inputs_auth_csrf_and_no_staging_or_records(accounts):
    (owner, _, _), _ = accounts
    async with await client() as c, await client() as guest:
        for feature in ["organizer", "page_numbers"]:
            for operation in ["info", "process"]:
                assert (await form(guest, f"/api/{feature}/{operation}", upload=True)).status_code == 401
        await login(c, owner)
        for feature in ["organizer", "page_numbers"]:
            assert (await form(c, f"/api/{feature}/process", upload=True, csrf=False)).status_code == 403
        before = set(Path(settings.STORAGE_PATH).rglob("*.pdf"))
        for feature, fields in [
            ("organizer", {}), ("organizer", {"page_order": "[1,1,2]", "page_rotations": "[0,0,0]"}),
            ("organizer", {"page_order": "[1,2,3]", "page_rotations": "[0,45,0]"}),
            ("page_numbers", {"number_start": "0"}), ("page_numbers", {"number_start": "1000000"}),
            ("page_numbers", {"number_start": "1.5"}), ("page_numbers", {"number_position": "outside"}),
        ]:
            assert (await form(c, f"/api/{feature}/process", fields, upload=True)).status_code == 422
        assert (await form(c, "/api/page_numbers/process")).status_code == 422
        bad = await c.post("/api/page_numbers/process", files={"file": ("bad.pdf", b"not-pdf", "application/pdf")}, headers={"x-csrf-token": c.cookies.get("smartdoc_csrf")})
        assert bad.status_code == 400
        async with AsyncSessionLocal() as db:
            assert await db.scalar(select(func.count()).select_from(Document).where(Document.user_id == owner.id)) == 0
        assert set(Path(settings.STORAGE_PATH).rglob("*.pdf")) == before


@pytest.mark.asyncio
@pytest.mark.parametrize("failure", ["error", "timeout"])
async def test_worker_failure_cleans_partial_output_and_counts_failed(accounts, monkeypatch, failure):
    (owner, _, _), _ = accounts
    before = await metric("page_numbers", "process_failed")
    written = []
    async def fail(function, source, target, *args):
        written.extend([Path(source), Path(target)])
        Path(target).write_bytes(b"partial-private-output")
        raise TimeoutError() if failure == "timeout" else RuntimeError("synthetic-private-error")
    monkeypatch.setattr("app.api.pdf_pages.run_engine", fail)
    async with await client() as c:
        await login(c, owner)
        r = await form(c, "/api/page_numbers/process", upload=True)
        assert r.status_code == 202
        ids = r.json()["data"]
        job = (await c.get("/api/jobs/" + ids["job_id"])).json()["data"]
        assert job["status"] == "failed" and job["error_code"] == ("PROCESS_TIMEOUT" if failure == "timeout" else "PROCESS_FAILED")
        async with AsyncSessionLocal() as db:
            doc = await db.get(Document, uuid.UUID(ids["document_id"]))
            assert not doc.original_file and doc.output_file is None
        assert (await c.get("/api/documents/" + ids["document_id"] + "/download")).status_code == 409
        assert written and all(not path.exists() for path in written)
        assert await metric("page_numbers", "process_failed") == before + 1
